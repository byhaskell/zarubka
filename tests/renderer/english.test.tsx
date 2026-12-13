// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import App from '../../src/renderer/src/App'
import { ExportDialog } from '../../src/renderer/src/components/ExportDialog'
import { ImportDialog } from '../../src/renderer/src/components/ImportDialog'
import i18n from '../../src/renderer/src/i18n'
import { Workspace } from '../../src/renderer/src/Workspace'
import { uniqueName } from '../../src/shared/tags'
import { withImported } from '../../src/shared/projects'
import { emptyVaultData, type VaultData } from '../../src/shared/types'
import { installApi } from './api'
import { gutterMouseDown } from './editorDom'

const screenshot = vi.hoisted(() => ({ toAttachment: vi.fn() }))
vi.mock('../../src/renderer/src/screenshot', async (original) => ({
  ...(await original<typeof import('../../src/renderer/src/screenshot')>()),
  toAttachment: screenshot.toAttachment
}))
const { ImageTooLarge } = await import('../../src/renderer/src/screenshot')

// jsdom does not implement scrolling
Element.prototype.scrollIntoView = () => {}

const DATE = '2026-12-01T10:00:00.000Z'

function englishData(): VaultData {
  const data = emptyVaultData('en')
  data.projects.push(
    {
      id: 'app',
      name: 'Mobile app',
      content:
        '## Meeting\n- [ ] build\n- [x] send the quote\n\nstaging #secrets\nuser: demo\npassword: s3cret\n\nidea #idea',
      createdAt: DATE,
      updatedAt: DATE
    },
    {
      id: 'design',
      name: 'Design',
      parentId: 'app',
      content: '- [ ] dark theme',
      createdAt: DATE,
      updatedAt: DATE
    },
    { id: 'site', name: 'Site', content: 'update the portfolio', createdAt: DATE, updatedAt: DATE }
  )
  data.trash = [
    {
      project: { id: 'old', name: 'Old', content: 'x', createdAt: DATE, updatedAt: DATE },
      deletedAt: '2026-12-04T10:00:00.000Z'
    }
  ]
  data.settings.backupDir = '/backups'
  return data
}

/** No Cyrillic in the text, nor in the titles, labels and placeholders people meet. */
function expectEnglish(): void {
  const attrs = [...document.querySelectorAll('[title],[aria-label],[placeholder],[alt]')].flatMap(
    (el) => ['title', 'aria-label', 'placeholder', 'alt'].map((a) => el.getAttribute(a) ?? '')
  )
  // the switch names Ukrainian in its own language on purpose
  const text = (document.body.textContent ?? '').replaceAll('УКР', '')
  expect(`${text}\n${attrs.join('\n')}`).not.toMatch(/[а-яіїєґ]/i)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

function Harness({ data: initial }: { data: VaultData }): React.JSX.Element {
  const [data, setData] = useState(initial)
  return (
    <Workspace
      data={data}
      update={(fn) => setData(fn)}
      flush={async () => {}}
      saveError="disk full"
      saveStatus="draft"
      openRequest={null}
      lastView={null}
      onViewChange={() => {}}
      onLock={() => {}}
    />
  )
}

test('setup, recovery key, biometric and import offers are in English', async () => {
  installApi({ vault: 'new', biometricSupported: true })
  render(<App />)
  await screen.findByRole('heading', { name: 'Create a master password' })
  fireEvent.change(screen.getByPlaceholderText('Master password'), { target: { value: 'ab' } })
  fireEvent.change(screen.getByPlaceholderText('Repeat password'), { target: { value: 'abc' } })
  expectEnglish()
  for (const field of ['Master password', 'Repeat password'])
    fireEvent.change(screen.getByPlaceholderText(field), { target: { value: 'correct horse' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create vault' }))
  await screen.findByRole('heading', { name: 'Recovery key' })
  fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
  await screen.findByText(/^Copied/)
  expectEnglish()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await screen.findByRole('heading', { name: 'Sign in with Touch ID?' })
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'No, password only' }))
  await screen.findByRole('heading', { name: 'Bring in existing notes?' })
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'Choose files…' }))
  await screen.findByRole('button', { name: 'Move to trash' })
  expectEnglish()
})

