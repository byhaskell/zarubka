# Zarubka security

## Threat model

We protect note contents from someone who has obtained the vault file (a disk copy, a backup, cloud sync of the backup folder) or who sits down at the computer after auto-lock. We don't protect against malware already running as your user while the vault is unlocked.

Why we consider this protection sufficient (trust boundaries, secure design principles, countermeasures against common weaknesses, evidence) is in [assurance-case.md](assurance-case.md).

## Mechanisms

| What | Where |
|---|---|
| AES-256-GCM, a 16-byte tag is mandatory; the vault key is wrapped with a password-derived key (scrypt N=2¹⁷, r=8, p=1) and with the recovery key | `src/main/vault/crypto.ts` |
| scrypt parameters and the file structure are validated on read; a vault or `.zrbx` file is read through one open handle and never past the 256 MB limit or the size checked on that handle (a file that grows meanwhile or a device like `/dev/zero` cannot fill memory); pasted images are checked for id format, canonical base64, size (6 MB) and count (10,000); decrypted and saved vault data is capped per field, by count and in total ([limits](vault-format.md)) | `src/main/vault/file.ts`, `src/main/files.ts`, `src/main/validate.ts` |
| Writes: a `0600` temporary file (`wx`), `fsync`, atomic `rename`, `fsync` of the folder; leftover `.tmp` files after a crash are removed at startup and during backup | `src/main/vault/file.ts`, `src/main/backup.ts` |
| IPC accepts only the main frame of its own window from `file://` (or the dev server); every channel's arguments are validated | `src/main/ipc.ts`, `src/main/validate.ts` |
| The backup folder is only one chosen in a main-process dialog or already stored in the vault | `src/main/ipc.ts` |
| CSP with no network and no inline scripts; navigation, redirects, `window.open`, webview and permission requests are forbidden | `src/renderer/index.html`, `src/main/index.ts` |
| Copied secrets carry the concealed markers that clipboard history managers skip; the clipboard is cleared after 60 s, on lock and on exit (if it still holds our text) | `src/main/files.ts` |
| Auto-lock: an inactivity timer in the renderer; main also locks on its own if the system has been idle longer than the configured time and the renderer hasn't responded | `src/main/index.ts` |
| Touch ID: a Secure Enclave key with `biometryCurrentSet` | `native/touchid.swift`, `src/main/biometric.ts` |
| Windows Hello: a TPM key signs a random challenge; HKDF of the signature wraps the vault key with AES-256-GCM | `native/hello.cpp`, `src/main/biometric.ts` |
| The window is hidden from screen recording and sharing (`setContentProtection`); can be turned off in the settings | `src/main/index.ts` |
| Electron Fuses: no `RunAsNode`, `NODE_OPTIONS` or `--inspect`; code only from `app.asar`, whose header hash is embedded in the app and checked at launch | `electron-builder.yml` |

The full file format description and an independent decryptor: [vault-format.md](vault-format.md).

## Logging

- The app writes no logs to disk and doesn't enable `crashReporter`.
- Passwords, keys, the recovery key, note contents and project names never reach `console.*`, error messages or any other output.
- Main-process errors are shown to the user in the interface; mentioning the vault file path is acceptable.

## Supply chain

- Releases: built only from a commit on `main` that passed CI, Security and CodeQL; `SHA256SUMS.txt`, an SBOM (CycloneDX, every locked package with its version and hash) and a GitHub build provenance attestation; GitHub Actions are pinned to commit SHAs.
- **CI** workflow: lint, typecheck and tests with a 100% coverage gate on Linux, plus the tests on Windows and macOS, on every push and PR, including Dependabot PRs; dependency install scripts don't run.
- **Security** workflow: `npm audit --audit-level=high`, gitleaks and [zizmor](https://docs.zizmor.sh) (an audit of the workflows themselves) on every push, PR and weekly.
- **CodeQL** (`security-extended`) analyzes TypeScript and the workflows; **OpenSSF Scorecard** rates the repository weekly and publishes the result on [scorecard.dev](https://scorecard.dev/viewer/?uri=github.com/byhaskell/zarubka).
- CodeQL, zizmor and Scorecard findings go to the Security → Code scanning tab.
- The release workflow doesn't use the dependency cache (so a poisoned cache can't reach an installer), checkout doesn't persist the token, and the release is published with `gh`, without third-party actions holding write access.
- Dependabot updates npm dependencies and Actions weekly.
- `overrides` in `package.json` raise `tar` and `minimatch` in the `electron-builder` chain to versions without known vulnerabilities; remove them once `electron-builder` updates these dependencies itself.

## Known limitations

- How to report a vulnerability: [SECURITY.md](../SECURITY.md).
- Releases have no Apple Developer ID yet (the release workflow is ready for one, see [build.md](build.md)) and no Windows signing: Gatekeeper and SmartScreen warn on first launch; file authenticity is verified with the attestation (see the README).
- Screen capture protection is reliable on Windows. On macOS 15 and later, ScreenCaptureKit apps (including current Zoom and Meet) may still see the window, and Apple provides no public API to forbid it.
- Without a real app signature, the `app.asar` integrity check won't stop someone who can rewrite the binary itself: it only protects against swapping the code archive.
- `GrantFileProtocolExtraPrivileges` stays enabled: the interface loads from `file://` inside `app.asar`, and without this fuse the page doesn't open.
- A copied secret is marked as concealed for clipboard history managers (`org.nspasteboard.ConcealedType` on macOS, `ExcludeClipboardContentFromMonitorProcessing` on Windows, `x-kde-passwordManagerHint` for KDE). A manager that ignores these markers can still keep it, and text copied from the editor with Cmd+C is not marked.
- `lock()` overwrites the buffer holding the vault key in main with zeros, but JS gives no control over copies in memory: decrypted notes in the renderer are regular V8 strings, collected whenever the garbage collector decides. Protecting memory from a process running as your user is outside the threat model.
