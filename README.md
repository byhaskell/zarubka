<p align="center">
  <img src="site/icon.png" width="96" height="96" alt="" />
</p>

<h1 align="center">Zarubka</h1>

<p align="center">
  Encrypted notes, one per project. Write as in a plain txt file and tag the lines you can't afford to lose.
</p>

<p align="center">
  <a href="https://github.com/byhaskell/zarubka/releases/latest"><img src="https://img.shields.io/github/v/release/byhaskell/zarubka?label=version&color=2d4bd1" alt="Latest version" /></a>
  <a href="https://github.com/byhaskell/zarubka/releases"><img src="https://img.shields.io/github/downloads/byhaskell/zarubka/total?label=downloads&color=2d4bd1" alt="Downloads" /></a>
  <a href="https://github.com/byhaskell/zarubka/stargazers"><img src="https://img.shields.io/github/stars/byhaskell/zarubka?style=flat&color=f2bc62" alt="GitHub stars" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/release.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/release.yml/badge.svg" alt="Release" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/ci.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/security.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/security.yml/badge.svg" alt="Security" /></a>
  <a href="https://github.com/byhaskell/zarubka/actions/workflows/codeql.yml"><img src="https://github.com/byhaskell/zarubka/actions/workflows/codeql.yml/badge.svg" alt="CodeQL" /></a>
  <a href="https://scorecard.dev/viewer/?uri=github.com/byhaskell/zarubka"><img src="https://api.scorecard.dev/projects/github.com/byhaskell/zarubka/badge" alt="OpenSSF Scorecard" /></a>
  <a href="https://www.bestpractices.dev/projects/17452"><img src="https://www.bestpractices.dev/projects/17452/badge" alt="OpenSSF Best Practices" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/byhaskell/zarubka?label=license&color=2d4bd1" alt="MIT license" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-555?logo=electron&logoColor=white" alt="macOS, Windows, Linux" />
  <img src="https://img.shields.io/badge/AES--256--GCM-scrypt-2d4bd1?logo=letsencrypt&logoColor=white" alt="AES-256-GCM and scrypt" />
  <img src="https://img.shields.io/badge/Touch%20ID-Secure%20Enclave-2d4bd1?logo=apple&logoColor=white" alt="Touch ID via the Secure Enclave" />
  <img src="https://img.shields.io/badge/releases-SHA256%20%C2%B7%20attestation%20%C2%B7%20SBOM-2d4bd1?logo=githubactions&logoColor=white" alt="Releases with SHA256SUMS, attestation and SBOM" />
  <img src="https://img.shields.io/badge/no%20cloud-your%20disk%20only-555" alt="No cloud, your disk only" />
  <a href="https://github.com/byhaskell/zarubka/commits/main"><img src="https://img.shields.io/github/last-commit/byhaskell/zarubka?label=last%20commit&color=555" alt="Last commit" /></a>
</p>

<p align="center">
  <a href="https://byhaskell.github.io/zarubka/"><b>Download page</b></a> ·
  <a href="#download">Files</a> ·
  <a href="#access-and-security">How it's protected</a> ·
  <a href="docs/security.md">Threat model</a> ·
  <a href="SECURITY.md">Report a vulnerability</a> ·
  <a href="https://byhaskell.github.io/zarubka/uk/">Українською</a>
</p>

![The Zarubka window: projects and subprojects on the left, the project text in the middle with dated tasks and credentials hidden behind dots, and on the right an overview of its headings, tasks, credentials and links](site/screenshot.jpg)

Each project is one continuous text, like a plain md or txt file. You can tag individual lines ("credentials", "idea", anything you like) or turn them into tasks, then see every task or every credential across all projects in one click. Notes are stored only on your computer and are encrypted. No cloud, no accounts, no telemetry.

> The interface speaks English or Ukrainian. It follows the system language, and the УКР · ENG switch at the bottom of the sidebar or on the sign-in screen changes it at once.

## Why use it

