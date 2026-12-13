// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { ExportDialog } from '../../src/renderer/src/components/ExportDialog'
import { ImportDialog } from '../../src/renderer/src/components/ImportDialog'
import { Modal } from '../../src/renderer/src/components/Modal'
import type { VaultData } from '../../src/shared/types'
import { demoData, installApi } from './api'

type Vault = { data: VaultData }

function StatefulImport({
  vault,
  flush,
  onClose
}: {
  vault: Vault
  flush: () => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [data, setData] = useState(vault.data)
  vault.data = data
  return <ImportDialog update={(fn) => setData((d) => fn(d))} flush={flush} onClose={onClose} />
}

function renderImport() {
  const vault = { data: demoData() }
  const onClose = vi.fn()
  const flush = vi.fn(async () => {})
  render(<StatefulImport vault={vault} flush={flush} onClose={onClose} />)
  return { onClose, flush, names: () => vault.data.projects.map((p) => p.name) }
}

function fillPassword(label: string, password: string, repeat = password): void {
  fireEvent.change(screen.getByPlaceholderText(label), { target: { value: password } })
  fireEvent.change(screen.getByPlaceholderText('Повторіть пароль'), { target: { value: repeat } })
}

function saveButton(): HTMLButtonElement {
  return screen.getByRole('button', { name: 'Зберегти файл…' }) as HTMLButtonElement
}

test('Escape and a click outside close the modal, other keys do not', () => {
  const onClose = vi.fn()
  const { unmount } = render(
    <Modal title="Діалог" onClose={onClose}>
      <p>вміст</p>
    </Modal>
  )
  expect(screen.getByRole('dialog', { name: 'Діалог' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Enter' })
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(1)
  fireEvent.mouseDown(screen.getByRole('button', { name: 'Закрити' }))
  expect(onClose).toHaveBeenCalledTimes(2)
  unmount()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('text files are imported and the originals can be moved to the trash', async () => {
  const { api } = installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Файли md/txt…' }))
  expect(
    await screen.findByText('Імпортовано файлів: 1. Перемістити оригінали в кошик?')
  ).toBeTruthy()
  expect(view.names()).toContain('notes')
  fireEvent.click(screen.getByRole('button', { name: 'Перемістити в кошик' }))
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  expect(view.flush).toHaveBeenCalled()
  expect(api.trashImportedFiles).toHaveBeenCalled()
})

test('imported text files can be kept in place', async () => {
  const { api } = installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Файли md/txt…' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Залишити файли' }))
  expect(view.onClose).toHaveBeenCalled()
  expect(api.trashImportedFiles).not.toHaveBeenCalled()
})

test('a password CSV becomes a project, and the CSV is offered to the trash', async () => {
  const { api } = installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'CSV з менеджера паролів…' }))
  expect(
    await screen.findByText('Імпортовано файлів: 1. Перемістити оригінали в кошик?')
  ).toBeTruthy()
  expect(view.names()).toContain('bitwarden')
  expect(api.importPasswordCsv).toHaveBeenCalled()
})

test('a notes folder comes in with its subprojects, and nothing is offered to the trash', async () => {
  const { api } = installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Папка з нотатками…' }))
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  expect(view.names()).toEqual(expect.arrayContaining(['Робота', 'План']))
  expect(api.trashImportedFiles).not.toHaveBeenCalled()
})

test('a cancelled folder import keeps the dialog open', async () => {
  const { api } = installApi()
  api.importNotesFolder.mockResolvedValueOnce({ projects: [], count: 0 })
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Папка з нотатками…' }))
  await waitFor(() => expect(api.importNotesFolder).toHaveBeenCalled())
  expect(view.onClose).not.toHaveBeenCalled()
})

test('a cancelled text import changes nothing', async () => {
  const { api } = installApi()
  api.importTextFiles.mockResolvedValueOnce({ projects: [], count: 0 })
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Файли md/txt…' }))
  await waitFor(() => expect(api.importTextFiles).toHaveBeenCalled())
  expect(screen.getByText('Кожен md або txt файл стане окремим проєктом.')).toBeTruthy()
  expect(view.names()).toHaveLength(3)
  expect(view.onClose).not.toHaveBeenCalled()
})

