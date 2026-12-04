import { pruneAttachments } from '../shared/attachments'
import { emptyVaultData, type VaultData, type VaultStatus } from '../shared/types'
import {
  type Container,
  createContainer,
  dataOpensWith,
  dekFromPassword,
  dekFromRecovery,
  passwordPart,
  readData,
  withData,
  withNewRecovery,
  withPassword
} from './vault/container'
import { readContainer, writeContainer } from './vault/file'
import { isVaultData } from './validate'
import { currentLanguage } from './i18n'

export type { VaultStatus }

/** Decrypts and validates; on any failure the key is wiped so it never becomes the session key. */
function checkedData(c: Container, dek: Buffer): VaultData {
  try {
    const data = readData(c, dek)
    if (!isVaultData(data)) throw new Error('Vault data is damaged or has an unknown format')
    return data
  } catch (err) {
    dek.fill(0)
    throw err
  }
}

export class Session {
  private container: Container | null = null
  private key: Buffer | null = null
  private writes: Promise<void> = Promise.resolve()

  constructor(private readonly vaultPath: string) {}

  async status(): Promise<VaultStatus> {
    if (this.key) return 'unlocked'
    return (await readContainer(this.vaultPath)) ? 'locked' : 'new'
  }

  async setup(password: string): Promise<{ data: VaultData; recoveryKey: string }> {
    if (await readContainer(this.vaultPath)) throw new Error('Vault already exists')
    const data = emptyVaultData(currentLanguage())
    const { container, dek, recoveryKey } = await createContainer(password, data)
    try {
      await this.persist(container)
    } catch (err) {
      dek.fill(0)
      throw err
    }
    this.key = dek
    return { data, recoveryKey }
  }

  async unlockWithPassword(password: string): Promise<VaultData | null> {
    const c = await this.existing()
    const dek = await dekFromPassword(c, password)
    return dek ? this.open(c, dek) : null
  }

  async unlockWithDek(dek: Buffer): Promise<VaultData | null> {
    const c = await this.existing()
    if (!dataOpensWith(c, dek)) {
      dek.fill(0)
      return null
    }
    return this.open(c, dek)
  }

  async recover(
    recoveryKey: string,
    newPassword: string
  ): Promise<{ data: VaultData; recoveryKey: string } | null> {
    const c = await this.existing()
    const dek = dekFromRecovery(c, recoveryKey)
    if (!dek) return null
    try {
      // check the data before the password changes: a vault we cannot open must stay as it was
      checkedData(c, dek)
      const rotated = withNewRecovery(await withPassword(c, dek, newPassword), dek)
      await this.persist(rotated.container)
      return { data: this.open(rotated.container, dek), recoveryKey: rotated.recoveryKey }
    } catch (err) {
      // the key never became the session key
      dek.fill(0)
      throw err
    }
  }

  async save(data: VaultData): Promise<void> {
    await this.persist(withData(this.unlocked(), this.dek(), data))
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<boolean> {
    // its own buffer, not this.key: lock() zeroes the live key while scrypt runs
    const dek = await dekFromPassword(this.unlocked(), oldPassword)
    if (!dek) return false
    try {
      const part = await passwordPart(dek, newPassword)
      // merge into the container as it is now, saves may have landed meanwhile
      await this.persist({ ...this.unlocked(), ...part })
    } finally {
      dek.fill(0)
    }
    return true
  }

  async regenerateRecoveryKey(password: string): Promise<string | null> {
    const dek = await dekFromPassword(this.unlocked(), password)
    if (!dek) return null
    try {
      const { container, recoveryKey } = withNewRecovery(this.unlocked(), dek)
      await this.persist(container)
      return recoveryKey
    } finally {
      dek.fill(0)
    }
  }

  dek(): Buffer {
    if (!this.key) throw new Error('Vault is locked')
    return this.key
  }

  /** Resolves once every write queued so far has finished. */
  async settle(): Promise<void> {
    await this.writes.catch(() => {})
  }

  isUnlocked(): boolean {
    return this.key !== null
  }

  lock(): void {
    this.key?.fill(0)
    this.key = null
    this.container = null
  }

  private async existing(): Promise<Container> {
    const c = await readContainer(this.vaultPath)
    if (!c) throw new Error('Vault does not exist')
    return c
  }

  private open(c: Container, dek: Buffer): VaultData {
    const data = pruneAttachments(checkedData(c, dek))
    this.container = c
    this.key = dek
    return data
  }

  private unlocked(): Container {
    if (!this.container) throw new Error('Vault is locked')
    return this.container
  }

  // writes are chained so an older snapshot never lands after a newer one
  private persist(c: Container): Promise<void> {
    this.container = c
    this.writes = this.writes.catch(() => {}).then(() => writeContainer(this.vaultPath, c))
    return this.writes
  }
}
