// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { MAX_NAME_CHARS, type VaultData } from '../../src/shared/types'
import { demoData, installApi } from './api'
import { expectFollowsLanguage } from './language'

afterEach(() => {
  vi.restoreAllMocks()
})

type Vault = { data: VaultData }

function StatefulSettings({
  vault,
  onBackup
}: {
  vault: Vault
  onBackup: () => void
}): React.JSX.Element {
  const [data, setData] = useState(vault.data)
  vault.data = data
  return <Settings data={data} update={(fn) => setData((d) => fn(d))} onBackup={onBackup} />
}

function renderSettings(data: VaultData = demoData()) {
  const vault = { data }
  const onBackup = vi.fn()
  render(<StatefulSettings vault={vault} onBackup={onBackup} />)
  return { onBackup, data: () => vault.data }
}

function checkbox(text: string): HTMLInputElement {
  return screen.getByLabelText(text, { exact: false }) as HTMLInputElement
}

function fillNewPassword(label: string, password: string, repeat = password): void {
  fireEvent.change(screen.getByPlaceholderText(label), { target: { value: password } })
  fireEvent.change(screen.getByPlaceholderText('Повторіть пароль'), { target: { value: repeat } })
}

test('changing the master password reports success and clears the form', async () => {
  const { api } = installApi()
  renderSettings()
  const [current] = screen.getAllByPlaceholderText('Поточний пароль')
  const submit = screen.getByRole('button', { name: 'Змінити пароль' }) as HTMLButtonElement
  fireEvent.change(current, { target: { value: 'old-pass' } })
  fillNewPassword('Новий пароль', 'new-password')
  expect(submit.disabled).toBe(false)
  fireEvent.click(submit)
  expect(await screen.findByText('Пароль змінено.')).toBeTruthy()
  expect(api.changePassword).toHaveBeenCalledWith('old-pass', 'new-password')
  expect((screen.getAllByPlaceholderText('Поточний пароль')[0] as HTMLInputElement).value).toBe('')
  expect((screen.getByPlaceholderText('Новий пароль') as HTMLInputElement).value).toBe('')
})

test('a wrong current password is reported', async () => {
  const { api } = installApi()
  api.changePassword.mockResolvedValueOnce(false)
  renderSettings()
  fireEvent.change(screen.getAllByPlaceholderText('Поточний пароль')[0], {
    target: { value: 'bad' }
  })
  fillNewPassword('Новий пароль', 'new-password')
  fireEvent.click(screen.getByRole('button', { name: 'Змінити пароль' }))
  expect(await screen.findByText('Поточний пароль невірний')).toBeTruthy()
})

test('a failed password change shows the error', async () => {
  const { api } = installApi()
  api.changePassword.mockRejectedValueOnce(new Error('диск недоступний'))
  renderSettings()
  fireEvent.change(screen.getAllByPlaceholderText('Поточний пароль')[0], {
    target: { value: 'old-pass' }
  })
  fillNewPassword('Новий пароль', 'new-password')
  fireEvent.click(screen.getByRole('button', { name: 'Змінити пароль' }))
  expect(await screen.findByText('Не вдалося: диск недоступний')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: диск недоступний', 'Failed: диск недоступний')
})

test('the password change stays disabled until the new password is valid', async () => {
  installApi()
  renderSettings()
  fireEvent.change(screen.getAllByPlaceholderText('Поточний пароль')[0], {
    target: { value: 'old-pass' }
  })
  fillNewPassword('Новий пароль', 'new-password', 'other-password')
  const submit = screen.getByRole('button', { name: 'Змінити пароль' }) as HTMLButtonElement
  expect(submit.disabled).toBe(true)
  fireEvent.submit(submit.closest('form') as HTMLFormElement)
  expect(window.zarubka.changePassword).not.toHaveBeenCalled()
})

test('a new recovery key is shown and can be copied or saved', async () => {
  const { api } = installApi()
  renderSettings()
  const password = screen.getAllByPlaceholderText('Поточний пароль')[1]
  fireEvent.change(password, { target: { value: 'right' } })
  fireEvent.click(screen.getByRole('button', { name: 'Створити новий ключ' }))
  const key = 'NEWK-EYAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG'
  expect(await screen.findByText(key)).toBeTruthy()
  expect(api.regenerateRecoveryKey).toHaveBeenCalledWith('right')
  expect(screen.getByText('Старий ключ більше не діє. Збережіть цей.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Скопіювати' }))
  expect(api.copyRecoveryKey).toHaveBeenCalledWith(key)
  fireEvent.click(screen.getByRole('button', { name: 'Зберегти у файл…' }))
  expect(api.saveRecoveryKeyFile).toHaveBeenCalledWith(key)
})

test('a wrong password for a new recovery key is reported until the input changes', async () => {
  const { api } = installApi()
  api.regenerateRecoveryKey.mockResolvedValueOnce(null as unknown as string)
  renderSettings()
  const password = screen.getAllByPlaceholderText('Поточний пароль')[1]
  fireEvent.change(password, { target: { value: 'nope' } })
  fireEvent.click(screen.getByRole('button', { name: 'Створити новий ключ' }))
  expect(await screen.findByText('Невірний пароль')).toBeTruthy()
  fireEvent.change(password, { target: { value: 'n' } })
  expect(screen.queryByText('Невірний пароль')).toBeNull()
})

