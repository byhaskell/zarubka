# Building Zarubka

## Development

```bash
npm install
npm run dev        # the app with hot reload
npm test           # unit tests (vitest)
npm run test:coverage  # tests with coverage; fails if any coverage metric is below 100%
npm run test:e2e   # builds the app and drives it through a new vault, a project and a lock; the window stays hidden
npm run typecheck
npm run lint
```

The dev build keeps its data in the regular app folder (`~/Library/Application Support/Zarubka` on macOS, `%APPDATA%\Zarubka` on Windows, `~/.config/Zarubka` on Linux). To keep your real vault untouched, run dev with a separate folder: `npx electron-vite dev -- --user-data-dir=/tmp/zarubka-dev`.

## Installers

| OS | Command | Output in `dist/` |
|---|---|---|
| macOS | `npm run build:mac` | `Zarubka-mac-arm64.dmg`, `Zarubka-mac-x64.dmg` |
| Windows | `npm run build:win` | `Zarubka-windows-setup.exe` |
| Linux | `npm run build:linux` | `Zarubka-linux.AppImage`, `Zarubka-linux.deb` |

Build each one on the same OS (or in GitHub Actions, see below).

## macOS signing

By default the macOS build is signed ad hoc (`identity: '-'` in [electron-builder.yml](../electron-builder.yml)). Such a signature is intact, so macOS allows opening the app through Privacy & Security.

You can sign all versions with one self-signed certificate:

1. Keychain Access → Certificate Assistant → Create a Certificate…
2. Name: `Zarubka Self-Signed`, Identity Type: Self Signed Root, Certificate Type: Code Signing.
3. Build with it: `npm run build:mac -- -c.mac.identity="Zarubka Self-Signed"`.

For GitHub Actions, export this certificate from Keychain to a `.p12` (with a password) and add repository secrets:

- `CSC_LINK`: the `.p12` contents in base64 (`base64 -i zarubka.p12 | pbcopy`);
- `CSC_KEY_PASSWORD`: the `.p12` password.

If the `CSC_LINK` secret is set, CI signs the build with the "Zarubka Self-Signed" certificate; otherwise it signs ad hoc.

Neither option removes the Gatekeeper warning on first launch: that requires a paid Apple Developer ID and notarization.

### Developer ID and notarization (public releases)

The release workflow switches to Developer ID signing and notarization once these are set in the repository settings:

- secret `CSC_LINK`: the "Developer ID Application" certificate with its private key, as a base64 `.p12`; secret `CSC_KEY_PASSWORD`: its password;
- variable `MAC_IDENTITY`: the certificate name, e.g. `Developer ID Application: Your Name (TEAMID)`;
- secrets for notarization with an App Store Connect API key (Users and Access → Integrations → Team Keys, role Developer): `APPLE_API_KEY_P8` (the contents of the downloaded `.p8` file), `APPLE_API_KEY_ID` (Key ID), `APPLE_API_ISSUER` (Issuer ID).

With `APPLE_API_KEY_P8` set, CI notarizes and staples each `.app` before packing the DMG; it stops with an error if the key is set without a certificate. Locally nothing changes: `electron-builder.yml` keeps the ad hoc identity and `notarize: false`, so `npm run build:mac` needs no certificates. To notarize a local build, pass `-c.mac.identity="…" -c.mac.notarize=true` with `APPLE_API_KEY` (path to the `.p8`), `APPLE_API_KEY_ID` and `APPLE_API_ISSUER` in the environment.

### Checking the signature

After packaging, CI checks both `.app` bundles (`dist/mac/` and `dist/mac-arm64/`) and fails the release if any check fails:

