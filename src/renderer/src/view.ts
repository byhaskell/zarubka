import type { TagStyle } from '../../shared/types'

export type View =
  | { kind: 'project'; id: string; line?: number; nonce?: number }
  | { kind: 'tag'; tag: string }
  | { kind: 'tasks'; done: boolean }
  | { kind: 'search'; query: string }
  | { kind: 'passwords' }
  | { kind: 'settings' }
  | { kind: 'trash' }

export function tagStyle(styles: TagStyle[], tag: string): TagStyle {
  return styles.find((s) => s.name === tag) ?? { name: tag, icon: '#', color: '' }
}