test('a failed recovery key regeneration shows the error', async () => {
  const { api } = installApi()
  api.regenerateRecoveryKey.mockRejectedValueOnce(
    new Error("Error invoking remote method 'x': Error: зламано")
  )
  renderSettings()
  fireEvent.change(screen.getAllByPlaceholderText('Поточний пароль')[1], {
    target: { value: 'right' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Створити новий ключ' }))
  expect(await screen.findByText('Не вдалося: зламано')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: зламано', 'Failed: зламано')
})

test('the biometric section is hidden when unsupported', async () => {
  const { api } = installApi({ biometricSupported: false })
  renderSettings()
  await waitFor(() => expect(api.status).toHaveBeenCalled())
  expect(screen.queryByText('Touch ID')).toBeNull()
  expect(screen.queryByText('Windows Hello')).toBeNull()
})

test('biometric unlock can be enabled with Touch ID', async () => {
  const { api } = installApi({ biometricSupported: true, biometricEnabled: false })
  renderSettings()
  expect(await screen.findByRole('heading', { name: 'Touch ID' })).toBeTruthy()
  const box = checkbox('Відкривати через Touch ID')
  expect(box.checked).toBe(false)
  api.status.mockResolvedValueOnce({
    vault: 'unlocked',
    platform: 'darwin',
    biometricSupported: true,
    biometricEnabled: true
  })
  fireEvent.click(box)
  await waitFor(() => expect(checkbox('Відкривати через Touch ID').checked).toBe(true))
  expect(api.setBiometric).toHaveBeenCalledWith(true)
})

test('Windows Hello can be disabled and a failure is shown', async () => {
  const { api } = installApi({
    platform: 'win32',
    biometricSupported: true,
    biometricEnabled: true
  })
  api.setBiometric.mockRejectedValueOnce(new Error('немає датчика'))
  renderSettings()
  expect(await screen.findByRole('heading', { name: 'Windows Hello' })).toBeTruthy()
  fireEvent.click(checkbox('Відкривати через Windows Hello'))
  expect(await screen.findByText('Не вдалося: немає датчика')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: немає датчика', 'Failed: немає датчика')
  expect(api.setBiometric).toHaveBeenCalledWith(false)
  expect(api.status).toHaveBeenCalledTimes(2)
})

test('screen-capture protection and markdown highlight toggle the settings', async () => {
  installApi()
  const view = renderSettings()
  const protection = checkbox('Ховати вікно від запису екрана')
  const highlight = checkbox('Підсвічувати Markdown')
  expect(protection.checked).toBe(true)
  expect(highlight.checked).toBe(true)
  fireEvent.click(protection)
  fireEvent.click(highlight)
  expect(view.data().settings.contentProtection).toBe(false)
  expect(view.data().settings.markdownHighlight).toBe(false)
  expect(protection.checked).toBe(false)
  fireEvent.click(protection)
  expect(view.data().settings.contentProtection).toBe(true)
})

test('screen-capture protection is hidden on Linux', () => {
  installApi()
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Linux x86_64')
  renderSettings()
  expect(screen.queryByRole('heading', { name: 'Запис екрана' })).toBeNull()
  expect(
    screen.getByText('Ctrl+Shift+Space показує або ховає Zarubka, Ctrl+Alt+Shift+Space', {
      exact: false
    })
  ).toBeTruthy()
})

test('picking a backup folder runs a backup and shows its time', async () => {
  const { api } = installApi()
  const view = renderSettings()
  expect(screen.getByText('Тека не вибрана: бекап вимкнено')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Вибрати теку…' }))
  expect(await screen.findByText('/Users/demo/Backups')).toBeTruthy()
  expect(view.data().settings.backupDir).toBe('/Users/demo/Backups')
  expect(api.backupNow).toHaveBeenCalledWith('/Users/demo/Backups')
  expect(await screen.findByText(/^Останній бекап: /)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Змінити теку…' })).toBeTruthy()
})

test('cancelling the folder picker keeps the backup off', async () => {
  const { api } = installApi()
  api.pickBackupDir.mockResolvedValueOnce(null)
  const view = renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Вибрати теку…' }))
  await waitFor(() => expect(api.pickBackupDir).toHaveBeenCalled())
  expect(api.backupNow).not.toHaveBeenCalled()
  expect(view.data().settings.backupDir).toBeUndefined()
})

function withBackupDir(): VaultData {
  const data = demoData()
  data.settings.backupDir = '/Volumes/USB/zarubka'
  return data
}

test('a configured folder with no backups says so and can be disabled', async () => {
  installApi()
  const view = renderSettings(withBackupDir())
  expect(screen.getByText('/Volumes/USB/zarubka')).toBeTruthy()
  expect(await screen.findByText('Бекапів у цій теці ще немає.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Вимкнути' }))
  expect(view.data().settings.backupDir).toBeUndefined()
  expect(screen.getByText('Тека не вибрана: бекап вимкнено')).toBeTruthy()
})

test('the last backup error is shown', async () => {
  const { api } = installApi()
  api.backupStatus.mockResolvedValueOnce({ error: 'немає місця' })
  renderSettings(withBackupDir())
  expect(await screen.findByText('Останній бекап не вдався: немає місця')).toBeTruthy()
})

test('changing the folder replaces the backup status', async () => {
  const { api } = installApi()
  api.backupStatus.mockResolvedValueOnce({ error: 'немає місця' })
  api.pickBackupDir.mockResolvedValueOnce('/Volumes/Other')
  renderSettings(withBackupDir())
  await screen.findByText('Останній бекап не вдався: немає місця')
  fireEvent.click(screen.getByRole('button', { name: 'Змінити теку…' }))
  expect(await screen.findByText(/^Останній бекап: /)).toBeTruthy()
  expect(screen.getByText('/Volumes/Other')).toBeTruthy()
})

test('the global shortcut can be toggled and a taken combination is reported', async () => {
  const { api } = installApi()
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  api.getGlobalShortcut.mockResolvedValueOnce({ enabled: true, registered: false })
  renderSettings()
  const box = checkbox(
    'Cmd+Shift+Space показує або ховає Zarubka, Cmd+Option+Shift+Space відкриває швидкий запис'
  )
  expect(await screen.findByText('Комбінація зайнята іншою програмою.')).toBeTruthy()
  expect(box.checked).toBe(true)
  fireEvent.click(box)
  await waitFor(() => expect(box.checked).toBe(false))
  expect(api.setGlobalShortcut).toHaveBeenCalledWith(false)
  expect(screen.queryByText('Комбінація зайнята іншою програмою.')).toBeNull()
})

test('daily reminders are on until switched off', async () => {
  const { api } = installApi()
  renderSettings()
  const box = checkbox(
    'Щодня о 9:00 нагадувати про задачі на сьогодні, прострочені й доступи, що спливають'
  )
  await waitFor(() => expect(box.checked).toBe(true))
  fireEvent.click(box)
  await waitFor(() => expect(box.checked).toBe(false))
  expect(api.setReminders).toHaveBeenCalledWith(false)
  expect(screen.getByText(/поза сховищем зберігаються лише дати/)).toBeTruthy()
})

test('starting with the system is a switch that shows what the system reports', async () => {
  const { api } = installApi()
  api.setAutostart.mockResolvedValueOnce(false)
  renderSettings()
  const box = checkbox('Запускати разом із системою: значок у треї, без вікна')
  await waitFor(() => expect(api.getAutostart).toHaveBeenCalled())
  expect(box.checked).toBe(false)
  fireEvent.click(box)
  await waitFor(() => expect(api.setAutostart).toHaveBeenCalledWith(true))
  // the system refused: the switch stays off
  expect(box.checked).toBe(false)
  fireEvent.click(box)
  await waitFor(() => expect(box.checked).toBe(true))
})

test('auto-lock minutes are clamped to 1..240', () => {
  installApi()
  const view = renderSettings()
  const minutes = screen.getByRole('spinbutton') as HTMLInputElement
  expect(minutes.value).toBe('10')
  fireEvent.change(minutes, { target: { value: '30' } })
  expect(view.data().settings.autoLockMinutes).toBe(30)
  fireEvent.change(minutes, { target: { value: '999' } })
  expect(view.data().settings.autoLockMinutes).toBe(240)
  fireEvent.change(minutes, { target: { value: '0' } })
  expect(view.data().settings.autoLockMinutes).toBe(1)
})

test('tag icons and colours change for existing and new tags', () => {
  installApi()
  const data = demoData()
  data.projects[2].content = 'план #робота\nкрок'
  const view = renderSettings(data)

  const icon = screen.getByLabelText('Іконка тегу доступи') as HTMLInputElement
  expect(icon.maxLength).toBe(MAX_NAME_CHARS)
  fireEvent.change(icon, { target: { value: '🗝' } })
  expect(view.data().tags.find((t) => t.name === 'доступи')).toEqual({
    name: 'доступи',
    icon: '🗝',
    color: '#d97706'
  })
  fireEvent.change(screen.getByLabelText('Іконка тегу доступи'), { target: { value: '' } })
  expect(view.data().tags.find((t) => t.name === 'доступи')?.icon).toBe('#')

  const color = screen.getByLabelText('Колір тегу робота') as HTMLInputElement
  expect(color.value).toBe('#7a8794')
  expect(view.data().tags.some((t) => t.name === 'робота')).toBe(false)
  fireEvent.change(color, { target: { value: '#00ff00' } })
  expect(view.data().tags.find((t) => t.name === 'робота')).toEqual({
    name: 'робота',
    icon: '#',
    color: '#00ff00'
  })
  expect(view.data().tags).toHaveLength(3)
})

test('the backup button hands off to onBackup', () => {
  installApi()
  const view = renderSettings()
  fireEvent.click(screen.getByRole('button', { name: 'Бекап усіх проєктів…' }))
  expect(view.onBackup).toHaveBeenCalledTimes(1)
})