test('the lock and recovery screens are in English', async () => {
  const { api } = installApi({ biometricSupported: true, biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce('stale' as never)
  render(<App />)
  fireEvent.change(await screen.findByPlaceholderText('Master password'), {
    target: { value: 'wrong' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  await screen.findByText('Wrong password')
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'Forgot password' }))
  await screen.findByRole('heading', { name: 'Restore access' })
  api.recover.mockResolvedValueOnce(null)
  fireEvent.change(screen.getByPlaceholderText('Recovery key'), { target: { value: 'K' } })
  for (const field of ['New master password', 'Repeat password'])
    fireEvent.change(screen.getByPlaceholderText(field), { target: { value: 'correct horse' } })
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  await screen.findByText('This recovery key does not fit')
  expectEnglish()
})

test('an unreadable vault is explained in English', async () => {
  const { api } = installApi()
  api.status.mockRejectedValueOnce(new Error('bad header'))
  render(<App />)
  await screen.findByText('The vault file is damaged or unreadable.')
  expectEnglish()
})

test('the workspace, its lists, menus and settings are in English', async () => {
  installApi({}, englishData())
  render(<Harness data={englishData()} />)
  expect(screen.getByRole('button', { name: 'Export…' })).toBeTruthy()
  expectEnglish()

  fireEvent.click(screen.getByRole('button', { name: 'Actions for Mobile app' }))
  expectEnglish()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Move to…' }))
  expectEnglish()
  fireEvent.keyDown(document, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: /Tasks/ }))
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'Done' }))
  expectEnglish()

  fireEvent.click(screen.getByRole('button', { name: /secrets/ }))
  expectEnglish()

  fireEvent.change(screen.getByPlaceholderText('Search all projects'), { target: { value: 'zzz' } })
  expect(screen.getByText('Nothing found.')).toBeTruthy()
  expectEnglish()

  fireEvent.keyDown(window, { code: 'KeyK', metaKey: true })
  fireEvent.change(screen.getByPlaceholderText('Project name'), { target: { value: 'zzz' } })
  expect(screen.getByText('Nothing found')).toBeTruthy()
  expectEnglish()
  fireEvent.keyDown(document, { key: 'Escape' })

  fireEvent.click(screen.getByRole('button', { name: 'Mobile app' }))
  fireEvent.keyDown(window, { code: 'KeyO', metaKey: true, shiftKey: true })
  expect(screen.getByRole('dialog', { name: 'Contents' })).toBeTruthy()
  expectEnglish()
  fireEvent.change(screen.getByPlaceholderText('Heading'), { target: { value: 'zzz' } })
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))

  fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await screen.findByRole('heading', { name: 'Settings' })
  expectEnglish()

  fireEvent.click(screen.getByRole('button', { name: /Trash/ }))
  expect(screen.getByText(/Deleted December 4/)).toBeTruthy()
  expectEnglish()
})

test('the export and import dialogs are in English, and names are shown as typed', async () => {
  installApi()
  const data = englishData()
  data.projects[0].name = '{{name}} <b>x</b>'
  render(<ExportDialog data={data} project={data.projects[0]} onClose={vi.fn()} />)
  expect(screen.getByRole('dialog', { name: 'Export “{{name}} <b>x</b>”' })).toBeTruthy()
  expectEnglish()
  fireEvent.click(screen.getByLabelText(/Encrypted file/))
  expectEnglish()
})

test('the import dialog is in English', async () => {
  installApi()
  render(<ImportDialog update={vi.fn()} flush={async () => {}} onClose={vi.fn()} />)
  expectEnglish()
  fireEvent.click(screen.getByRole('button', { name: 'Encrypted file (.zrbx)…' }))
  await screen.findByPlaceholderText('Password of this file')
  fireEvent.change(screen.getByPlaceholderText('Password of this file'), {
    target: { value: 'wrong' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Import' }))
  await screen.findByText('Wrong password')
  expectEnglish()
})

test('a pasted image that is too large is explained in English', async () => {
  screenshot.toAttachment.mockRejectedValueOnce(new ImageTooLarge())
  installApi({}, englishData())
  render(<Harness data={englishData()} />)
  const event = new Event('paste', { bubbles: true, cancelable: true })
  const file = new File([new Uint8Array(4)], 'shot.png', { type: 'image/png' })
  Object.defineProperty(event, 'clipboardData', {
    value: { types: ['Files'], files: [file], getData: () => '' }
  })
  act(() => {
    document.querySelector('.cm-content')?.dispatchEvent(event)
  })
  await screen.findByText('The image is too large')
  expectEnglish()
})

test('an imported project with a taken name gets an English suffix', () => {
  expect(uniqueName('a', ['a'], 'import')).toBe('a (import)')
  expect(uniqueName('a', ['a', 'a (import)'], 'import')).toBe('a (import 2)')
  const data = englishData()
  const next = withImported(data, [{ id: 'x', name: 'Site', content: '' }], {}, 'import')
  expect(next.projects.at(-1)?.name).toBe('Site (import)')
})

test('in English the export always offers to leave out #secrets, even in a project without it', () => {
  installApi()
  const data = englishData()
  render(<ExportDialog data={data} project={data.projects[2]} onClose={vi.fn()} />)
  expect((screen.getByLabelText(/secrets/) as HTMLInputElement).checked).toBe(true)
  expect(screen.queryByLabelText(/доступи/)).toBeNull()
})

test('a Ukrainian vault exported in English still offers to leave out #secrets', () => {
  installApi()
  const data = emptyVaultData('uk')
  data.projects.push({ id: 's', name: 'Site', content: 'x', createdAt: DATE, updatedAt: DATE })
  render(<ExportDialog data={data} project={data.projects[0]} onClose={vi.fn()} />)
  expect((screen.getByLabelText(/secrets/) as HTMLInputElement).checked).toBe(true)
})

test('the gutter menu and the full-size image are in English', () => {
  installApi()
  const data = englishData()
  data.projects[0].content += '\n\n![](att:0123456789abcdef)'
  data.attachments = { '0123456789abcdef': 'AAAA' }
  render(<Harness data={data} />)
  gutterMouseDown(1)
  expect(screen.getByRole('menu')).toBeTruthy()
  expectEnglish()
  fireEvent.keyDown(document, { key: 'Escape' })
  fireEvent.click(document.querySelector('img.att-image') as HTMLImageElement)
  expect(document.querySelector('.image-overlay img')).not.toBeNull()
  expectEnglish()
})

test('confirmations are asked in English with English buttons', () => {
  installApi({}, englishData())
  render(<Harness data={englishData()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Actions for Mobile app' }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))
  const dialog = screen.getByRole('dialog', {
    name: 'Delete “Mobile app” with its subprojects (1)? You can restore it from the trash within 30 days.'
  })
  expect([...dialog.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
    'Cancel',
    'Delete'
  ])
  expectEnglish()
})
