import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import fc from 'fast-check'
import { beforeAll, expect, test } from 'vitest'
import { decodeText } from '../../src/main/textImport'
import { isAttachments, isExportData, isVaultData } from '../../src/main/validate'
import {
  type Container,
  createContainer,
  dataOpensWith,
  dekFromRecovery
} from '../../src/main/vault/container'
import { isContainer, readContainer } from '../../src/main/vault/file'

let c: Container
let dek: Buffer
let recoveryKey: string

beforeAll(async () => {
  ;({ container: c, dek, recoveryKey } = await createContainer('pass1234', { projects: [] }))
})

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** One base64 character of one field replaced by a different one. */
const tampered = (box: 'keyByRecovery' | 'data') =>
  fc
    .record({ part: fc.constantFrom('iv', 'ct', 'tag'), at: fc.nat(), by: fc.nat() })
    .map(({ part, at, by }) => {
      const s = c[box]?.[part as 'iv' | 'ct' | 'tag'] as string
      const i = at % s.replace(/=+$/, '').length
      const next = B64.replace(s[i], '')[by % 63]
      return {
        ...c,
        [box]: { ...c[box], [part]: s.slice(0, i) + next + s.slice(i + 1) }
      } as Container
    })

test('shape checks never throw on arbitrary JSON', () => {
  fc.assert(
    fc.property(fc.jsonValue(), (v) => {
      expect(typeof isVaultData(v)).toBe('boolean')
      expect(typeof isExportData(v)).toBe('boolean')
      expect(typeof isContainer(v)).toBe('boolean')
      expect(typeof isAttachments(v)).toBe('boolean')
      expect(typeof isExportData({ projects: [], attachments: v })).toBe('boolean')
    }),
    { numRuns: 2000 }
  )
})

test('a vault file with arbitrary contents is rejected with an error, never crashes the reader', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zarubka-fuzz-'))
  await fc.assert(
    fc.asyncProperty(
      fc.oneof(
        fc.string(),
        fc.jsonValue().map((v) => JSON.stringify(v))
      ),
      async (raw) => {
        const path = join(dir, 'vault.zrb')
        writeFileSync(path, raw)
        await expect(readContainer(path)).rejects.toThrow(
          /Corrupted vault file|Unsupported vault format/
        )
      }
    ),
    { numRuns: 300 }
  )
})

test('a tampered wrapped key never opens', () => {
  fc.assert(
    fc.property(tampered('keyByRecovery'), (bad) => {
      let opened: Buffer | null = null
      try {
        opened = dekFromRecovery(bad, recoveryKey)
      } catch {}
      expect(opened).toBeNull()
    }),
    { numRuns: 500 }
  )
})

test('tampered data never passes authentication', () => {
  fc.assert(
    fc.property(tampered('data'), (bad) => {
      let opens = false
      try {
        opens = dataOpensWith(bad, dek)
      } catch {}
      expect(opens).toBe(false)
    }),
    { numRuns: 500 }
  )
})

test('only the real recovery key opens the vault', () => {
  fc.assert(
    fc.property(fc.string(), (key) => {
      const opened = dekFromRecovery(c, key)
      if (opened) expect(opened.equals(dek)).toBe(true)
    }),
    { numRuns: 1000 }
  )
})

test('any bytes decode to text', () => {
  fc.assert(
    fc.property(fc.uint8Array({ maxLength: 512 }), (bytes) => {
      expect(typeof decodeText(Buffer.from(bytes))).toBe('string')
    }),
    { numRuns: 1000 }
  )
})
