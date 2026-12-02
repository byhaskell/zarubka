import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, scrypt } from 'node:crypto'

export type Sealed = { iv: string; ct: string; tag: string }
export type KdfParams = { alg: 'scrypt'; salt: string; N: number; r: number; p: number }

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const RECOVERY_BYTES = 20

export function seal(key: Buffer, plaintext: Buffer): Sealed {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([cipher.update(plaintext), cipher.final()])
  return {
    iv: iv.toString('base64'),
    ct: ct.toString('base64'),
    tag: cipher.getAuthTag().toString('base64')
  }
}

export function open(key: Buffer, s: Sealed): Buffer {
  // without authTagLength Node accepts tags down to 4 bytes, which weakens forgery protection
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(s.iv, 'base64'), {
    authTagLength: 16
  })
  decipher.setAuthTag(Buffer.from(s.tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(s.ct, 'base64')), decipher.final()])
}

export function newKdfParams(): KdfParams {
  return { alg: 'scrypt', salt: randomBytes(SALT_BYTES).toString('base64'), N: 131072, r: 8, p: 1 }
}

const SALT_BYTES = 16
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
    typeof kdf.salt === 'string' &&
    Buffer.from(kdf.salt, 'base64').length === SALT_BYTES
  )
}

export function passwordKey(password: string, kdf: KdfParams): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password.normalize('NFC'),
      Buffer.from(kdf.salt, 'base64'),
      32,
      // default maxmem (32 MB) is below the 128 MB these parameters need
      { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 256 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key))
    )
  )
}

export function recoveryWrapKey(recovery: Buffer): Buffer {
  return Buffer.from(hkdfSync('sha256', recovery, Buffer.alloc(0), 'zarubka-recovery', 32))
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
