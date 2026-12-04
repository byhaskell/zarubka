const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const HASHES = new Map([
  ['SHA1', 'SHA-1'],
  ['SHA256', 'SHA-256'],
  ['SHA512', 'SHA-512']
])
const KEY_NAMES = ['2fa', 'totp', 'otp']
// authenticator apps issue at least 80-bit keys; a shorter base32 word is more likely a typo
const MIN_KEY_BYTES = 10

export type Totp = { key: Uint8Array<ArrayBuffer>; digits: number; period: number; hash: string }

function base32(text: string): Uint8Array<ArrayBuffer> | null {
  const clean = text.replace(/[\s=]/g, '').toUpperCase()
  if (!/^[A-Z2-7]+$/.test(clean)) return null
  const bytes: number[] = []
  let bits = 0
  let value = 0
  for (const char of clean) {
    value = (value << 5) | BASE32.indexOf(char)
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return new Uint8Array(bytes)
}

function totp(
  secret: string,
  digits: number,
  period: number,
  hash: string | undefined
): Totp | null {
  const key = base32(secret)
  if (!key || key.length < MIN_KEY_BYTES || !hash) return null
  if (![6, 7, 8].includes(digits) || !Number.isInteger(period) || period <= 0) return null
  return { key, digits, period, hash }
}

/** A TOTP key from a `2fa:`/`totp:`/`otp:` line with a base32 key, or from an `otpauth://totp/` link. */
export function parseTotp(name: string, value: string): Totp | null {
  if (value.startsWith('otpauth://')) {
    if (!URL.canParse(value)) return null
    const url = new URL(value)
    if (url.hostname !== 'totp') return null
    const p = url.searchParams
    return totp(
      p.get('secret') ?? '',
      Number(p.get('digits') ?? 6),
      Number(p.get('period') ?? 30),
      HASHES.get((p.get('algorithm') ?? 'SHA1').toUpperCase())
    )
  }
  return KEY_NAMES.includes(name.trim().toLowerCase()) ? totp(value, 6, 30, 'SHA-1') : null
}

/** RFC 6238: HMAC of the time step, dynamically truncated to `digits` digits. */
export async function totpCode(t: Totp, now: number): Promise<string> {
  const message = new ArrayBuffer(8)
  new DataView(message).setBigUint64(0, BigInt(Math.floor(now / 1000 / t.period)))
  const key = await crypto.subtle.importKey('raw', t.key, { name: 'HMAC', hash: t.hash }, false, [
    'sign'
  ])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, message))
  const offset = mac[mac.length - 1] & 0xf
  const binary =
    ((mac[offset] & 0x7f) << 24) |
    (mac[offset + 1] << 16) |
    (mac[offset + 2] << 8) |
    mac[offset + 3]
  return String(binary % 10 ** t.digits).padStart(t.digits, '0')
}

export function secondsLeft(t: Totp, now: number): number {
  return t.period - (Math.floor(now / 1000) % t.period)
}
