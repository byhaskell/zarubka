// End-to-end smoke test: drives the built app (npm run build first) through the Chrome DevTools Protocol.
// The window is never shown or focused, so a run does not get in the way on a developer's machine.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const repo = resolve(import.meta.dirname, '../..')
const PASSWORD = 'smoke test passphrase 2026'
const SECRET = 'hunter2-smoke'
const PORT = 9350 + Math.floor(Math.random() * 500)

const work = mkdtempSync(join(tmpdir(), 'zarubka-e2e-'))
const userData = join(work, 'data')
mkdirSync(userData)
writeFileSync(join(userData, 'prefs.json'), JSON.stringify({ language: 'en', reminders: false }))

// the app is started through a wrapper that keeps its window invisible; app paths still resolve to the repo
const app = join(work, 'app')
mkdirSync(app)
for (const dir of ['resources', 'native']) symlinkSync(join(repo, dir), join(app, dir))
writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'zarubka', main: 'hidden.cjs' }))
writeFileSync(
  join(app, 'hidden.cjs'),
  `const { existsSync, rmSync } = require('node:fs')
const { app, BrowserWindow, globalShortcut } = require('electron')
BrowserWindow.prototype.show = BrowserWindow.prototype.showInactive
// shortcuts are kept here instead of taken from the system; a file stands in for the key press
const shortcuts = new Map()
globalShortcut.register = (keys, fn) => shortcuts.set(keys, fn) && true
globalShortcut.unregister = (keys) => shortcuts.delete(keys)
globalShortcut.isRegistered = (keys) => shortcuts.has(keys)
setInterval(() => {
  if (!existsSync(${JSON.stringify(join(work, 'press-capture'))})) return
  rmSync(${JSON.stringify(join(work, 'press-capture'))})
  shortcuts.get('CommandOrControl+Alt+Shift+Space')?.()
}, 200)
BrowserWindow.prototype.focus = () => {}
app.on('browser-window-created', (_e, win) => win.setOpacity(0))
if (process.platform === 'darwin') app.whenReady().then(() => app.setActivationPolicy('accessory'))
require(${JSON.stringify(join(repo, 'out/main/index.js'))})
`
)

const electron = join(
  repo,
  'node_modules/.bin',
  process.platform === 'win32' ? 'electron.cmd' : 'electron'
)
const child = spawn(
  electron,
  [app, `--user-data-dir=${userData}`, `--remote-debugging-port=${PORT}`],
  {
    stdio: 'ignore'
  }
)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const isCapture = (url) => url.endsWith('/capture.html')

async function connect(match) {
  for (let i = 0; i < 120; i++) {
    await sleep(500)
    try {
      const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()
      const page = targets.find((t) => t.type === 'page' && match(t.url))
      if (!page) continue
      const socket = new WebSocket(page.webSocketDebuggerUrl)
      await new Promise((r) => socket.addEventListener('open', r))
      socket.addEventListener('message', (e) => {
        const m = JSON.parse(e.data)
        pending.get(m.id)?.(m)
        pending.delete(m.id)
      })
      return socket
    } catch {}
  }
  throw new Error('the app did not open a window')
}

let seq = 0
const pending = new Map()
let ws

const send = (method, params = {}) =>
  new Promise((done) => {
    const id = ++seq
    pending.set(id, done)
    ws.send(JSON.stringify({ id, method, params }))
  })

async function js(expression) {
  const { result } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  })
  if (result.exceptionDetails) throw new Error(`${expression}\n${result.exceptionDetails.text}`)
  return result.result.value
}

async function until(expression, what) {
  for (let i = 0; i < 240; i++) {
    if (await js(expression)) return
    await sleep(250)
  }
  throw new Error(`timed out waiting for ${what}`)
}

const click = (text) =>
  js(`(() => {
    const b = [...document.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)}
    )
    if (!b) throw new Error('no button ' + ${JSON.stringify(text)})
    b.click()
  })()`)

