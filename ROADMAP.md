# Roadmap for 2027

This plan describes what the project intends to do from December 2026 to the end of 2027, and what it won't do. It is revisited with every minor version; changes are discussed in issues.

## Planned

**Security and trust**

- Find a second maintainer or a designated successor, so the project doesn't depend on one person.
- Reach the silver level in [OpenSSF Best Practices](https://www.bestpractices.dev/projects/17452).
- Sign Windows builds with a free SignPath Foundation certificate, so SmartScreen doesn't warn during installation.

**Features**

- Unlocking with Windows Hello on Windows, like Touch ID on macOS.
- Keep test coverage at 100%, including the interface.

## Done

- Release tags are signed, and the release workflow refuses an unsigned one.
- An English interface: every screen, dialog and menu in English or Ukrainian (0.7.0).

## Not planned

- **Cloud and sync.** Notes stay only on your computer; to move them between computers, use an encrypted backup or export.
- **Accounts, telemetry, ads or any network requests**, including automatic updates over the network.
- **Mobile and web versions.**
- **Collaborative editing of notes by several people.**
- **Plugins and third-party extensions** that would run someone else's code next to decrypted notes.
- **Vault format changes without compatibility:** a new format version will always open vaults from earlier versions.
