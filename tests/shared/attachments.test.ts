import { expect, test } from 'vitest'
import {
  attachmentIds,
  attachmentRef,
  blankAttachmentRefs,
  inlineAttachments,
  pickAttachments,
  pruneAttachments
} from '../../src/shared/attachments'
import { emptyVaultData, type Project, type VaultData } from '../../src/shared/types'

const A = '0123456789abcdef'
const B = 'fedcba9876543210'
const C = '00000000000000aa'

const project = (id: string, content: string): Project => ({
  id,
  name: id,
  content,
  createdAt: '2026-12-03T00:00:00.000Z',
  updatedAt: '2026-12-03T00:00:00.000Z'
})

test('attachmentRef writes a markdown image pointing at the attachment', () => {
  expect(attachmentRef(A)).toBe(`![](att:${A})`)
})

test('attachmentIds finds every reference once', () => {
  expect(attachmentIds(`a ![](att:${A}) b ![x](att:${A})\n![](att:${B})`)).toEqual([A, B])
  expect(attachmentIds('![](att:XYZ)')).toEqual([])
})

test('blankAttachmentRefs keeps columns', () => {
  expect(blankAttachmentRefs(`vpn: ![](att:${A})`)).toBe(`vpn: ${' '.repeat(25)}`)
})

test('pickAttachments keeps only referenced and known images', () => {
  const all = { [A]: 'AAAA', [B]: 'BBBB' }
  expect(pickAttachments(all, [`![](att:${A})`, `![](att:${C})`])).toEqual({ [A]: 'AAAA' })
})

test('pruneAttachments drops images nothing points to, keeps those in the trash', () => {
  const data: VaultData = {
    ...emptyVaultData(),
    projects: [project('p', `![](att:${A})`)],
    trash: [{ project: project('t', `![](att:${B})`), deletedAt: '2026-12-03T00:00:00.000Z' }],
    attachments: { [A]: 'AAAA', [B]: 'BBBB', [C]: 'CCCC' }
  }
  expect(pruneAttachments(data).attachments).toEqual({ [A]: 'AAAA', [B]: 'BBBB' })
  const plain = emptyVaultData()
  expect(pruneAttachments(plain)).toBe(plain)
})

test('inlineAttachments embeds known images as data URIs', () => {
  expect(inlineAttachments(`![](att:${A}) ![](att:${C})`, { [A]: 'AAAA' })).toBe(
    `![](data:image/webp;base64,AAAA) ![](att:${C})`
  )
})