test('a failed text import shows the error', async () => {
  const { api } = installApi()
  api.importTextFiles.mockRejectedValueOnce(new Error('файл зайнятий'))
  renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Файли md/txt…' }))
  expect(await screen.findByText('Не вдалося: файл зайнятий')).toBeTruthy()
})

test('a failed trash move keeps the dialog with the error', async () => {
  const { api } = installApi()
  api.trashImportedFiles.mockRejectedValueOnce(new Error('немає доступу'))
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Файли md/txt…' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Перемістити в кошик' }))
  expect(await screen.findByText('Не вдалося: немає доступу')).toBeTruthy()
  expect(view.onClose).not.toHaveBeenCalled()
})

test('an encrypted file needs its password: wrong keeps the dialog, right imports', async () => {
  const { api } = installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Зашифрований файл (.zrbx)…' }))
  expect(await screen.findByText('backup.zrbx')).toBeTruthy()
  const password = screen.getByPlaceholderText('Пароль цього файлу')
  const submit = screen.getByRole('button', { name: 'Імпортувати' }) as HTMLButtonElement
  expect(submit.disabled).toBe(true)

  fireEvent.change(password, { target: { value: 'wrong' } })
  fireEvent.click(submit)
  expect(await screen.findByText('Невірний пароль')).toBeTruthy()
  expect(view.onClose).not.toHaveBeenCalled()

  fireEvent.change(password, { target: { value: 'right' } })
  expect(screen.queryByText('Невірний пароль')).toBeNull()
  fireEvent.click(submit)
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  expect(api.importEncrypted).toHaveBeenLastCalledWith('right')
  expect(view.names()).toContain('Імпорт')
})

test('a damaged encrypted file is reported', async () => {
  const { api } = installApi()
  api.importEncrypted.mockRejectedValueOnce(new Error('bad header'))
  renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Зашифрований файл (.zrbx)…' }))
  fireEvent.change(await screen.findByPlaceholderText('Пароль цього файлу'), {
    target: { value: 'right' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Імпортувати' }))
  expect(await screen.findByText('Файл пошкоджено або це не експорт Zarubka')).toBeTruthy()
})

test('cancelling the encrypted import closes the dialog', async () => {
  installApi()
  const view = renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Зашифрований файл (.zrbx)…' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Скасувати' }))
  expect(view.onClose).toHaveBeenCalled()
})

test('cancelling the file picker keeps the choice screen', async () => {
  const { api } = installApi()
  api.pickEncryptedFile.mockResolvedValueOnce(null)
  renderImport()
  fireEvent.click(screen.getByRole('button', { name: 'Зашифрований файл (.zrbx)…' }))
  await waitFor(() => expect(api.pickEncryptedFile).toHaveBeenCalled())
  expect(screen.queryByPlaceholderText('Пароль цього файлу')).toBeNull()
  expect(screen.getByRole('button', { name: 'Файли md/txt…' })).toBeTruthy()
})

const IMG = {
  app: 'a000000000000000',
  secret: 'b000000000000000',
  design: 'c000000000000000',
  site: 'd000000000000000',
  orphan: 'e000000000000000'
}

/** Demo vault with an image in each place an export has to tell apart. */
function demoWithImages(): VaultData {
  const data = demoData()
  const [app, design, site] = data.projects
  app.content = app.content
    .replace('## Зустріч', `## Зустріч\n![](att:${IMG.app})`)
    .replace('user: demo', `user: demo\n![](att:${IMG.secret})`)
  design.content += `\n![](att:${IMG.design})`
  site.content += `\n![](att:${IMG.site})`
  data.attachments = Object.fromEntries(Object.values(IMG).map((id) => [id, `${id[0]}AAA`]))
  return data
}

