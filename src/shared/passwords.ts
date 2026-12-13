import { projectLabel } from './projects'
import { secretRanges } from './secrets'
import type { LineRef, Project } from './types'

// logins, URLs and 2FA keys repeat by nature; only what is named like a password is checked
const PASSWORD_KEY = /pass|парол|pwd|pin/i
const MIN_LENGTH = 12

export type PasswordIssue = LineRef & { repeats: number; weak: boolean }

const isWeak = (value: string): boolean =>
  value.length < MIN_LENGTH || /^\d+$/.test(value) || /^\p{L}+$/u.test(value)

/** Values in secrets blocks used more than once, or too short or of one kind of character. */
export function passwordIssues(projects: Project[]): PasswordIssue[] {
  const found = projects.flatMap((project) => {
    const lines = project.content.split('\n')
    return secretRanges(project.content)
      .filter((r) => {
        const key = lines[r.line].slice(0, r.from)
        return key.trim() === '' ? !r.value.startsWith('otpauth:') : PASSWORD_KEY.test(key)
      })
      .map((r) => ({ project, line: r.line, text: lines[r.line], value: r.value }))
  })
  const uses = new Map<string, number>()
  for (const f of found) uses.set(f.value, (uses.get(f.value) ?? 0) + 1)
  return found.flatMap(({ project, line, text, value }) => {
    const repeats = uses.get(value) as number
    const weak = isWeak(value)
    if (repeats === 1 && !weak) return []
    const projectName = projectLabel(project, projects)
    return [{ projectId: project.id, projectName, line, text, repeats, weak }]
  })
}