- **Tags next to lines.** `#secrets` next to a server name tags the whole block down to the next empty line. Clicking a tag shows such blocks from all projects.
- **Tasks right in the text.** `- [ ]` becomes a checkbox, and the Tasks list gathers everything open from all projects and subprojects.
- **Passwords stay off the screen.** Values in `#secrets` blocks are shown as dots, the `⧉` button copies them marked as hidden from clipboard history, and the clipboard is cleared a minute later.
- **Subprojects, a 30-day trash, Cmd+K** to jump to a project, find and replace.
- **Daily encrypted auto-backup** to a folder of your choice, for example in iCloud Drive.
- **Touch ID via the Secure Enclave.** The vault key is wrapped with a hardware key that never leaves the chip.
- **Locks itself:** after inactivity, when the screen locks, before sleep. Even when the window hangs.
- **Hidden from screen sharing.** On Windows, Zoom, Meet and screen recorders see an empty window instead of Zarubka.
- **Verifiable releases.** Every file comes with a SHA-256 checksum, a GitHub build provenance attestation and an SBOM.

| All credentials from all projects | Tasks from all projects | Sign-in |
|---|---|---|
| ![A list of blocks tagged credentials from different projects](site/screenshot-tags.jpg) | ![A list of open tasks from different projects and subprojects](site/screenshot-tasks.jpg) | ![The sign-in screen with a master password field and the language switch](site/screenshot-lock.jpg) |

## Download

