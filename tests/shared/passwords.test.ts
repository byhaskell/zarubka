import { expect, test } from 'vitest'
import { passwordIssues } from '../../src/shared/passwords'
import type { Project } from '../../src/shared/types'

const at = '2026-12-01T10:00:00.000Z'
const P = (id: string, name: string, content: string): Project => ({
  id,
  name,
  content,
  createdAt: at,
  updatedAt: at
})

test('repeated and weak passwords are found; logins, 2FA keys and other tags are not checked', () => {
  const projects = [
    P(
      'a',
      'Сайт',
      [
        'prod #доступи',
        'login: admin@example.com',
        'password: Tr1cky-Long-Phrase',
        'pin: 1234',
        '2fa: JBSWY3DPEHPK3PXP',
        '',
        'ідея #ідея',
        'password: 123'
      ].join('\n')
    ),
    P(
      'b',
      'CRM',
      [
        'db #secrets',
        'user: admin@example.com',
        'Пароль: Tr1cky-Long-Phrase',
        'onlylettersbutlong',
        'otpauth://totp/x?secret=JBSWY3DPEHPK3PXP'
      ].join('\n')
    )
  ]
  expect(
    passwordIssues(projects).map(({ projectName, line, repeats, weak }) => [
      projectName,
      line,
      repeats,
      weak
    ])
  ).toEqual([
    ['Сайт', 2, 2, false],
    ['Сайт', 3, 1, true],
    ['CRM', 2, 2, false],
    ['CRM', 3, 1, true]
  ])
})

test('a vault with only strong, unique passwords has no issues', () => {
  expect(passwordIssues([P('a', 'A', 'x #доступи\npassword: Tr1cky-Long-Phrase')])).toEqual([])
})
