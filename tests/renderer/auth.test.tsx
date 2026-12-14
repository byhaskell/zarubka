// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../src/renderer/src/App'
import { demoData, installApi } from './api'
import { expectFollowsLanguage } from './language'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const KEY = 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF-GGGG-HHHH'

function type(placeholder: string, value: string): void {
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } })
}

async function enterPassword(): Promise<void> {
  fireEvent.change(await screen.findByPlaceholderText('Майстер-пароль'), {
    target: { value: 'right' }
  })
  fireEvent.click(screen.getByRole('button', { name: 'Відкрити' }))
}

async function unlockWithPassword(): Promise<void> {
  await enterPassword()
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
}

async function createVault(): Promise<void> {
  await screen.findByRole('heading', { name: 'Створіть майстер-пароль' })
  type('Майстер-пароль', 'correct horse')
  type('Повторіть пароль', 'correct horse')
  fireEvent.click(screen.getByRole('button', { name: 'Створити сховище' }))
  await screen.findByText(KEY)
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Далі' }))
}

test('shows the frame while the status is loading', () => {
  const { api } = installApi()
  api.status.mockReturnValueOnce(new Promise<never>(() => {}))
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Zarubka' })).toBeTruthy()
  expect(screen.queryByPlaceholderText('Майстер-пароль')).toBeNull()
})

test('an unreadable vault shows the error without touching the file', async () => {
  const { api } = installApi()
  api.status.mockRejectedValueOnce(new Error('bad header'))
  render(<App />)
  expect(await screen.findByText('Файл сховища пошкоджено або не читається.')).toBeTruthy()
  expect(screen.getByText('bad header')).toBeTruthy()
})

