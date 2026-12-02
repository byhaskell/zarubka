import { randomBytes } from 'node:crypto'
import {
  type KdfParams,
  type Sealed,
  newKdfParams,
  newRecoveryKey,
  open,
  parseRecoveryKey,
  passwordKey,
  recoveryWrapKey,
  seal
} from './crypto'

export type Container = {
  version: 1
  kdf: KdfParams
  keyByPassword: Sealed
  keyByRecovery?: Sealed
  data: Sealed
}

const encodeData = (data: unknown): Buffer => Buffer.from(JSON.stringify(data), 'utf8')

export async function passwordPart(
  dek: Buffer,
  password: string
): Promise<Pick<Container, 'kdf' | 'keyByPassword'>> {
  const kdf = newKdfParams()
  return { kdf, keyByPassword: seal(await passwordKey(password, kdf), dek) }
}

function recoveryPart(dek: Buffer): { keyByRecovery: Sealed; recoveryKey: string } {
  const { bytes, text } = newRecoveryKey()
  return { keyByRecovery: seal(recoveryWrapKey(bytes), dek), recoveryKey: text }
}

export async function createContainer(
  password: string,
  data: unknown
): Promise<{ container: Container; dek: Buffer; recoveryKey: string }> {
  const dek = randomBytes(32)
  const { keyByRecovery, recoveryKey } = recoveryPart(dek)
  const container: Container = {
    version: 1,
    ...(await passwordPart(dek, password)),
    keyByRecovery,
    data: seal(dek, encodeData(data))
  }
  return { container, dek, recoveryKey }
}

export async function createExportContainer(password: string, data: unknown): Promise<Container> {
  const dek = randomBytes(32)
  return { version: 1, ...(await passwordPart(dek, password)), data: seal(dek, encodeData(data)) }
}

export async function dekFromPassword(c: Container, password: string): Promise<Buffer | null> {
  try {
    return open(await passwordKey(password, c.kdf), c.keyByPassword)
  } catch {
    return null
  }
}

export function dekFromRecovery(c: Container, recoveryKey: string): Buffer | null {
  const bytes = parseRecoveryKey(recoveryKey)
  if (!bytes || !c.keyByRecovery) return null
  try {
    return open(recoveryWrapKey(bytes), c.keyByRecovery)
  } catch {
    return null
  }
}

export function readData<T>(c: Container, dek: Buffer): T {
  return JSON.parse(open(dek, c.data).toString('utf8')) as T
}

export function withData(c: Container, dek: Buffer, data: unknown): Container {
  return { ...c, data: seal(dek, encodeData(data)) }
}

export async function withPassword(
  c: Container,
  dek: Buffer,
  password: string
): Promise<Container> {
  return { ...c, ...(await passwordPart(dek, password)) }
}

export function withNewRecovery(
  c: Container,
  dek: Buffer
): { container: Container; recoveryKey: string } {
  const { keyByRecovery, recoveryKey } = recoveryPart(dek)
  return { container: { ...c, keyByRecovery }, recoveryKey }
}
