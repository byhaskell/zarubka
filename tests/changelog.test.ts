import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// the release workflow publishes this section as the release notes
test('CHANGELOG.md has a section for the current version', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  const changelog = readFileSync('CHANGELOG.md', 'utf8')
  expect(changelog).toMatch(
    new RegExp(`^## ${version.replaceAll('.', '\\.')} — \\d{4}-\\d{2}-\\d{2}$`, 'm')
  )
})
