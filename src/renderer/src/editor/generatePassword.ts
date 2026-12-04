// no quotes, $, \, & or spaces: they break in shells, URLs and .env files
const GROUPS = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'abcdefghijklmnopqrstuvwxyz',
  '0123456789',
  '!#%+-=?@^_'
]
const ALPHABET = GROUPS.join('')
const LENGTH = 20

function randomIndex(size: number): number {
  // bytes past the last whole round of the alphabet would favour its first characters
  const limit = 256 - (256 % size)
  const byte = new Uint8Array(1)
  do crypto.getRandomValues(byte)
  while (byte[0] >= limit)
  return byte[0] % size
}

/** A random password with at least one capital, small letter, digit and symbol. */
export function generatePassword(): string {
  for (;;) {
    const password = Array.from(
      { length: LENGTH },
      () => ALPHABET[randomIndex(ALPHABET.length)]
    ).join('')
    if (GROUPS.every((group) => [...password].some((c) => group.includes(c)))) return password
  }
}