const fill = (placeholder, value) =>
  js(`(() => {
    const input = document.querySelector('input[placeholder=${JSON.stringify(placeholder)}]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)})
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)

const pageText = () => js('document.body.innerText')
// the first checks can run before the page has a body
const has = (text) => `document.body?.innerText.includes(${JSON.stringify(text)})`

async function key(name, code, keyCode, modifiers = 0) {
  for (const type of ['rawKeyDown', 'keyUp'])
    await send('Input.dispatchKeyEvent', {
      type,
      key: name,
      code,
      windowsVirtualKeyCode: keyCode,
      modifiers
    })
}
// CDP modifier bits: Alt 1, Ctrl 2, Meta 4; Mod is Cmd on macOS and Ctrl elsewhere
const MOD = process.platform === 'darwin' ? 4 : 2
const MOD_ALT = MOD | 1

function step(name) {
  console.log(`- ${name}`)
}

try {
  ws = await connect((url) => !isCapture(url))

  step('a new vault is created with a master password')
  await until(has('Create a master password'), 'the setup screen')
  await fill('Master password', PASSWORD)
  await fill('Repeat password', PASSWORD)
  await click('Create vault')

  step('the recovery key is shown and confirmed')
  await until(
    `document.querySelector('.recovery-key')?.textContent.length > 20`,
    'the recovery key'
  )
  await js(`document.querySelector('input[type=checkbox]').click()`)
  await click('Next')
  await until(`${has('No, password only')} || ${has('Bring in existing notes?')}`, 'the next offer')
  if (await js(has('No, password only'))) await click('No, password only')
  await until(has('Bring in existing notes?'), 'the import offer')
  await click('Skip')

  step('a project is created and a #secrets block typed into it')
  await until(`!!document.querySelector('nav.sidebar')`, 'the workspace')
  await click('+')
  await until(
    `document.activeElement?.getAttribute('aria-label') === 'Project name'`,
    'the name field'
  )
  await send('Input.insertText', { text: 'Smoke' })
  await key('Enter', 'Enter', 13)
  await until(`document.querySelector('h1')?.textContent === 'Smoke'`, 'the new project')
  await js(`document.querySelector('.cm-content').focus()`)
  await send('Input.insertText', { text: 'server #secrets' })
  await key('Enter', 'Enter', 13)
  await send('Input.insertText', { text: `password: ${SECRET}` })
  await until(`!!document.querySelector('.save-status.saved')`, 'the save')

  step('Cmd+Option+P puts a generated password into the line')
  // an empty line first: outside the #secrets block the value is not masked
  await key('Enter', 'Enter', 13)
  await key('Enter', 'Enter', 13)
  await send('Input.insertText', { text: 'db: ' })
  // with Option held macOS reports the key as π; the editor must still see P
  await key(process.platform === 'darwin' ? 'π' : 'p', 'KeyP', 80, MOD_ALT)
  await until(
    `[...document.querySelectorAll('.cm-line')].some((l) => /^db: [A-Za-z0-9!#%+\\-=?@^_]{20}$/.test(l.textContent))`,
    'the generated password'
  )

  step('a selection in the focused editor has the app colour, so its text stays readable')
  // the hidden window never gets the system focus; the editor draws a focused selection only with it
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await js(`document.querySelector('.cm-content').focus()`)
  await key('a', 'KeyA', 65, MOD)
  await until(`!!document.querySelector('.cm-focused .cm-selectionBackground')`, 'the selection')
  const [selection, wanted] = await js(`(() => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = 'var(--selection)'
    document.body.append(probe)
    const colours = [
      getComputedStyle(document.querySelector('.cm-selectionBackground')).backgroundColor,
      getComputedStyle(probe).backgroundColor
    ]
    probe.remove()
    return colours
  })()`)
  if (selection !== wanted) throw new Error(`the selection is ${selection}, not ${wanted}`)
  await key('ArrowRight', 'ArrowRight', 39)

  step('locking hides everything; a wrong password is refused')
  await click('Lock')
  await until(
    `!document.querySelector('nav') && !!document.querySelector('input[placeholder="Master password"]')`,
    'the lock screen'
  )
  if ((await pageText()).includes(SECRET)) throw new Error('the lock screen shows a secret')
  await fill('Master password', 'not the password')
  await click('Open')
  await until(has('Wrong password'), 'the wrong password message')

  step('the right password opens the saved project with the secret masked')
  await fill('Master password', PASSWORD)
  await click('Open')
  await until(
    `document.querySelector('h1')?.textContent === 'Smoke'`,
    'the project after unlocking'
  )
  await until(has('server #secrets'), 'the project text')
  if ((await js(`document.querySelector('.cm-content').innerText`)).includes(SECRET))
    throw new Error('the secret is shown although the cursor is not on its line')

  step('the quick capture shortcut opens its window; Enter adds the line to the project')
  writeFileSync(join(work, 'press-capture'), '')
  const main = ws
  ws = await connect(isCapture)
  await until(
    `document.activeElement?.getAttribute('aria-label') === 'What to write' && ${has('Smoke')}`,
    'the capture window'
  )
  if ((await pageText()).includes('server #secrets'))
    throw new Error('the capture window shows note text')
  // the hidden window never gets the system focus, and typing needs a focused page
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await send('Input.insertText', { text: '- [ ] captured in a hurry' })
  await key('Enter', 'Enter', 13)
  ws.close()
  ws = main
  await until(has('captured in a hurry'), 'the captured line in the project')
  await until(`!!document.querySelector('.save-status.saved')`, 'the save')

  step('the vault file holds no plain text')
  const vault = readFileSync(join(userData, 'vault.zrb'))
  for (const plain of [SECRET, 'server #secrets', 'Smoke', 'captured in a hurry'])
    if (vault.includes(plain)) throw new Error(`the vault file contains "${plain}" in plain text`)

  step('the language switch turns the interface Ukrainian')
  await click('УКР')
  await until(has('Проєкти'), 'the Ukrainian sidebar')

  console.log('smoke test passed')
} catch (err) {
  console.error(`smoke test failed: ${err.message}`)
  process.exitCode = 1
} finally {
  ws?.close()
  child.kill()
  await sleep(500)
  rmSync(work, { recursive: true, force: true })
}
