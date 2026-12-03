import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { dekFromPassword, dekFromRecovery, readData } from '../../src/main/vault/container'
import { readContainer } from '../../src/main/vault/file'

// the secrets come from the doc itself, so the test also proves the published values are right
const doc = readFileSync('docs/vault-format.md', 'utf8')
const published = (label: string): string => {
  const value = doc.match(new RegExp(`^- ${label}: \`([^\`]+)\`$`, 'm'))?.[1]
  if (!value) throw new Error(`docs/vault-format.md has no "${label}" line`)
  return value
}

test('the example vault opens with the password and recovery key published in the docs', async () => {
  const c = await readContainer('tools/example-vault.zrb')
  if (!c) throw new Error('tools/example-vault.zrb is missing')
  const byPassword = await dekFromPassword(c, published('пароль'))
  const byRecovery = dekFromRecovery(c, published('ключ відновлення'))
  if (!byPassword || !byRecovery) throw new Error('example vault did not open')
  expect(byPassword.equals(byRecovery)).toBe(true)
  expect(readData(c, byPassword)).toMatchObject({
    projects: [{ id: 'example', name: 'Приклад' }]
  })
})
