import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scrypt } from 'node:crypto'

export type Sealed = { iv: string; ct: string; tag: string }
export type KdfParams = { alg: 'scrypt'; salt: string; N: number; r: number; p: number }

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const RECOVERY_BYTES = 20
export const KEY_BYTES = 32
const IV_BYTES = 12
const TAG_BYTES = 16
const SALT_BYTES = 16

/** Decodes only canonical base64; Buffer.from alone silently skips invalid characters. */
export function decodeBase64(text: unknown): Buffer | null {
  if (typeof text !== 'string') return null
  const bytes = Buffer.from(text, 'base64')
  return bytes.toString('base64') === text ? bytes : null
}

/** Decoded parts of a sealed box, or null if any part is malformed. */
export function sealedParts(s: Sealed): { iv: Buffer; ct: Buffer; tag: Buffer } | null {
  const iv = decodeBase64(s?.iv)
  const ct = decodeBase64(s?.ct)
  const tag = decodeBase64(s?.tag)
  if (!iv || !ct || !tag || iv.length !== IV_BYTES || tag.length !== TAG_BYTES) return null
  return { iv, ct, tag }
}

export function seal(key: Buffer, plaintext: Buffer): Sealed {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()])
  return {
    iv: iv.toString('base64'),
    ct: ct.toString('base64'),
    tag: cipher.getAuthTag().toString('base64')
  }
}

export function open(key: Buffer, s: Sealed): Buffer {
  const parts = sealedParts(s)
  if (!parts) throw new Error('Malformed sealed box')
  // without authTagLength Node accepts tags down to 4 bytes, which weakens forgery protection
  const decipher = createDecipheriv('aes-256-gcm', key, parts.iv, { authTagLength: TAG_BYTES })
  decipher.setAuthTag(parts.tag)
  const head = decipher.update(parts.ct)
  try {
    return Buffer.concat([head, decipher.final()])
  } finally {
    // final() throws on a bad tag; the unauthenticated plaintext must not linger
    head.fill(0)
  }
}

export function newKdfParams(): KdfParams {
  return { alg: 'scrypt', salt: randomBytes(SALT_BYTES).toString('base64'), N: 131072, r: 8, p: 1 }
}

const isPowerOfTwo = (n: number): boolean => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0

/** Rejects KDF params from a file that would be weak or would stall unlock (CPU/memory DoS). */
export function validKdfParams(kdf: KdfParams): boolean {
  return (
    kdf?.alg === 'scrypt' &&
    isPowerOfTwo(kdf.N) &&
    kdf.N >= 2 ** 14 &&
    kdf.N <= 2 ** 17 &&
    kdf.r === 8 &&
    kdf.p === 1 &&
    decodeBase64(kdf.salt)?.length === SALT_BYTES
  )
}

export function passwordKey(password: string, kdf: KdfParams): Promise<Buffer> {
  if (!validKdfParams(kdf)) return Promise.reject(new Error('Unsupported KDF parameters'))
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize('NFC'),
      Buffer.from(kdf.salt, 'base64'),
      KEY_BYTES,
      // default maxmem (32 MB) is below the 128 MB these parameters need
      { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 256 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key))
    )
  )
}

export function recoveryWrapKey(recovery: Buffer): Buffer {
  return Buffer.from(hkdfSync('sha256', recovery, Buffer.alloc(0), 'zarubka-recovery', KEY_BYTES))
}

function toBase32(bytes: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

function fromBase32(text: string): Buffer {
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of text) {
    value = (value << 5) | B32.indexOf(ch)
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function newRecoveryKey(): { bytes: Buffer; text: string } {
  const bytes = randomBytes(RECOVERY_BYTES)
  const text = toBase32(bytes).replace(/(.{4})(?=.)/g, '$1-')
  return { bytes, text }
}

export function parseRecoveryKey(text: string): Buffer | null {
  const clean = text.toUpperCase().replace(/[\s-]/g, '')
  if (!/^[A-Z2-7]{32}$/.test(clean)) return null
  return fromBase32(clean)
}
