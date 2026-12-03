# Governance

## Model

Zarubka is a single-maintainer project: [@byhaskell](https://github.com/byhaskell). The maintainer makes final decisions, but does so in the open: anything that changes the app's behavior is discussed, or at least described, in public issues and pull requests.

## Roles

| Role | Who | Responsibilities |
|---|---|---|
| Maintainer | @byhaskell | reviews and merges pull requests; answers issues within 7 days; receives and fixes vulnerability reports per [SECURITY.md](SECURITY.md); cuts releases and keeps [CHANGELOG.md](CHANGELOG.md); watches dependencies (Dependabot, `npm audit`) and keeps the documentation in line with the current version; manages repository access and GitHub settings; enforces [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Contributor | anyone who has opened an issue or pull request | follows [CONTRIBUTING.md](CONTRIBUTING.md) and the Code of Conduct; certifies the right to their contribution with a DCO sign-off |
| User | anyone | reports bugs and ideas through issues, and vulnerabilities privately |

## How decisions are made

- Regular fixes and improvements: a pull request, CI checks, maintainer review.
- Significant changes (vault format, cryptography, new permissions or any network interaction, removing features): an issue first, with a description and rationale; the decision is recorded there. Such changes must be consistent with [ROADMAP.md](ROADMAP.md) and the threat model ([docs/security.md](docs/security.md)).
- Disagreeing with a decision: make your case in the issue; the maintainer replies with an explanation. The final decision rests with the maintainer.

## Continuity

The project currently has one maintainer, so if they can't continue, nobody else has rights to this repository. What this means for you:

- **Your notes don't depend on the project.** The vault format is openly documented ([docs/vault-format.md](docs/vault-format.md)), and an independent decryptor opens the vault and backups without Zarubka.
- **The code can be carried on.** The MIT license lets anyone fork it, build the app with the same reproducible build ([docs/build.md](docs/build.md)) and keep releasing it.
- **We are looking for a second person** with repository rights, or a designated successor on GitHub; this is recorded in [ROADMAP.md](ROADMAP.md). Once they are found, they will be listed in this document.