test('setup validates the new password before creating the vault', async () => {
  const { api } = installApi({ vault: 'new' })
  render(<App />)
  await screen.findByRole('heading', { name: 'Створіть майстер-пароль' })
  const create = screen.getByRole('button', { name: 'Створити сховище' }) as HTMLButtonElement
  type('Майстер-пароль', 'short')
  type('Повторіть пароль', 'short')
  expect(screen.getByText('Пароль має містити щонайменше 8 символів')).toBeTruthy()
  type('Майстер-пароль', 'correct horse')
  expect(screen.getByText('Паролі не збігаються')).toBeTruthy()
  expect(create.disabled).toBe(true)
  type('Повторіть пароль', 'correct horse')
  expect(create.disabled).toBe(false)
  expect(screen.queryByText(/Слабкий пароль/)).toBeNull()
  api.setup.mockRejectedValueOnce(
    new Error("Error invoking remote method 'setup': Error: disk full")
  )
  fireEvent.click(create)
  expect(await screen.findByText('Не вдалося: disk full')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: disk full', 'Failed: disk full')
  expect(create.disabled).toBe(false)
  expect(api.setup).toHaveBeenCalledWith('correct horse')
})

test('setup shows the recovery key, offers biometrics and imports notes', async () => {
  const { api } = installApi({ vault: 'new', biometricSupported: true, platform: 'win32' })
  render(<App />)
  await screen.findByRole('heading', { name: 'Створіть майстер-пароль' })
  type('Майстер-пароль', 'correct horse')
  type('Повторіть пароль', 'correct horse')
  fireEvent.click(screen.getByRole('button', { name: 'Створити сховище' }))
  await screen.findByText(KEY)

  fireEvent.click(screen.getByRole('button', { name: 'Зберегти у файл…' }))
  expect(api.saveRecoveryKeyFile).toHaveBeenCalledWith(KEY)
  fireEvent.click(screen.getByRole('button', { name: 'Скопіювати' }))
  expect(
    await screen.findByText('Скопійовано. Через хвилину ключ зникне з буфера обміну.')
  ).toBeTruthy()
  expect(api.copyRecoveryKey).toHaveBeenCalledWith(KEY)
  const next = screen.getByRole('button', { name: 'Далі' }) as HTMLButtonElement
  expect(next.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(next)

  await screen.findByRole('heading', { name: 'Входити через Windows Hello?' })
  api.setBiometric.mockRejectedValueOnce(new Error('no hello'))
  fireEvent.click(screen.getByRole('button', { name: 'Увімкнути' }))
  expect(await screen.findByText('Не вдалося: no hello')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: no hello', 'Failed: no hello')
  fireEvent.click(screen.getByRole('button', { name: 'Увімкнути' }))
  await screen.findByRole('heading', { name: 'Перенести наявні нотатки?' })
  expect(api.setBiometric).toHaveBeenLastCalledWith(true)

  fireEvent.click(screen.getByRole('button', { name: 'Вибрати файли…' }))
  expect(
    await screen.findByText('Імпортовано файлів: 1. Перемістити оригінали в кошик?')
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Перемістити в кошик' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
  expect(api.trashImportedFiles).toHaveBeenCalled()
  const saved = api.save.mock.calls[0][0]
  expect(saved.projects.some((p) => p.name === 'notes')).toBe(true)
})

test('declining biometrics and skipping the import opens the workspace', async () => {
  const { api } = installApi({ vault: 'new', biometricSupported: true })
  render(<App />)
  await createVault()
  await screen.findByRole('heading', { name: 'Входити через Touch ID?' })
  fireEvent.click(screen.getByRole('button', { name: 'Ні, лише пароль' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Пропустити' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
  expect(api.setBiometric).not.toHaveBeenCalled()
})

test('without biometric support setup goes straight to the import offer', async () => {
  const { api } = installApi({ vault: 'new' })
  render(<App />)
  await createVault()
  await screen.findByRole('heading', { name: 'Перенести наявні нотатки?' })

  api.importTextFiles.mockRejectedValueOnce(new Error('EACCES'))
  fireEvent.click(screen.getByRole('button', { name: 'Вибрати файли…' }))
  expect(await screen.findByText('Не вдалося: EACCES')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: EACCES', 'Failed: EACCES')

  api.importTextFiles.mockResolvedValueOnce({ projects: [], count: 0 })
  fireEvent.click(screen.getByRole('button', { name: 'Вибрати файли…' }))
  await waitFor(() => expect(screen.queryByText('Не вдалося: EACCES')).toBeNull())
  expect(screen.getByRole('heading', { name: 'Перенести наявні нотатки?' })).toBeTruthy()
})

test('trashing the originals can fail and the files can be kept', async () => {
  const { api } = installApi({ vault: 'new' })
  render(<App />)
  await createVault()
  fireEvent.click(await screen.findByRole('button', { name: 'Вибрати файли…' }))
  const keep = await screen.findByRole('button', { name: 'Залишити файли' })
  expect(document.activeElement).toBe(keep)
  api.trashImportedFiles.mockRejectedValueOnce(new Error('busy'))
  fireEvent.click(screen.getByRole('button', { name: 'Перемістити в кошик' }))
  expect(await screen.findByText('Не вдалося: busy')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: busy', 'Failed: busy')
  fireEvent.click(keep)
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
})

test('recovery: back to the lock screen, wrong key, failure, then a new key', async () => {
  const { api } = installApi()
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Забув пароль' }))
  await screen.findByRole('heading', { name: 'Відновлення доступу' })
  fireEvent.click(screen.getByRole('button', { name: 'Назад до входу' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Забув пароль' }))

  const submit = screen.getByRole('button', { name: 'Задати новий пароль' }) as HTMLButtonElement
  type('Ключ відновлення', 'WRONG-KEY')
  type('Новий майстер-пароль', 'new password')
  type('Повторіть пароль', 'new password')
  expect(submit.disabled).toBe(false)

  api.recover.mockResolvedValueOnce(null)
  fireEvent.click(submit)
  expect(await screen.findByText('Ключ відновлення не підходить')).toBeTruthy()
  type('Ключ відновлення', 'RIGHT-KEY')
  expect(screen.queryByText('Ключ відновлення не підходить')).toBeNull()

  api.recover.mockRejectedValueOnce(new Error('io'))
  fireEvent.click(submit)
  expect(await screen.findByText('Не вдалося: io')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: io', 'Failed: io')

  fireEvent.click(submit)
  await screen.findByText('ZZZZ-YYYY-XXXX-WWWW-VVVV-UUUU-TTTT-SSSS')
  expect(api.recover).toHaveBeenLastCalledWith('RIGHT-KEY', 'new password')
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button', { name: 'Далі' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
})

test('an unlock error from main is shown on the lock screen', async () => {
  const { api } = installApi()
  api.unlockWithPassword.mockRejectedValueOnce(new Error('locked by another process'))
  render(<App />)
  await screen.findByPlaceholderText('Майстер-пароль')
  type('Майстер-пароль', 'right')
  fireEvent.click(screen.getByRole('button', { name: 'Відкрити' }))
  expect(await screen.findByText('Не вдалося: locked by another process')).toBeTruthy()
  await expectFollowsLanguage(
    'Не вдалося: locked by another process',
    'Failed: locked by another process'
  )
})

test('Touch ID is prompted on its own and opens the vault', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api, data } = installApi({ biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce(data)
  render(<App />)
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
  expect(api.unlockWithBiometric).toHaveBeenCalledTimes(1)
})

test('a cancelled prompt can be retried with the Touch ID button', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api, data } = installApi({ biometricEnabled: true })
  render(<App />)
  await waitFor(() => expect(api.unlockWithBiometric).toHaveBeenCalledTimes(1))
  api.unlockWithBiometric.mockRejectedValueOnce(new Error('sensor'))
  fireEvent.click(screen.getByRole('button', { name: 'Touch ID' }))
  expect(await screen.findByText('Не вдалося: sensor')).toBeTruthy()
  await expectFollowsLanguage('Не вдалося: sensor', 'Failed: sensor')
  api.unlockWithBiometric.mockResolvedValueOnce(data)
  fireEvent.click(screen.getByRole('button', { name: 'Touch ID' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
})

test('a hidden window prompts for Touch ID once it gets focus', async () => {
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
  const { api } = installApi({ biometricEnabled: true })
  render(<App />)
  await screen.findByRole('button', { name: 'Touch ID' })
  expect(api.unlockWithBiometric).not.toHaveBeenCalled()
  // a slow runner may attach the listener after the event: then the focus itself is seen
  hasFocus.mockReturnValue(true)
  act(() => {
    window.dispatchEvent(new Event('focus'))
  })
  await waitFor(() => expect(api.unlockWithBiometric).toHaveBeenCalledTimes(1))
})

test('stale Touch ID falls back to the password and can be re-enabled', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api } = installApi({ biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce('stale')
  render(<App />)
  expect(
    await screen.findByText(
      'Touch ID більше не відкриває сховище. Увійдіть паролем, і його можна буде увімкнути знову.'
    )
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Touch ID' })).toBeNull()
  await enterPassword()
  const dialog = within(await screen.findByRole('dialog', { name: 'Увімкнути Touch ID знову?' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Увімкнути' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
  expect(api.setBiometric).toHaveBeenCalledWith(true)
})

test('declining to re-enable stale Touch ID still opens the vault', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api } = installApi({ biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce('stale')
  render(<App />)
  await screen.findByText(/Touch ID більше не відкриває сховище/)
  await enterPassword()
  const dialog = within(await screen.findByRole('dialog', { name: 'Увімкнути Touch ID знову?' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Скасувати' }))
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })
  expect(api.setBiometric).not.toHaveBeenCalled()
})

test('a system lock waits for the Mac to unlock before prompting Touch ID', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api, listeners, data } = installApi({ biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce(data)
  render(<App />)
  await screen.findByRole('heading', { name: 'Мобільний застосунок' })

  await act(async () => listeners.lock?.('system'))
  await screen.findByPlaceholderText('Майстер-пароль')
  expect(api.lock).toHaveBeenCalled()
  expect(api.unlockWithBiometric).toHaveBeenCalledTimes(1)

  await act(async () => listeners.systemUnlock?.())
  await waitFor(() => expect(api.unlockWithBiometric).toHaveBeenCalledTimes(2))
})

test('a weak new password gets a hint but can still be used', async () => {
  installApi({ vault: 'new' })
  render(<App />)
  await screen.findByRole('heading', { name: 'Створіть майстер-пароль' })
  type('Майстер-пароль', 'qwerty123')
  type('Повторіть пароль', 'qwerty123')
  expect(screen.getByText(/Слабкий пароль/)).toBeTruthy()
  expect(
    (screen.getByRole('button', { name: 'Створити сховище' }) as HTMLButtonElement).disabled
  ).toBe(false)
})

test('a user lock from main shows the lock screen', async () => {
  const { api, listeners } = installApi()
  render(<App />)
  await unlockWithPassword()
  await act(async () => listeners.lock?.('user'))
  await screen.findByPlaceholderText('Майстер-пароль')
  expect(api.lock).toHaveBeenCalled()
  expect(screen.queryByRole('heading', { name: 'Мобільний застосунок' })).toBeNull()
})

test('the app locks itself after the idle timeout', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const { api } = installApi()
  render(<App />)
  await unlockWithPassword()
  // the idle timer is armed in a passive effect, which may not have run yet
  await act(async () => {})
  act(() => vi.advanceTimersByTime(10 * 60_000))
  await screen.findByPlaceholderText('Майстер-пароль')
  expect(api.lock).toHaveBeenCalled()
})

test('a reminder click opens the tasks, also when it comes while locked', async () => {
  const { listeners } = installApi()
  render(<App />)
  act(() => listeners.openTasks?.())
  await enterPassword()
  expect(await screen.findByRole('heading', { name: 'Задачі' })).toBeTruthy()

  act(() => listeners.openProject?.('site'))
  expect(await screen.findByRole('heading', { name: 'Сайт' })).toBeTruthy()
  act(() => listeners.openTasks?.())
  expect(await screen.findByRole('heading', { name: 'Задачі' })).toBeTruthy()
})

test('main can ask to open a project', async () => {
  const { listeners } = installApi()
  render(<App />)
  await unlockWithPassword()
  act(() => listeners.openProject?.('site'))
  expect(await screen.findByRole('heading', { name: 'Сайт' })).toBeTruthy()
})

test('a line from quick capture is added to its project and saved; while locked it is dropped', async () => {
  const { api, listeners } = installApi()
  const { unmount } = render(<App />)
  await screen.findByPlaceholderText('Майстер-пароль')
  act(() => listeners.capture?.('site', 'загубиться'))
  await unlockWithPassword()
  act(() => listeners.capture?.('site', '- [ ] купити домен'))
  // opening the vault saves too (the recent projects), so wait for the save that has the line
  await waitFor(
    () =>
      expect(api.save.mock.lastCall?.[0].projects.find((p) => p.id === 'site')?.content).toBe(
        'оновити портфоліо\n- [ ] купити домен'
      ),
    { timeout: 3000 }
  )
  unmount()
  expect(listeners.capture).toBeUndefined()
})

test('after a lock the vault opens where it was left: a project or a list', async () => {
  installApi()
  render(<App />)
  await unlockWithPassword()
  fireEvent.click(screen.getByRole('button', { name: 'Сайт' }))
  fireEvent.click(screen.getByRole('button', { name: 'Заблокувати' }))
  await enterPassword()
  expect(await screen.findByRole('heading', { level: 1, name: 'Сайт' })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: /Задачі/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Заблокувати' }))
  await enterPassword()
  expect(await screen.findByRole('heading', { level: 1, name: 'Задачі' })).toBeTruthy()
})

const LONG_AGO = '2020-01-01T00:00:00.000Z'

function dataWithExpiredTrash() {
  const data = demoData()
  data.trash = [
    {
      project: { id: 'gone', name: 'Давнє', content: '', createdAt: LONG_AGO, updatedAt: LONG_AGO },
      deletedAt: LONG_AGO
    }
  ]
  return data
}

test('expired trash is purged on unlock and saved when locking', async () => {
  const { api } = installApi({}, dataWithExpiredTrash())
  render(<App />)
  await unlockWithPassword()
  fireEvent.click(screen.getByRole('button', { name: 'Заблокувати' }))
  await screen.findByPlaceholderText('Майстер-пароль')
  expect(api.save.mock.lastCall?.[0].trash).toEqual([])
})

test('a failed save does not stop the lock', async () => {
  const { api } = installApi({}, dataWithExpiredTrash())
  api.save.mockRejectedValueOnce(new Error('disk full'))
  render(<App />)
  await unlockWithPassword()
  fireEvent.click(screen.getByRole('button', { name: 'Заблокувати' }))
  await screen.findByPlaceholderText('Майстер-пароль')
  expect(api.save).toHaveBeenCalled()
  expect(api.lock).toHaveBeenCalled()
})

test('a failure to re-enable stale Touch ID is shown on the lock screen', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const { api } = installApi({ biometricEnabled: true })
  api.unlockWithBiometric.mockResolvedValueOnce('stale')
  api.setBiometric.mockRejectedValueOnce(new Error('no sensor'))
  render(<App />)
  await screen.findByText(/Touch ID більше не відкриває сховище/)
  await enterPassword()
  const dialog = within(await screen.findByRole('dialog', { name: 'Увімкнути Touch ID знову?' }))
  fireEvent.click(dialog.getByRole('button', { name: 'Увімкнути' }))
  expect(await screen.findByText('Не вдалося: no sensor')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})