Latest version: the [download page](https://byhaskell.github.io/zarubka/) or [GitHub Releases](https://github.com/byhaskell/zarubka/releases/latest).

| System | File |
|---|---|
| macOS, Apple Silicon | [Zarubka-mac-arm64.dmg](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-mac-arm64.dmg) |
| macOS, Intel | [Zarubka-mac-x64.dmg](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-mac-x64.dmg) |
| Windows | [Zarubka-windows-setup.exe](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-windows-setup.exe) |
| Linux | [AppImage](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-linux.AppImage), [deb](https://github.com/byhaskell/zarubka/releases/latest/download/Zarubka-linux.deb) |

The builds are not signed with a developer certificate, so the system warns you on first launch:

- **macOS:** drag Zarubka into Applications and try to open it. When macOS says it can't verify the developer, click "Done", open System Settings → Privacy & Security and click "Open Anyway" at the bottom. Or in one Terminal line: `xattr -dr com.apple.quarantine /Applications/Zarubka.app`.
- **Windows:** in the SmartScreen window, click "More info" → "Run anyway".
- **Linux:** `chmod +x Zarubka-linux.AppImage`.

## First launch

1. Set a master password (at least 8 characters). The app warns you if it looks easy to guess.
2. Save the **recovery key**, a string like `ABCD-EFGH-…`. Without the password and without this key nobody can open the notes, neither you nor anyone else.
3. The app offers to sign in with Touch ID on macOS or Windows Hello on Windows.
4. You can import existing md/txt files right away: each file becomes a project with the same name.

## Notes

### Projects

- "+" in the sidebar creates a project and asks for its name right away (Enter saves).
- "⋯" next to a project: new subproject, rename, move, make a template, export, delete. Double-clicking the name also renames it.
- **Subprojects** are projects inside a project, for example "Credentials" or "Discussion". Nesting is one level deep. "Move to…" makes a project a subproject of another one or moves a subproject back to the top.
- **Templates**: "⋯" → "Make a template" on a top-level project without subprojects, for example "Server" with a `#secrets` block and a checklist. Templates sit in their own group in the sidebar, and their tasks, tags and text stay out of the Tasks list, tag lists and search. Once there is a template, "+" asks whether to start from an empty project or a copy of a template.
- **Trash**: a deleted project and its subprojects stay in the trash (an item in the sidebar) for 30 days, and you can restore them from there.
- **Cmd+K** (Ctrl+K) jumps to a project by name; **Cmd+F** (Ctrl+F) finds in the current project, **Cmd+Option+F** (Ctrl+H) finds and replaces.
- **Cmd+Option+]** and **Cmd+Option+[** (Ctrl+Alt+] and Ctrl+Alt+[) move to the next or previous line with a tag in the current project.
- **Cmd+Option+P** (Ctrl+Alt+P) puts a new random password in place of the selection: 20 letters, digits and the symbols `!#%+-=?@^_`, with at least one of each kind. "Insert password" in the gutter menu adds one at the end of that line.
- Text saves itself a second after the last change. An icon next to the project name shows the state: a pencil ("Draft") means unsaved changes, a check mark ("Saved") means everything is on disk.
- Markdown is highlighted but stays plain text. You can turn highlighting off: Settings → Editor.
- **Screenshots**: paste an image from the clipboard (Cmd+V) and it appears under its own line, encrypted with the notes. Click it to see it full size; delete the `![](att:…)` line to remove it. When the clipboard also holds text (a copy from Word or a browser), the text is pasted.

### Tags

A tag is a word with `#` in a line: `#secrets`, `#idea`, `#server-1`. It starts with a letter, followed by letters, digits, `_` or `-`, up to 500 characters. Case does not matter.

A tag applies to its own line and to all following lines **up to the first empty line**:

```
staging #secrets     ← tag
host: 10.0.0.5       ← also tagged
user: deploy         ← also tagged

another thought      ← not anymore
```

These are not tags: `#` inside a word or a link (`a#b`, `site.com/#anchor`), `#123` and the heading `# Title`.

You can type a tag by hand or click the gutter to the left of a line: a menu opens with all tags and "New tag…". Picking a tag again removes it. On a tagged line the menu also offers "Next #tag", which goes to the next block with that tag.

Lines carry markers: a tag icon on the tagged line and a colored bar along its block. You can change the icon and color of any tag in the settings.

### Credentials on screen

In `#secrets` blocks (or `#доступи`, its Ukrainian twin), values after `:` are shown as `••••••••` (a line without `:` is hidden entirely). A value becomes visible when you hover over the line or put the cursor in it. The `⧉` button at the end of the line copies the value, marked so that clipboard history managers (and Windows clipboard history) skip it; a minute later it is removed from the clipboard.

A screenshot inside a `#secrets` block is blurred the same way until you hover over its line or put the cursor in it.

A `2fa:` (or `totp:`, `otp:`) line with a base32 key, or any line whose value is an `otpauth://totp/…` link, also shows the current two-factor code, the seconds it is still valid and a button that copies it. The code is hidden as `••• •••` like the key, until you hover over the line or put the cursor in it; copying works without showing it.

`#secrets` and `#доступи` work the same whatever the interface language. If you used `#secrets` as an ordinary tag in an earlier version, its values are hidden now and left out of exports by default.

### Tasks

A task is a line starting with `- [ ] ` (or `* [ ] `, `[ ] `). A completed one is `- [x] `.

- Clicking the checkbox next to the line marks the task as done: the line is struck through and stays in the text.
- The Tasks item in the sidebar shows open tasks from all projects; a toggle shows completed ones.
- You can check off a task right in that list.
- **Due dates:** add `@2026-12-20` or `@20.12.2026` to a task. Open tasks with a date come first in the list, earliest on top, labelled "3d overdue", "today", "tomorrow" or with the date; overdue dates are red in the text too, and the Tasks count in the sidebar turns red while something is due today or overdue. There are no system notifications: their text would stay in the notification centre while the app is locked.

### Search and navigation

Search in the sidebar looks for text in all projects, case-insensitively, and marks the match in each result. **Cmd+Shift+F** (Ctrl+Shift+F) puts the cursor there from anywhere. Values hidden behind dots are not searched, so a result never hints at a password. Clicking a result, a task or a tagged line opens the project at that line.

The list of a tag and the task list have a **Filter** field: only blocks or tasks whose project name and text hold every typed word stay. A tag is just a word there, so `#prod db` in the `#secrets` list leaves the credentials also tagged `#prod` that mention "db". Values hidden behind dots are not searched.

**Links between projects:** `[[Project name]]` (or `[[Project › Subproject]]`) in the text becomes a link; **Cmd+click** (Ctrl+click) opens that project. After `[[` the app offers the project names as you type. A link to a project that doesn't exist is struck out. Renaming a project updates every link to it.

**Cmd+Shift+O** (Ctrl+Shift+O) or the ≡ icon above the text lists the headings of the current project (lines starting with `# `, `## ` and so on; comments in fenced code don't count). Type to filter, pick one with the arrows and Enter or with a click, and the project scrolls to it.

## Import and export

**Import** (the "Import" button at the bottom of the sidebar):
- `.md`, `.txt` in UTF-8 or Windows-1251: each file becomes a project; after import the app offers to move the originals to the trash.
- `.zrbx`: an encrypted export file, which needs its password.

Imported projects are added to the existing ones. If a name is taken, "(import)" is appended ("(імпорт)" in the Ukrainian interface).

**Export a project** (the "Export…" icon above the text), together with its subprojects:
- Markdown opens anywhere and is not protected; each subproject becomes a `## Name` section after the project text;
- `.zrbx` is an encrypted file with a password you set during export; it opens only in Zarubka and restores the subprojects on import.

Blocks with the selected tags are left out of the export. `#secrets` and `#доступи` are selected by default.

Screenshots go along: a `.zrbx` carries the images of the exported text, and Markdown embeds them in the file, so it shows them anywhere.

**Auto-backup**: Settings → Auto-backup → choose a folder (for example in iCloud Drive). Once a day an encrypted copy of the vault is placed there; the last 14 are kept. To open a copy: Import → the encrypted file → the master password as of the backup.

**Backup of all projects**: Settings → "Back up all projects…". It creates a `.zrbx` with everything, no exceptions. Keep it off this disk: the notes live on a single computer.

## Access and security

- All notes are in one encrypted file, `vault.zrb`:
  - macOS: `~/Library/Application Support/Zarubka`
  - Windows: `%APPDATA%\Zarubka`
  - Linux: `~/.config/Zarubka`
- Without the password or the recovery key the file can't be read: encryption is AES-256-GCM, and the key is derived from the password with scrypt.
- **Forgot the password:** "Forgot password" on the sign-in screen → recovery key → new password. The app then issues a **new** recovery key, and the old one stops working.
- **Auto-lock:**
  - after 10 minutes of inactivity (configurable in the settings, 1–240 min);
  - when the screen locks and when the computer goes to sleep;
  - manually, with the "Lock" button.
- Closing the window (or Cmd+W) only hides it: the app stays in the macOS menu bar (in the tray on Windows and Linux). On macOS it also leaves the Dock while the window is hidden and comes back when the window is shown. From the icon menu you can open any project directly, lock the app or quit it. While the app is locked the menu only has "Unlock…": project names are encrypted. On macOS the last notch of the menu bar icon shows the state: red while the app is locked, green while it is unlocked.
- **Cmd+Shift+Space** (Ctrl+Shift+Space) shows or hides Zarubka from any app; it can be turned off in the settings.
- **Cmd+Option+Shift+Space** (Ctrl+Alt+Shift+Space), or "Quick capture…" in the icon menu, opens a small window over any app: type a line, pick a project (the last one used comes first, words narrow the list), press Enter, and the line is added at the end of that project. Esc or clicking elsewhere closes it without writing. The window only knows project names, never note text. While Zarubka is locked the shortcut opens the main window to unlock it. The same setting turns both shortcuts off.
- To quit: Cmd+Q, the app menu or "Quit" in the icon menu. Everything is saved before exit.
- A hidden window stays unlocked until auto-lock or a screen lock.
- **Touch ID** (macOS 13+, a Mac with Apple Silicon or a T2 chip) is requested automatically every time the sign-in screen appears. The vault key is wrapped with a Secure Enclave key that macOS lets the app use only after a fingerprint. A copied file is useless without this Mac and your fingerprint.
- If you add or remove a fingerprint in the system, the Touch ID key becomes invalid: the app asks for the password and offers to turn Touch ID on again. No notes are lost.
- **Windows Hello** (fingerprint, face or PIN) works the same way on Windows: a Windows Hello key in the TPM signs a random challenge, and the vault key is wrapped with a key derived from that signature. A copied file is useless without this PC and Windows Hello. After a Windows Hello reset or a new key, the app asks for the password and offers to turn it on again.
- On Linux sign-in is password-only.

### What else is under the hood

- **Not a single network request.** The Content-Security-Policy forbids the window any connections (`connect-src 'none'`); there are no updates and no telemetry.
- **An isolated window.** The interface runs in a Chromium sandbox without access to Node.js. The main process accepts commands only from the app's own page, checks the type and length of every argument, and never takes a file path from the interface, only from its own dialogs.
- **A hardened binary.** Electron Fuses disable running as Node.js, `NODE_OPTIONS` and the debugger. Code loads only from the app's own archive (`app.asar`), and its hash is embedded in the app: a tampered archive won't start.
- **Hidden from screen capture.** The window is marked as excluded from capture (Settings → Screen recording). On Windows this works reliably; on macOS 15 and later some recording apps still see the window, because Apple provides no way to forbid it.
- **Keys don't linger in memory.** After locking, the vault key and intermediate keys are overwritten with zeros, and a clipboard holding the recovery key is cleared.
- **Only you can see the files.** The data folder has `700` permissions; the vault, the Touch ID or Windows Hello key, exports and the recovery key file have `600`.
- **Writes without loss.** The vault is written atomically through a temporary file with `fsync`, and leftovers after a crash are cleaned up at startup. A damaged or forged file won't open: every field is checked before decryption, and the data after it.
- **Covered by tests:** the crypto container, the session, IPC validation, import, the Touch ID and Windows Hello helpers and auto-lock are covered by tests. Tests, lint and typecheck run on every commit and PR.
- **Checked by independent tools.** Every commit is analyzed by CodeQL (code and workflows), zizmor (GitHub Actions security), gitleaks (secrets) and `npm audit`. OpenSSF Scorecard rates the security of the repository and the build process every week and publishes the score on [scorecard.dev](https://scorecard.dev/viewer/?uri=github.com/byhaskell/zarubka).
- **No lock-in.** The vault format is openly documented in [docs/vault-format.md](docs/vault-format.md), and a [~120-line Python decryptor](tools/zarubka-decrypt.py) opens a vault, backup or export without Zarubka. Anyone can verify that the file contains nothing beyond what is described.

The threat model and limitations are covered in [docs/security.md](docs/security.md). Found a vulnerability? Report it privately as described in [SECURITY.md](SECURITY.md).

## Verifying a download

Every release includes `SHA256SUMS.txt`, an SBOM (`zarubka-sbom.cdx.json`) and a GitHub attestation that the file was built by this repository's workflow:

```bash
shasum -a 256 -c SHA256SUMS.txt --ignore-missing
gh attestation verify Zarubka-mac-arm64.dmg --repo byhaskell/zarubka
```

### Code signing policy

Windows installers are to be signed with free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org); until that certificate is issued, they are unsigned. Only installers built by this repository's [release workflow](.github/workflows/release.yml) from a commit on `main` that passed CI are submitted for signing, and each signing request is approved by hand.

- Committers and reviewers: [byhaskell](https://github.com/byhaskell)
- Approvers: [byhaskell](https://github.com/byhaskell)

Privacy: Zarubka does not transfer any information to other networked systems; it never goes online (see [Access and security](#access-and-security)).

## Updating and uninstalling

**Updating.** Zarubka never updates itself and never goes online. Download the new installer and install it over the old version: on macOS replace Zarubka in Applications, on Windows run the new `setup.exe`, on Linux replace the AppImage or install the new deb. The vault, settings and Touch ID key stay where they are, and a new version opens vaults created by older ones. What changed is in [CHANGELOG.md](CHANGELOG.md).

**Uninstalling.** Remove the app itself: on macOS drag Zarubka from Applications to the Trash, on Windows go to Settings → Apps → Zarubka → Uninstall, on Linux delete the AppImage or run `sudo apt remove zarubka`. Your data stays. To erase it too, delete the data folder:

| System | Data folder |
|---|---|
| macOS | `~/Library/Application Support/Zarubka` |
| Windows | `%APPDATA%\Zarubka` |
| Linux | `~/.config/Zarubka` |

Backups live in the folder you chose in Settings and are removed separately. Without the password or recovery key nobody can read these files anyway.

## Development

Running from source, tests, building installers and releasing versions are described in [docs/build.md](docs/build.md), the app's design in [docs/architecture.md](docs/architecture.md) and the security assurance case in [docs/assurance-case.md](docs/assurance-case.md). How to report a bug or propose a change is in [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), how decisions are made in [GOVERNANCE.md](GOVERNANCE.md), plans in [ROADMAP.md](ROADMAP.md), and what changed between versions in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
