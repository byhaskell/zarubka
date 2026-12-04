import i18n from '../i18n'

export const MIN_PASSWORD = 8
// below this an offline attacker with a GPU farm gets through scrypt in reasonable time
const MIN_STRONG_BITS = 50

const COMMON = new Set([
  'password',
  'passwort',
  'qwerty',
  'qwertyuiop',
  'asdfgh',
  'zxcvbn',
  'abcdef',
  'iloveyou',
  'admin',
  'welcome',
  'letmein',
  'monkey',
  'dragon',
  'sunshine',
  'princess',
  'football',
  'zarubka',
  'пароль',
  'йцукен',
  'йцукенгшщзхї'
])

export function passwordProblem(password: string, repeat: string): string | null {
  if (password.length < MIN_PASSWORD) return i18n.t('auth.tooShort', { min: MIN_PASSWORD })
  if (password !== repeat) return i18n.t('auth.mismatch')
  return null
}

/** A rough guess, not a guarantee: a common word with digits around it, or too few bits for its length. */
export function isWeakPassword(password: string): boolean {
  const letters = password.toLowerCase().replace(/[^\p{L}]/gu, '')
  if (COMMON.has(letters) || new Set(password).size <= 3) return true
  let pool = 0
  if (/[a-z]/.test(password)) pool += 26
  if (/[A-Z]/.test(password)) pool += 26
  if (/\d/.test(password)) pool += 10
  if (/[^\p{L}\d]/u.test(password)) pool += 33
  if (/(?![a-z])\p{L}/iu.test(password)) pool += 33
  return [...password].length * Math.log2(pool) < MIN_STRONG_BITS
}
