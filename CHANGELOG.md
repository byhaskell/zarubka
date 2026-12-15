# Changelog

What changed for users in each version. Files and checksums are on the [releases](https://github.com/byhaskell/zarubka/releases) page.

## 0.10.5 — 2026-12-15

- **A minimized window can be brought back again.** Since 0.10.4 minimizing the window, or leaving it for a full-screen app, also removed Zarubka from the Dock and Cmd+Tab. Now only closing the window (Cmd+W, the close button or the global shortcut) takes it out of the Dock.

## 0.10.4 — 2026-12-14

- **Cmd+W hides the window on macOS again**, as closing it does; it had stopped working when the menus were translated.
- **On macOS the app leaves the Dock while its window is hidden.** It keeps running in the menu bar, and the Dock icon comes back when the window is shown. Started hidden at login, the app is in the menu bar only.

## 0.10.3 — 2026-12-14

- **New app icon:** three grey notches and an amber one on graphite. The sign-in screen and the tray icon use the same mark.
- **Lock state in the macOS menu bar.** The menu bar icon is larger, and its last notch is red while the app is locked and green while it is unlocked.
- The save icon no longer flickers when only the view changes, for example when the overview panel is shown or hidden.

## 0.10.2 — 2026-12-13

- The bottom of the sidebar is one row, as in the new design: import, settings and lock on the left, the language switch on the right.
- The language switch shows only the flags; the language name appears on hover and is read out by screen readers.

## 0.10.1 — 2026-12-13

- The sidebar no longer scrolls sideways: long project and tag names end with an ellipsis.
- Scrollbars are thin and follow the theme, in the note text too.
- The overview panel is shown or hidden with a button next to Export in the project header, highlighted while the panel is open. A hidden panel no longer leaves a strip, so the text takes the full width.

## 0.10.0 — 2026-12-13

- **New look.** A calmer palette with a blue accent in both themes, headings in the text set larger, lines of `#secrets` blocks on a warm background with an amber bar, and dates in tasks as coloured labels: red when overdue, blue for today. The app icon follows the new colours.
- **Overview beside the note.** A panel on the right shows the project's headings with how many of their tasks are done, its open tasks by date, its `#secrets` blocks with copy buttons (a `2fa:` key copies the current code), the projects it links to and the ones that link back. The icon in the panel header folds it to a narrow strip; it hides by itself in a narrow window.
- **Version history.** "Version history" in the project menu lists earlier versions of the text, kept at most every 15 minutes while you work, up to 50 per project for 30 days. Lines that are gone or changed since are highlighted, hidden values stay hidden, and "Restore this version" brings one back (the current text goes into the history first, so a restore can be undone).
- **Secrets that expire.** A date on the tag line of a `#secrets` block (`server #secrets @2027-03-01`) is when it expires: the block shows it, and the `#secrets` tag in the sidebar is marked while one expires within 7 days or has expired.
- **Password check.** "Check passwords" in the `#secrets` list shows values that are used more than once or are weak, without revealing them.
- **QR code.** "QR" next to a hidden value shows it as a QR code for 60 seconds, to move it to a phone. Esc or a click closes it.
- **Morning reminder.** Settings › Reminders: from 9:00, once a day, a notification counts tasks due today, overdue ones and secrets about to expire; a click opens the task list. Only dates and counts are kept outside the vault for this, never note text.
- **Import from a password manager and from a folder of notes.** A CSV export from Bitwarden, 1Password, KeePass and the like becomes a project of `#secrets` blocks; a folder of Markdown or text notes (an Obsidian vault, for example) becomes projects, each top folder a project with its notes as subprojects, and `[[links]]` between notes keep working.
- **Pinned and recent projects.** "Pin" in the project menu puts a project first; Cmd+K (Ctrl+K) lists recently opened projects first.
- **Opens where you left off.** After a restart and unlock, the vault opens the same project or list, with the cursor where it was in each project, never on a hidden value.
- **Selection bar.** Selected text gets a bar to make it a task, tag it, add a date, turn it into a `#secrets` block, a link or a heading.
- **Start at login.** Settings › Start at login starts the app with the system, hidden in the tray.
- **Empty trash.** "Empty trash" in the trash and a × next to Trash in the sidebar delete everything there for good after a confirmation.
- **Find and replace are apart.** Cmd+F (Ctrl+F) opens only the search: the field, match case, regexp, whole word, previous and next; Enter goes to the next match, Shift+Enter to the previous one. Cmd+Option+F (Ctrl+H) adds the replace row. Fields and buttons follow the app's colours. Selecting all matches is still Cmd+Shift+L (Ctrl+Shift+L).
- Quick capture keeps what was typed before its window got focus.
- Selected text in the dark theme is readable again.
- **Worth knowing when updating:** version history, pinned projects and where each project was left are stored in the vault as new optional fields, so the vault file grows with the history. An older version opens the vault and ignores them.

## 0.9.0 — 2026-12-04

- **Quick capture.** Cmd+Option+Shift+Space (Ctrl+Alt+Shift+Space on Windows and Linux), or "Quick capture…" in the icon menu, opens a small window over any app: type a line, pick a project (the last one used comes first), press Enter, and the line is added at the end of that project. The window only knows project names, never note text. While Zarubka is locked the shortcut opens the main window to unlock it.
- **2FA codes.** A `2fa:`, `totp:` or `otp:` line with a base32 key in a `#secrets` block, or any line there whose value is an `otpauth://totp/…` link, shows the current code, the seconds it is still valid and a button that copies it. The code is hidden like the key until you hover over the line or put the cursor in it.
- **Project templates.** "Make a template" in the project menu moves a project to a Templates group; its tasks, tags and text stay out of the lists and search. Once there is a template, "+" asks whether to start from an empty project or a copy of a template.
- **Links between projects.** `[[Project]]` or `[[Parent › Subproject]]` opens that project with Cmd+click (Ctrl+click); typing `[[` suggests project names, and renaming a project updates the links to it.
- **Due dates in tasks.** `@2026-12-20` or `@20.12.2026` in a task gives it a date: open tasks are listed by date with an overdue, today, tomorrow or date label, overdue dates are red, and the Tasks count turns red while something is due.
- **Search everywhere with Cmd+Shift+F** (Ctrl+Shift+F); matches are marked in the results, and values hidden behind dots are never searched.
- **Contents of a project.** Cmd+Shift+O (Ctrl+Shift+O), or the icon in the project header, lists its headings and jumps to one.
- **Filter** the list of a tag and the task list by words.
- **Password generator.** Cmd+Option+P (Ctrl+Alt+P) puts a random 20-character password in place of the selection; "Insert password" in the gutter menu adds one at the end of that line.
- **Worth knowing when updating:** templates are stored as a flag on the project in the vault; an older version opens the vault fine but shows templates as ordinary projects.

## 0.8.0 — 2026-12-04

- **Windows Hello on Windows.** Sign in with a fingerprint, face or PIN instead of the master password, the same way Touch ID works on macOS. The vault key is wrapped with a key that only a Windows Hello signature from this PC's TPM can recreate, so a copied file is useless elsewhere. After a Windows Hello reset the app asks for the password and offers to turn it on again; no notes are lost. Turn it on in the settings or when the app offers it after creating a vault.
- **Jump between tagged lines.** Cmd+Option+] and Cmd+Option+[ (Ctrl+Alt+] and Ctrl+Alt+[ on Windows and Linux) go to the next or previous line with a tag; the gutter menu of a tagged line has "Next #tag" to go to the next block with that tag.
- Confirmations (deleting a project, deleting it from the trash for good, turning Touch ID or Windows Hello on again) appear in the app's own dialog and in the interface language instead of a system window.
- The app menu (Edit, Window and the Zarubka menu on macOS) follows the interface language.
- Release tags are signed, and the release workflow refuses a tag that is not signed with the release key; [docs/build.md](docs/build.md) shows how to check one with `git verify-tag`.
- The Windows installer is still unsigned: signing through SignPath Foundation is prepared and described in the [code signing policy](README.md#code-signing-policy).

## 0.7.0 — 2026-12-04

- **English interface.** Every screen, dialog, the tray menu, file dialogs and the Touch ID prompt are in English or Ukrainian. The app follows the system language; the УКР · ENG switch on the sign-in screens and at the bottom of the sidebar changes it at once, without reopening the vault, and the choice is remembered. The editor relabels its buttons, search panel and screen reader announcements in place, keeping the text and undo history.
- **`#secrets` works like `#доступи`.** Values in a `#secrets` block are hidden behind dots, screenshots in it are blurred, and export leaves it out by default. A new vault starts with `#secrets` and `#idea` in English and with `#доступи` and `#ідея` in Ukrainian.
- The Export button and the save status in the project header are now icons, with their names in the tooltip.
- **Worth knowing when updating:**
  - if English comes before Ukrainian in your system languages, the app opens in English; one click on УКР brings Ukrainian back for good;
  - if you already used `#secrets` as an ordinary tag, the values under it are now hidden and left out of exports unless you untick it in the export dialog.
- The [download page](https://byhaskell.github.io/zarubka/) shows the English interface, and its [Ukrainian version](https://byhaskell.github.io/zarubka/uk/) the Ukrainian one.

## 0.6.2 — 2026-12-04

- Releases are built only from a commit that is on `main` and passed CI, Security and CodeQL there; a tag pointing anywhere else fails before anything is built.
- The release SBOM (`zarubka-sbom.cdx.json`) now lists every package from the lockfile with its exact version and hash; the SBOMs of 0.6.0 and 0.6.1 listed none.
- [docs/build.md](docs/build.md) has the reproducible `app.asar` hash of 0.6.1 and commands to check the SBOM against the lockfile.
- The app works the same as in 0.6.1: updating is optional.

## 0.6.1 — 2026-12-04

- Security fixes:
  - the vault key is wiped from memory if creating a vault or recovering with the recovery key fails before the vault opens;
  - the vault size limit now counts every field, including ones the app doesn't know, and the backup folder path and encrypted exports have limits too;
  - the Touch ID helper's output pipes are closed once it finishes, and the sealed key blobs it reads and writes are wiped from memory.
- A tag in the text is at most 500 characters long, so its icon and colour can always be saved.
- The [download page](https://byhaskell.github.io/zarubka/) has a new dark look.

## 0.6.0 — 2026-12-04

- **Screenshots in notes.** Paste an image from the clipboard (Cmd+V) and it appears under its own line, compressed to WebP and encrypted with the notes. Click it to see it full size. Inside a `#доступи` block it is blurred until you hover over its line. Export and import carry screenshots: a `.zrbx` holds the images of the exported text, and Markdown embeds them. The vault format gained an `attachments` field ([docs/vault-format.md](docs/vault-format.md)).
- Setting a new password warns when it is weak and easy to guess.
- Copied secrets are marked so that clipboard history managers (and Windows clipboard history) skip them.
- Security fixes:
  - the vault key checked while changing the password or the recovery key is wiped from memory right after use;
  - vault data has limits on field length, project, trash and tag counts and total size, and the project name and tag icon fields stop at the same length;
  - the vault and imported files are read through one open handle and never past the checked size;
  - the Touch ID helper run ends exactly once, on exit, error, timeout or too much output, and its output is wiped every time.
- Releases verify the macOS signatures of the app and the Touch ID helper, and the release workflow is ready for Developer ID signing and notarization.
- Tests run on Windows and macOS on every change, with property-based fuzzing of parsing and tampered vaults.

## 0.5.2 — 2026-12-03

- The documentation is now in English, and the [download page](https://byhaskell.github.io/zarubka/) has English and [Ukrainian](https://byhaskell.github.io/zarubka/uk/) versions. The app interface is still Ukrainian.
- New guides: updating and uninstalling (README), verifying a release with a reproducible build ([docs/build.md](docs/build.md)), the architecture ([docs/architecture.md](docs/architecture.md)) and the security assurance case ([docs/assurance-case.md](docs/assurance-case.md)).
- The project now has a [Code of Conduct](CODE_OF_CONDUCT.md), [governance](GOVERNANCE.md) and a [roadmap](ROADMAP.md); contributions are signed off under the DCO.
- Tests cover 100% of the code, and CI fails if coverage drops.
- The app works the same as in 0.5.1: updating is optional.

## 0.5.1 — 2026-12-03

- The vault format is openly documented ([docs/vault-format.md](docs/vault-format.md)), and a Python decryptor opens a vault, backup or export without Zarubka.
- Added an example vault with a published password and recovery key, so anyone can test their own implementation of the format.
- The app itself is unchanged: updating is optional.

## 0.5.0 — 2026-12-03

- The window hides from screen recording and screen sharing (Settings → Screen recording). Reliable on Windows; on macOS 15 and later some recording apps still see the window.
- The app checks the integrity of its code archive (`app.asar`) at launch and refuses to start if it was tampered with.
- Better-protected builds: releases don't use the dependency cache, and CI, CodeQL, OpenSSF Scorecard and a workflow audit (zizmor) were added.
- Added [SECURITY.md](SECURITY.md) describing how to report vulnerabilities privately.

## 0.4.3 — 2026-12-02

- Security audit:
  - keys and decrypted data are overwritten with zeros after use;
  - a damaged or forged vault doesn't open, and the password isn't changed until the data is verified;
  - import is limited by file count and size;
  - the Touch ID helper has a timeout;
  - if the interface doesn't respond to a lock request, the app locks itself after 15 seconds;
  - the data folder is accessible only to your user, and created files (`600`) only to you.
- Fixed the app page check on Windows.
- MIT license.

## 0.4.1 — 2026-12-02

- Stricter checks of which page commands come from and of field lengths in the vault file.
- The size of encrypted imports is limited; temporary files are cleaned up after a crash.

## 0.4.0 — 2026-12-02

- Touch ID via the Secure Enclave: the vault key is wrapped with a hardware key available only after a fingerprint.
- The sender and arguments of every command between the window and the app are checked; scrypt parameters in the file are bounded.
- Releases with checksums, GitHub build attestation and an SBOM.

## 0.3.0 — 2026-12-02

- Search across all projects, Cmd+K quick switching, the global Cmd+Shift+Space shortcut.
- Values in `#доступи` (credentials) blocks are hidden behind dots and copied with a button.
- Daily encrypted auto-backup, a 30-day trash, a project menu.

## 0.2.0 — 2026-12-02

- Subprojects, running in the background with a tray icon, automatic Touch ID prompt, save status, a Markdown highlighting toggle.

## 0.1.1 — 2026-12-02

- Fixed signing and launch on macOS, encoding on import, clearing the clipboard on exit; faster line markers.

## 0.1.0 — 2026-12-02

- First version: an encrypted vault with a password and recovery key, projects, line tags and tasks, import and export, Touch ID, auto-lock.