function renderExport(withProject: boolean, data: VaultData = demoData()) {
  const onClose = vi.fn()
  const project = withProject ? data.projects[0] : undefined
  render(<ExportDialog data={data} project={project} onClose={onClose} />)
  return { onClose, data }
}

test('a project exports to Markdown without #доступи blocks by default', async () => {
  const { api } = installApi()
  const view = renderExport(true)
  expect(screen.getByRole('dialog', { name: 'Експорт «Мобільний застосунок»' })).toBeTruthy()
  const access = screen.getByLabelText('🔑 доступи') as HTMLInputElement
  const idea = screen.getByLabelText('💡 ідея') as HTMLInputElement
  expect(access.checked).toBe(true)
  expect(idea.checked).toBe(false)
  expect(screen.queryByPlaceholderText('Пароль для файлу')).toBeNull()

  fireEvent.click(saveButton())
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  const [name, markdown] = api.exportMarkdown.mock.calls[0] as unknown as [string, string]
  expect(name).toBe('Мобільний застосунок')
  expect(markdown).toContain('## Дизайн')
  expect(markdown).toContain('ідея #ідея')
  expect(markdown).not.toContain('s3cret')
})

test('#secrets blocks are left out of a Markdown export by default too', async () => {
  const { api } = installApi()
  const data = demoData()
  data.projects[0].content = 'prod #secrets\ntoken: t0ken\n\nopen'
  renderExport(true, data)
  expect((screen.getByLabelText(/secrets/) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(saveButton())
  await waitFor(() => expect(api.exportMarkdown).toHaveBeenCalled())
  const markdown = api.exportMarkdown.mock.calls[0][1] as unknown as string
  expect(markdown).not.toContain('t0ken')
  expect(markdown).toContain('open')
})

test('the excluded tags can be changed before a Markdown export', async () => {
  const { api } = installApi()
  renderExport(true)
  fireEvent.click(screen.getByLabelText('🔑 доступи'))
  fireEvent.click(screen.getByLabelText('💡 ідея'))
  fireEvent.click(saveButton())
  await waitFor(() => expect(api.exportMarkdown).toHaveBeenCalled())
  const markdown = api.exportMarkdown.mock.calls[0][1] as unknown as string
  expect(markdown).toContain('s3cret')
  expect(markdown).not.toContain('ідея #ідея')
})

test('an encrypted project export needs matching passwords', async () => {
  const { api } = installApi()
  const view = renderExport(true)
  fireEvent.click(screen.getByLabelText('Зашифрований файл (.zrbx)', { exact: false }))
  expect(saveButton().disabled).toBe(true)
  fillPassword('Пароль для файлу', 'file-password', 'file-passw0rd')
  expect(screen.getByText('Паролі не збігаються')).toBeTruthy()
  expect(saveButton().disabled).toBe(true)

  fireEvent.change(screen.getByPlaceholderText('Повторіть пароль'), {
    target: { value: 'file-password' }
  })
  fireEvent.click(saveButton())
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  const [name, projects, , password] = api.exportEncrypted.mock.calls[0]
  expect(name).toBe('Мобільний застосунок')
  expect(password).toBe('file-password')
  expect(projects.map((p) => p.name)).toEqual(['Мобільний застосунок', 'Дизайн'])
  expect(projects[0].content).not.toContain('s3cret')
  expect(projects[1]).toMatchObject({ id: 'design', parentId: 'app' })
})

test('switching back to Markdown drops the password requirement', () => {
  installApi()
  renderExport(true)
  fireEvent.click(screen.getByLabelText('Зашифрований файл (.zrbx)', { exact: false }))
  expect(screen.getByPlaceholderText('Пароль для файлу')).toBeTruthy()
  fireEvent.click(screen.getByLabelText('Markdown (.md)', { exact: false }))
  expect(screen.queryByPlaceholderText('Пароль для файлу')).toBeNull()
  expect(saveButton().disabled).toBe(false)
})

test('a full backup exports every project encrypted', async () => {
  const { api } = installApi()
  const view = renderExport(false)
  expect(screen.getByRole('dialog', { name: 'Бекап усіх проєктів' })).toBeTruthy()
  expect(screen.queryByText('Не включати блоки з тегами')).toBeNull()
  fillPassword('Пароль для файлу', 'backup-password')
  fireEvent.click(saveButton())
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  const [name, projects, , password] = api.exportEncrypted.mock.calls[0]
  expect(name).toMatch(/^zarubka-backup-\d{4}-\d{2}-\d{2}$/)
  expect(password).toBe('backup-password')
  expect(projects).toHaveLength(3)
  expect(projects[0].content).toContain('s3cret')
})

test('a cancelled save dialog keeps the export open', async () => {
  const { api } = installApi()
  api.exportEncrypted.mockResolvedValueOnce(false)
  const view = renderExport(false)
  fillPassword('Пароль для файлу', 'backup-password')
  fireEvent.click(saveButton())
  await waitFor(() => expect(api.exportEncrypted).toHaveBeenCalled())
  await waitFor(() => expect(saveButton().disabled).toBe(false))
  expect(view.onClose).not.toHaveBeenCalled()
})

test('an export failure is shown and the dialog stays open', async () => {
  const { api } = installApi()
  api.exportMarkdown.mockRejectedValueOnce(new Error('диск заповнено'))
  const view = renderExport(true)
  fireEvent.click(saveButton())
  expect(await screen.findByText('Не вдалося: диск заповнено')).toBeTruthy()
  expect(view.onClose).not.toHaveBeenCalled()
  expect(saveButton().disabled).toBe(false)
})

test('Cancel closes the export dialog', () => {
  const { api } = installApi()
  const view = renderExport(true)
  fireEvent.click(screen.getByRole('button', { name: 'Скасувати' }))
  expect(view.onClose).toHaveBeenCalled()
  expect(api.exportMarkdown).not.toHaveBeenCalled()
})

test('a project export carries only the images of the projects it exports', async () => {
  const { api } = installApi()
  const view = renderExport(true, demoWithImages())
  fireEvent.click(screen.getByLabelText('Зашифрований файл (.zrbx)', { exact: false }))
  fillPassword('Пароль для файлу', 'file-password')
  fireEvent.click(saveButton())
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  const attachments = api.exportEncrypted.mock.calls[0][2]
  expect(Object.keys(attachments).sort()).toEqual([IMG.app, IMG.design])
})

test('a full backup carries the images of every project', async () => {
  const { api } = installApi()
  const view = renderExport(false, demoWithImages())
  fillPassword('Пароль для файлу', 'backup-password')
  fireEvent.click(saveButton())
  await waitFor(() => expect(view.onClose).toHaveBeenCalled())
  const attachments = api.exportEncrypted.mock.calls[0][2]
  expect(Object.keys(attachments).sort()).toEqual([IMG.app, IMG.secret, IMG.design, IMG.site])
})

test('a Markdown export embeds its images', async () => {
  const { api } = installApi()
  renderExport(true, demoWithImages())
  fireEvent.click(saveButton())
  await waitFor(() => expect(api.exportMarkdown).toHaveBeenCalled())
  const markdown = api.exportMarkdown.mock.calls[0][1] as unknown as string
  expect(markdown).toContain(`![](data:image/webp;base64,${IMG.app[0]}AAA)`)
  expect(markdown).not.toContain('att:')
})

test('an encrypted import adds its images to the vault', async () => {
  const { api } = installApi()
  api.importEncrypted.mockResolvedValueOnce({
    projects: [{ name: 'Зі скрином', content: `![](att:${IMG.app})` }],
    attachments: { [IMG.app]: 'AAAA' }
  })
  const vault = { data: demoData() }
  const onClose = vi.fn()
  render(<StatefulImport vault={vault} flush={async () => {}} onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Зашифрований файл (.zrbx)…' }))
  fireEvent.change(await screen.findByPlaceholderText('Пароль цього файлу'), {
    target: { value: 'right' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Імпортувати' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(vault.data.attachments).toEqual({ [IMG.app]: 'AAAA' })
})
