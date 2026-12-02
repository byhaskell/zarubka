import { randomBytes } from 'node:crypto'
import {
  KEY_BYTES,
  type KdfParams,
  type Sealed,
  newKdfParams,
  newRecoveryKey,
  open,
  parseRecoveryKey,
  passwordKey,
  recoveryWrapKey,
  seal,
  sealedParts
} from './crypto'

export type Container = {
  version: 1
  kdf: KdfParams
  keyByPassword: Sealed
  keyByRecovery?: Sealed
  data: Sealed
}

const encodeData = (data: unknown): Buffer => Buffer.from(JSON.stringify(data), 'utf8')

function sealWith(key: Buffer, plaintext: Buffer): Sealed {
  try {
    return seal(key, plaintext)
  } finally {
    key.fill(0)
  }
}

/** Opens a wrapped key; null means the key is wrong (GCM authentication failed). */
function unwrapWith(key: Buffer, sealed: Sealed): Buffer | null {
  try {
    if (!sealedParts(sealed)) throw new Error('Malformed sealed box')
    try {
      return open(key, sealed)
    } catch {
      return null
    }
  } finally {
    key.fill(0)
  }
}

export async function passwordPart(
  dek: Buffer,
  password: string
): Promise<Pick<Container, 'kdf' | 'keyByPassword'>> {
  const kdf = newKdfParams()
  return { kdf, keyByPassword: sealWith(await passwordKey(password, kdf), dek) }
}

function recoveryPart(dek: Buffer): { keyByRecovery: Sealed; recoveryKey: string } {
  const { bytes, text } = newRecoveryKey()
  const keyByRecovery = sealWith(recoveryWrapKey(bytes), dek)
  bytes.fill(0)
  return { keyByRecovery, recoveryKey: text }
}

export async function createContainer(
  password: string,
  data: unknown
): Promise<{ container: Container; dek: Buffer; recoveryKey: string }> {
  const dek = randomBytes(KEY_BYTES)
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
  const dek = randomBytes(KEY_BYTES)
  try {
    return { version: 1, ...(await passwordPart(dek, password)), data: seal(dek, encodeData(data)) }
  } finally {
    dek.fill(0)
  }
}

export async function dekFromPassword(c: Container, password: string): Promise<Buffer | null> {
  return unwrapWith(await passwordKey(password, c.kdf), c.keyByPassword)
}

export function dekFromRecovery(c: Container, recoveryKey: string): Buffer | null {
  const bytes = parseRecoveryKey(recoveryKey)
  if (!bytes || !c.keyByRecovery) return null
  const wrapKey = recoveryWrapKey(bytes)
  bytes.fill(0)
  return unwrapWith(wrapKey, c.keyByRecovery)
}

/** True if `dek` is the key of this container's data (GCM authentication passes). */
export function dataOpensWith(c: Container, dek: Buffer): boolean {
  // unwrapWith wipes the key it gets, so hand it a copy
  const plaintext = unwrapWith(Buffer.from(dek), c.data)
  plaintext?.fill(0)
  return plaintext !== null
}

/** Decrypted, parsed, still unvalidated data: callers check its shape before use. */
export function readData(c: Container, dek: Buffer): unknown {
  const plaintext = open(dek, c.data)
  try {
    return JSON.parse(plaintext.toString('utf8'))
  } finally {
    plaintext.fill(0)
  }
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