```bash
codesign --verify --deep --strict --verbose=2 dist/mac-arm64/Zarubka.app
codesign --verify --strict --verbose=2 dist/mac-arm64/Zarubka.app/Contents/Resources/touchid/zarubka-touchid
codesign --display --verbose=2 dist/mac-arm64/Zarubka.app/Contents/Resources/touchid/zarubka-touchid  # same TeamIdentifier as the app, flags include runtime
xcrun stapler validate dist/mac-arm64/Zarubka.app                     # notarized builds only
spctl --assess --type execute --verbose=2 dist/mac-arm64/Zarubka.app  # notarized builds only
```

electron-builder re-signs the Touch ID helper together with the app, with the same identity, hardened runtime and the inherited entitlements, so it needs no separate signing step.

`com.apple.security.cs.disable-library-validation` in the [entitlements](../build/entitlements.mac.plist) stays: ad hoc and self-signed builds have no Team ID, and without it dyld refuses to load the Electron Framework. Notarization accepts it, so Developer ID builds use the same entitlements.

## Windows signing

Windows installers can be signed through [SignPath Foundation](https://signpath.org), free for open source projects. Until it is set up the release steps for it are skipped and the installer is unsigned (SmartScreen warns on first run).

1. Apply at signpath.org with this repository; the code signing policy it asks for is in the README.
2. In SignPath create the project `zarubka` with the signing policy `release-signing` and the artifact configuration `installer` that signs a single PE file (the NSIS `Zarubka-windows-setup.exe`), and link it to this GitHub repository as a trusted build system.
3. Create a CI user with the submitter role and an API token for it.
4. In the GitHub repository add the secret `SIGNPATH_API_TOKEN` (that token) and the variable `SIGNPATH_ORGANIZATION_ID`.

From then on the Release workflow uploads the unsigned installer, waits for the signing request to be approved in SignPath, checks the Authenticode signature of the result and ships it instead.

## Touch ID

Touch ID works through the [native/touchid.swift](../native/touchid.swift) helper: it creates a key in the Secure Enclave with the `biometryCurrentSet` flag and wraps the vault key with it. The wrapped key is stored in `biometric.key` in the app data folder. It can be unwrapped only on this Mac and only after a fingerprint. Keychain isn't used here, because Keychain with biometrics requires a provisioning profile from an Apple Developer ID.

- The helper is built with `npm run build:touchid` (requires Xcode or the Command Line Tools) into a universal binary `native/build/zarubka-touchid` for macOS 13+. `npm run build:mac` and CI do this themselves; for `npm run dev` and `npm run build:unpack`, run it once by hand.
- The key doesn't depend on the app signature, so it survives updates. It becomes invalid when the set of fingerprints in the system changes.

## Windows Hello

Windows Hello works through the [native/hello.cpp](../native/hello.cpp) helper (C++/WinRT). It creates a Windows Hello key named `Zarubka` in the TPM (`KeyCredentialManager`) and, after Windows Hello asks the user, signs a random 32-byte challenge with it. RSA PKCS#1 v1.5 signatures are deterministic, so the same challenge always gives the same signature. The app derives a key from it (HKDF-SHA256) and wraps the vault key with AES-256-GCM. `biometric.key` keeps the challenge and the wrapped key, never the signature.

- The helper is built with `npm run build:hello` (Visual Studio with the C++ tools and a Windows 10 SDK) into `native/build/zarubka-hello.exe`. `npm run build:win` and CI do this themselves; for `npm run dev`, run it once by hand.
- A reset Windows Hello or a new key signs differently: the app asks for the password and offers to turn Windows Hello on again.

## First launch of a build without a Developer ID

- **macOS:** try to open the app, click "Done" in the warning window, then System Settings → Privacy & Security → "Open Anyway". Or in Terminal: `xattr -dr com.apple.quarantine /Applications/Zarubka.app`.
- **Windows:** SmartScreen → "More info" → "Run anyway".

## Releasing a version

1. Add a `## X.Y.Z — YYYY-MM-DD` section to [CHANGELOG.md](../CHANGELOG.md) describing what changed for users. The workflow publishes it as the release description, and the `tests/changelog.test.ts` test fails for a version without such a section.
2. `npm version X.Y.Z --no-git-tag-version`, commit it and push `main`.
3. Wait until **CI**, **Security** and **CodeQL** pass on that commit, then `git tag -s vX.Y.Z -m vX.Y.Z` and `git push origin vX.Y.Z`. The tag is signed with the release SSH key (see below).
4. The **Release** workflow first checks that the tagged commit is part of `main`, that CI, Security and CodeQL passed on it and that the tag is signed by a key in [.github/allowed_signers](../.github/allowed_signers); otherwise it stops before building. A tag pushed too early only needs "Re-run all jobs" once the checks are green.
5. It then builds installers on macOS, Windows and Linux and publishes a GitHub Release with the files:
   `Zarubka-mac-arm64.dmg`, `Zarubka-mac-x64.dmg`, `Zarubka-windows-setup.exe`, `Zarubka-linux.AppImage`, `Zarubka-linux.deb`.
   File names contain no version, so the `releases/latest/download/<file>` links on the download page always point to the latest version.

### Signed tags

Release tags from v0.7.1 on are signed with an SSH key used only for that; its public half is in [.github/allowed_signers](../.github/allowed_signers). To check a tag:

```sh
git fetch --tags
git -c gpg.ssh.allowedSignersFile=.github/allowed_signers verify-tag v0.7.1
```

`Good "git" signature for by.haskell@gmail.com with ED25519 key SHA256:voN0lDh8wbHDehutdbc1mI6ghfQcv5651QvM/4y8lUg` means the tag was made by the maintainer's key. A maintainer signs with `git config gpg.format ssh`, `git config user.signingkey <private key>` and `git config tag.gpgSign true` in their clone.

## Reproducible build

You can build the app code in a release (`app.asar`) yourself and compare it byte for byte. For macOS arm64:

```bash
git checkout vX.Y.Z
npm ci
npm run build:unpack
hdiutil attach Zarubka-mac-arm64.dmg     # downloaded from the release
shasum -a 256 dist/mac-arm64/Zarubka.app/Contents/Resources/app.asar \
  /Volumes/Zarubka*/Zarubka.app/Contents/Resources/app.asar
```

The hashes must match. For v0.6.1 it is `eae77f6f9ba1a7197fe7f48a09f66950f8b9401570ee54c06b22c8913ca4e6c7` in both DMGs (arm64 and x64); an independent build on macOS with Node 24 gave the same bytes. Only `app.asar` is compared: the Electron binary and the installer contain timestamps and an ad hoc signature, so they differ between builds.

## SBOM

`zarubka-sbom.cdx.json` in each release is `npm sbom --sbom-format cyclonedx --package-lock-only`: every package in `package-lock.json` with its exact version, purl and SHA-512 hash. All of them are `devDependencies`, so the CycloneDX scope says `optional` for each. What ships inside the app is Electron and the libraries Vite bundles into `app.asar` (React, CodeMirror, Lezer and their dependencies); the rest are build and test tools. To check a release's SBOM against its tag:

```bash
git checkout vX.Y.Z
npm sbom --sbom-format cyclonedx --package-lock-only | jq -S '[.components[] | .purl] | sort' > mine.json
jq -S '[.components[] | .purl] | sort' zarubka-sbom.cdx.json | diff - mine.json
```

## Download page

The page lives in `site/`: English in `site/index.html`, Ukrainian in `site/uk/index.html`, shared styles in `site/style.css` and the ciphertext effects in `site/fx.js` (no dependencies; turned off by `prefers-reduced-motion`, and the page reads in full without them). The **Pages** workflow publishes it on every change in `site/` (or manually: Actions → Pages → Run workflow).

Before the first publish, enable GitHub Pages once: Settings → Pages → Build and deployment → Source: **GitHub Actions**.

URL: https://byhaskell.github.io/zarubka/
