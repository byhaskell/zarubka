import { expect, test } from 'vitest'
import { parseTotp, secondsLeft, totpCode } from '../../src/shared/totp'

// RFC 6238 appendix B: the ASCII seeds "1234567890…" in base32
const SHA1 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
const SHA256 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA'
const SHA512 =
  'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNA'
const url = (secret: string, algorithm: string): string =>
  `otpauth://totp/RFC?secret=${secret}&digits=8&algorithm=${algorithm}`

test('codes match the RFC 6238 test vectors', async () => {
  const cases: [string, number, string][] = [
    [url(SHA1, 'SHA1'), 59, '94287082'],
    [url(SHA1, 'SHA1'), 1111111109, '07081804'],
    [url(SHA1, 'SHA1'), 20000000000, '65353130'],
    [url(SHA256, 'SHA256'), 59, '46119246'],
    [url(SHA256, 'SHA256'), 1234567890, '91819424'],
    [url(SHA512, 'SHA512'), 59, '90693936'],
    [url(SHA512, 'SHA512'), 2000000000, '38618901']
  ]
  for (const [value, seconds, code] of cases)
    expect(
      await totpCode(
        parseTotp('', value) as NonNullable<ReturnType<typeof parseTotp>>,
        seconds * 1000
      )
    ).toBe(code)
})

test('a 2fa, totp or otp line takes a base32 key in any case, with spaces', async () => {
  for (const key of ['2fa', 'TOTP', 'otp']) {
    const totp = parseTotp(key, 'gezd gnbv gy3t qojq gezd gnbv gy3t qojq')
    expect(totp).toMatchObject({ digits: 6, period: 30 })
    expect(await totpCode(totp as NonNullable<typeof totp>, 59_000)).toBe('287082')
  }
})

test('anything else is not a 2FA key', () => {
  for (const [key, value] of [
    ['password', SHA1],
    ['2fa', 'not base32!'],
    ['2fa', 'GEZDGNBV'],
    ['', 'otpauth://hotp/X?secret=' + SHA1],
    ['', 'otpauth://totp/X'],
    ['', 'otpauth://totp/X?secret=' + SHA1 + '&digits=5'],
    ['', 'otpauth://totp/X?secret=' + SHA1 + '&algorithm=MD5'],
    ['', 'otpauth://totp/X?secret=' + SHA1 + '&period=0'],
    ['', 'https://example.com'],
    ['', 'otpauth://[']
  ])
    expect(parseTotp(key, value)).toBeNull()
})

test('the period comes from the link, and the seconds left count down within it', () => {
  const totp = parseTotp('', `otpauth://totp/X?secret=${SHA1}&period=60`) as NonNullable<
    ReturnType<typeof parseTotp>
  >
  expect(totp.period).toBe(60)
  expect(secondsLeft(totp, 59_000)).toBe(1)
  expect(secondsLeft(totp, 60_000)).toBe(60)
})
