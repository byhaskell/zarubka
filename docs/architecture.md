# Zarubka architecture

Zarubka is an Electron app made of three parts that run in different processes with different privileges. The boundaries between them are the main trust boundaries; how they are protected is described in [assurance-case.md](assurance-case.md).

```
┌──────────────── renderer (Chromium, sandbox) ──────────────────┐
│ React interface, CodeMirror. Sees decrypted notes, but has     │
│ no access to files, keys or Node.js.                           │
└───────────────▲────────────────────────────────────────────────┘
                │ window.zarubka: only the listed calls (preload)
┌───────────────┴──────────────── main (Node.js) ────────────────┐
│ Checks every call, holds the vault key, encrypts, writes       │
│ files, shows system dialogs, tray, auto-lock.                  │
└──────┬───────────────────────┬──────────────────────┬──────────┘
       │ files                 │ stdin/stdout         │ system events
  vault.zrb, backups,    zarubka-touchid (Swift,  screen lock, sleep,
  import / export        Secure Enclave)          inactivity
```

## Main (`src/main`)

| Module | Responsible for |
|---|---|
| `index.ts` | lifecycle: a single window with `sandbox` and `contextIsolation`, blocking navigation and new windows, screen capture protection, auto-lock on inactivity, screen lock and sleep, a clean exit with saving |
| `ipc.ts` | every call from the interface: checks that the call came from the main frame of the app's own page and validates the arguments before running |
| `validate.ts` | allowlist checks of data shape: vault, import, export, length limits |
| `session.ts` | vault state: creation, unlocking with a password, recovery key or Touch ID, sequential writes, password change, locking with key wiping |
| `vault/crypto.ts` | AES-256-GCM, scrypt, HKDF, the recovery key (base32) |
| `vault/container.ts` | the v1 container: the wrapped data key, data encryption |
| `vault/file.ts` | reading with structure and size checks, atomic writes (`wx`, `fsync`, `rename`) |
| `backup.ts` | a daily copy of `vault.zrb` to the chosen folder, the last 14 kept |
| `files.ts` | system dialogs, md/txt and `.zrbx` import, export, the recovery key to a file and to the clipboard with auto-clear |
| `textImport.ts` | encoding detection (UTF-8 / Windows-1251) |
| `biometric.ts` | running the Touch ID or Windows Hello helper and storing the vault key wrapped with it (`biometric.key`) |
| `autoLock.ts` | the lock request to the interface and a forced lock if it doesn't respond within 15 s |
| `tray.ts`, `shortcut.ts` | the tray icon with projects, the global shortcut (settings in `prefs.json`, outside the vault) |
| `menu.ts` | the app menu of a packaged build in the interface language, without the default Reload |
| `prefs.ts`, `i18n.ts` | reading and merging `prefs.json`; the interface language: the saved choice, else the first of the system languages that is Ukrainian or English, else English |

## Preload (`src/preload`)

Exposes the `window.zarubka` object (`ZarubkaApi` in `src/shared/types.ts`) to the interface: each method is one named IPC call. The interface gets no other Electron or Node.js capabilities.

## Renderer (`src/renderer/src`)

- `App.tsx`: the screens before unlocking: vault creation, recovery key, Touch ID, sign-in, recovery.
- `Workspace.tsx`: the workspace: sidebar, project editor, task, tag and search lists, trash, settings, import and export dialogs.
- `components/Editor.tsx` and `editor/`: CodeMirror with tag and task markers next to lines, masking of values in `#secrets` and `#доступи` blocks, and jumping to a line; on a language switch it relabels its widgets in place, keeping the text and undo history.
- `useAutosave.ts`: saving a second after the last change; `useIdleLock.ts`: the inactivity timer.
- `i18n.ts`: the interface's i18next instance. Before the first render it asks main for the language (`getLanguage`); the УКР · ENG switch calls `setLanguage`, which saves the choice and rebuilds the tray and app menus, then switches the window.

## Shared code (`src/shared`)

Pure functions without system access, used by both sides: parsing tags, tasks and blocks (`tags.ts`), projects, subprojects and trash (`projects.ts`), finding values to mask (`secrets.ts`), types and the API (`types.ts`), the language choice and i18next options (`i18n.ts`) and the Ukrainian and English texts (`locales/`), which both processes bundle.

## Data flows

- **Unlock:** the password goes to main → scrypt → the data key is unwrapped and stays only in main → decrypted and validated data returns to the interface.
- **Save:** the interface sends the full data snapshot → main validates its shape → encrypts with a fresh IV → writes the file atomically → adds the daily backup if needed.
- **Lock:** the interface saves pending changes and asks main to lock → main overwrites the key with zeros → the interface forgets the data. If the interface doesn't respond, main locks on its own.

## Data on disk

The app data folder (`~/Library/Application Support/Zarubka`, `%APPDATA%\Zarubka`, `~/.config/Zarubka`) with `700` permissions:

- `vault.zrb`: the vault, format described in [vault-format.md](vault-format.md);
- `biometric.key`: the vault key wrapped with a Secure Enclave key (macOS) or with a key derived from a Windows Hello signature (Windows); only while Touch ID or Windows Hello is on;
- `prefs.json`: settings needed before unlocking (the global shortcut and the interface language).

## Build

`electron-vite` builds the three parts into `out/`, `electron-builder` packs them into `app.asar` and the installers and enables Electron Fuses, `native/build.sh` builds the Touch ID helper and `native/build-hello.ps1` the Windows Hello one. The build is reproducible: see [build.md](build.md).
