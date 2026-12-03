import { expect, test, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => '/tmp', isPackaged: false, getAppPath: () => '/tmp' },
  systemPreferences: {},
  clipboard: {},
  dialog: {},
  shell: {}
}))

const { runHelper } = await import('../../src/main/biometric')
const node = process.execPath
const limits = { timeoutMs: 5_000, maxOutput: 1_000 }

test('passes stdin through and reports the exit code, without a shell', async () => {
  const echo = 'process.stdin.pipe(process.stdout)'
  const { code, out } = await runHelper(node, ['-e', echo], Buffer.from('$(whoami)'), limits)
  expect(code).toBe(0)
  expect(out.toString()).toBe('$(whoami)')
  const failed = await runHelper(node, ['-e', 'process.exit(3)'], Buffer.alloc(0), limits)
  expect(failed.code).toBe(3)
})

test('a helper that hangs is killed after the timeout', async () => {
  const started = Date.now()
  await expect(
    runHelper(node, ['-e', 'setInterval(() => {}, 1000)'], Buffer.alloc(0), {
      ...limits,
      timeoutMs: 300
    })
  ).rejects.toThrow('timed out')
  expect(Date.now() - started).toBeLessThan(3_000)
})

test('a helper that prints too much is killed', async () => {
  const flood = 'setInterval(() => process.stdout.write("x".repeat(4096)), 1)'
  await expect(runHelper(node, ['-e', flood], Buffer.alloc(0), limits)).rejects.toThrow('too much')
})

test('a missing helper is a clean error', async () => {
  await expect(
    runHelper('/nonexistent/zarubka-touchid', [], Buffer.alloc(0), limits)
  ).rejects.toThrow('ENOENT')
})

test('a helper that exits without reading stdin does not crash main', async () => {
  const { code } = await runHelper(node, ['-e', 'process.exit(2)'], Buffer.alloc(16 << 20), limits)
  expect(code).toBe(2)
})
