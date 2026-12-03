import type { Attachments, VaultData } from './types'

export const ATTACHMENT_ID = /^[0-9a-f]{16}$/
const REF = /!\[[^\]\n]*\]\(att:([0-9a-f]{16})\)/g

export const attachmentRef = (id: string): string => `![](att:${id})`

export function attachmentIds(text: string): string[] {
  return [...new Set([...text.matchAll(REF)].map((m) => m[1]))]
}

/** Columns stay where they were, so ranges found in the result apply to the original line. */
export const blankAttachmentRefs = (line: string): string =>
  line.replace(REF, (ref) => ' '.repeat(ref.length))

export function pickAttachments(all: Attachments, texts: string[]): Attachments {
  const picked: Attachments = {}
  for (const id of attachmentIds(texts.join('\n'))) if (id in all) picked[id] = all[id]
  return picked
}

export function pruneAttachments(data: VaultData): VaultData {
  if (!data.attachments) return data
  const texts = [...data.projects, ...(data.trash ?? []).map((t) => t.project)].map(
    (p) => p.content
  )
  return { ...data, attachments: pickAttachments(data.attachments, texts) }
}

export const inlineAttachments = (markdown: string, all: Attachments): string =>
  markdown.replace(REF, (ref, id: string) =>
    id in all ? ref.replace(`att:${id}`, `data:image/webp;base64,${all[id]}`) : ref
  )
