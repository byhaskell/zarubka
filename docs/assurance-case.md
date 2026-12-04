# Security assurance case

Claim: **the contents of Zarubka notes cannot be read by anyone who doesn't know the master password or the recovery key and can't pass Touch ID on this Mac, and the app itself opens no path through which code in the interface or a forged file could gain access to the system.** Below is why we consider this claim justified. The mechanisms, with references to the code, are collected in [security.md](security.md), and the architecture in [architecture.md](architecture.md).

## 1. Threat model

**What we protect against:**

- someone has obtained the vault or backup file: a stolen laptop, a disk copy, a synced cloud folder, someone else's backup;
- someone sits down at the computer after the app has already locked (inactivity, screen lock, sleep);
- a forged or damaged file: a vault, a backup, a `.zrbx`, an md/txt file for import;
- malicious content that ends up in the interface (pasted text, an imported file) trying to break out of the window;
- tampering with the installer or its build.

**Out of scope:** malware running as your user while the vault is unlocked; physical access to an unlocked computer; a weak password you chose yourself (the app requires at least 8 characters and makes every attempt expensive with scrypt, and warns about a common or short one, but doesn't forbid weak passwords).

## 2. Trust boundaries

| Boundary | What crosses it | How it is controlled |
|---|---|---|
| renderer → main (IPC) | named calls with arguments | sender check (the main frame of the app's own page) and an allowlist check of every argument before running (`ipc.ts`, `validate.ts`) |
| files → main | vault, backups, import | a size limit checked on the open file and a read capped at that size, structure and KDF parameter checks before decryption, data checks after (`vault/file.ts`, `validate.ts`, `files.ts`) |
| main → files | writing the vault, backups, exports | only paths from main-process system dialogs or already stored in the vault; writes via `wx`/`COPYFILE_EXCL` (no following planted symlinks), `600` permissions |
| main ↔ Touch ID helper | the wrapped key and the result | run without a shell, a timeout, an output limit, a key length check; the first of exit, error, timeout or overflow ends the run, and the output buffers are wiped (`biometric.ts`) |
| OS → main | screen lock, sleep, inactivity | a forced lock even if the interface doesn't respond (`autoLock.ts`) |
| network | — | no connections at all: CSP `connect-src 'none'`, no updates or telemetry |
| CI → user | installers | tests and audits before building, checksums, a provenance attestation (Sigstore), an SBOM, a reproducible `app.asar` build |

## 3. Secure design principles (Saltzer & Schroeder)

- **Economy of mechanism.** One container format, one encryption algorithm, the data key wrapped twice (password, recovery key) with the same scheme. The format is described on one page.
- **Fail-safe defaults.** Everything not explicitly allowed is forbidden: navigation, new windows, webview, browser permissions, the network. Screen capture protection and auto-lock are on from the start. A decryption or validation error leaves the vault locked and the file unchanged.
- **Complete mediation.** Every IPC call is checked individually, and every file is validated on every read, not once.
- **Open design.** Security rests on the keys, not on secrecy of the code: the code is MIT-licensed, the format is published, and there is an independent decryptor.
- **Separation of privilege.** The data key lives only in main; the interface sees the data, but not the keys or the file system. The Touch ID key lives in the Secure Enclave and never leaves the chip.
- **Least privilege.** The renderer is sandboxed without Node.js; Electron Fuses disable running as Node, `NODE_OPTIONS` and the debugger; the data folder is `700`, files are `600`; CI workflows have minimal permissions.
- **Least common mechanism.** No shared services, servers or cloud; every installation runs on its own.
- **Psychological acceptability.** You write as in a plain txt file; locking and backup work by themselves; Touch ID instead of typing the password every time.

## 4. Common weaknesses and countermeasures

| Weakness class (CWE) | Countermeasure |
|---|---|
| XSS and code execution in the interface (CWE-79, CWE-94) | React escapes text; CSP `script-src 'self'` with no inline scripts; sandbox and `contextIsolation`; even executed code gets only `window.zarubka` with validated arguments |
| Command injection (CWE-78) | no shell at all: the Touch ID helper runs with a fixed path and arguments |
| Path traversal and symlinks (CWE-22, CWE-59) | paths only from main-process dialogs; writes with `wx`/`COPYFILE_EXCL` to a temporary file with a random name, then `rename` |
| Unsafe deserialization, unvalidated input (CWE-502, CWE-20) | only `JSON.parse` followed by an allowlist check of shape, types, lengths and dates |
| Resource exhaustion (CWE-400, CWE-770) | limits on file size, count and field length; bounds on scrypt parameters from the file; a limit on the helper's output |
| Weak or misused cryptography (CWE-327, CWE-916, CWE-329) | AES-256-GCM with a random 96-bit IV for every encryption and a full 128-bit tag; scrypt N=2¹⁷; keys and salt from a CSPRNG |
| Secrets in memory, logs, clipboard (CWE-316, CWE-532) | keys are wiped after use and on lock; the app writes no logs with data; the clipboard is cleared after 60 s, on lock and on exit |
| Races and data loss (CWE-362) | sequential writes in the session; atomic `rename`; the key isn't wiped while a write is in progress |
| Hard-coded credentials (CWE-798) | none; gitleaks checks every commit |
| Vulnerable dependencies (CWE-1395) | `npm audit` in CI and before every release, weekly Dependabot, an SBOM in every release |
| Build tampering (supply chain) | CI actions pinned to SHAs, no cache in releases, zizmor and Scorecard; a provenance attestation; an `app.asar` integrity check at launch |

## 5. Evidence

- Automated tests (`npm test`) for cryptography, the container, the session, IPC, validation, import, auto-lock and the interface, with 100% statement, branch, function and line coverage; they run on every commit.
- Fuzzing with [fast-check](https://fast-check.dev) (`tests/*/fuzz.test.ts`), run with every test run: arbitrary text through tag, task and credential parsing; arbitrary JSON and file contents through the vault and import checks; tampered wrapped keys and data must never open.
- Static analysis: CodeQL (`security-extended`), Biome, TypeScript strict, zizmor; OpenSSF Scorecard.
- The format test vector ([vault-format.md](vault-format.md)) and the independent decryptor.
- Known limitations are listed openly in the "Known limitations" section of [security.md](security.md).
