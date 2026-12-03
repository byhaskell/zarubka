import { expect, test } from 'vitest'
import { dekFromPassword, dekFromRecovery, readData } from '../../src/main/vault/container'
import { readContainer } from '../../src/main/vault/file'

// docs/vault-format.md publishes this file with its password and recovery key as a test vector
const PASSWORD = 'zarubka-example'
const RECOVERY_KEY = 'UARU-ZKBG-CIKD-7R5W-QHKC-UY6J-QUKL-BRJP'

test('the published example vault opens with its password and recovery key', async () => {
  const c = await readContainer('tools/example-vault.zrb')
  if (!c) throw new Error('tools/example-vault.zrb is missing')
  const byPassword = await dekFromPassword(c, PASSWORD)
  const byRecovery = dekFromRecovery(c, RECOVERY_KEY)
  if (!byPassword || !byRecovery) throw new Error('example vault did not open')
  expect(byPassword.equals(byRecovery)).toBe(true)
  expect(readData(c, byPassword)).toMatchObject({
    projects: [{ id: 'example', name: 'Приклад' }]
  })
})
