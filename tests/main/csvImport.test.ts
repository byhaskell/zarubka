import { expect, test } from 'vitest'
import { csvToProject, parseCsv } from '../../src/main/csvImport'

test('CSV: quoted fields keep commas, doubled quotes and line breaks; CRLF and a BOM are fine', () => {
  expect(parseCsv('﻿a,"b, c","say ""hi"""\r\n"line1\nline2",,x\n')).toEqual([
    ['a', 'b, c', 'say "hi"'],
    ['line1\nline2', '', 'x']
  ])
  expect(parseCsv('')).toEqual([])
})

test('a Bitwarden export becomes secret blocks, folders become headings', () => {
  const csv = [
    'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp',
    ',,login,GitHub,,,,https://github.com,me@example.com,pa55,otpauth://totp/x?secret=JBSWY3DP',
    ',,,,,,,,,,',
    'Робота,,login,Jira,"VPN first\n\nthen SSO",,,https://jira.example.com,me,secret,',
    'Робота,,note,Wi-Fi,,,,,,,'
  ].join('\n')
  expect(csvToProject('bitwarden_export.csv', csv, 'secrets')).toEqual({
    name: 'bitwarden_export',
    content: [
      'GitHub #secrets',
      'url: https://github.com',
      'login: me@example.com',
      'password: pa55',
      '2fa: otpauth://totp/x?secret=JBSWY3DP',
      '',
      '## Робота',
      '',
      'Jira #secrets',
      'url: https://jira.example.com',
      'login: me',
      'password: secret',
      'notes: VPN first',
      'notes: then SSO',
      '',
      'Wi-Fi #secrets',
      ''
    ].join('\n')
  })
})

test('1Password, KeePassXC and KeePass columns are found by their header names', () => {
  const onePassword =
    'Title,Url,Username,Password,OTPAuth,Favorite,Archived,Tags,Notes\nMail,https://m.ua,ann,p1,,,,,'
  expect(csvToProject('1p.csv', onePassword, 'доступи').content).toBe(
    'Mail #доступи\nurl: https://m.ua\nlogin: ann\npassword: p1\n'
  )
  const keepassxc =
    '"Group","Title","Username","Password","URL","Notes","TOTP"\n"Root/Email","Gmail","bob","p2","https://g.com","","JBSWY3DP"'
  expect(csvToProject('kx.csv', keepassxc, 'доступи').content).toBe(
    '## Root/Email\n\nGmail #доступи\nurl: https://g.com\nlogin: bob\npassword: p2\n2fa: JBSWY3DP\n'
  )
  const keepass =
    '"Account","Login Name","Password","Web Site","Comments"\n"Bank","c","p3","https://b.ua","PIN 1234"'
  expect(csvToProject('kp.csv', keepass, 'доступи').content).toBe(
    'Bank #доступи\nurl: https://b.ua\nlogin: c\npassword: p3\nnotes: PIN 1234\n'
  )
})

test('an entry without a name is named by its address or login; a file without login or password columns is not taken', () => {
  expect(
    csvToProject('x.csv', 'url,username,password\nhttps://a.ua,,p\n,bob,q', 'доступи').content
  ).toBe(
    'https://a.ua #доступи\nurl: https://a.ua\npassword: p\n\nbob #доступи\nlogin: bob\npassword: q\n'
  )
  expect(csvToProject('x.csv', 'a,b\n1,2', 'доступи')).toBeNull()
})
