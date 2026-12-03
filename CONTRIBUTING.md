# Contributing to Zarubka

## Bugs and ideas

- **Bug:** open an [issue](https://github.com/byhaskell/zarubka/issues/new). Include the Zarubka version, your system, the steps you took and what happened instead of what you expected. Don't include note contents, passwords or the recovery key.
- **Idea or request:** also an issue, describing the problem it would solve.
- **Vulnerability:** not in an issue, but privately, as described in [SECURITY.md](SECURITY.md).

All issues and discussions are public and searchable. You can write in English or Ukrainian. The project follows a [Code of Conduct](CODE_OF_CONDUCT.md); how decisions are made is in [GOVERNANCE.md](GOVERNANCE.md), and where the project is heading is in [ROADMAP.md](ROADMAP.md).

## Code changes

1. For a large change, open an issue first to discuss the approach.
2. Fork, create a branch from `main` and open a pull request into `main`.
3. Every commit is signed off under the [Developer Certificate of Origin](https://developercertificate.org): `git commit -s` adds a `Signed-off-by: Name <email>` line. This confirms you have the right to submit the code under the MIT license. CI checks the sign-off on every commit in a pull request.
4. A pull request is merged once the CI checks pass (lint, typecheck, tests with coverage, CodeQL, dependency and workflow audits) and a maintainer has reviewed it.

How to run the project and build installers: [docs/build.md](docs/build.md).

## Requirements for changes

- `npm run lint`, `npm run typecheck` and `npm run test:coverage` pass without errors.
- **Coding standards:**
  - TypeScript and React: the [Biome](https://biomejs.dev/linter/rules/) rules in `biome.json` (the recommended set plus project rules) and TypeScript strict mode; Biome checks and formats the code. Rules must not be silenced with comments; fix the cause instead.
  - Swift (`native/`): the [Swift API Design Guidelines](https://www.swift.org/documentation/api-design-guidelines/).
  - Python (`tools/`): [PEP 8](https://peps.python.org/pep-0008/), only the standard library and `cryptography`.
- **New functionality comes with tests** in `tests/`, and a bug fix comes with a test that reproduces the bug. Coverage must stay at 100% for statements, branches, functions and lines: CI fails otherwise. Remove a branch that guards an impossible state instead of testing it; coverage-ignore comments are not accepted.
- Code that parses user text or files gets a property-based fuzz test next to the existing ones in `tests/*/fuzz.test.ts`.
- The vault format ([docs/vault-format.md](docs/vault-format.md)) changes only with a new `version` number and in a way that keeps old vaults opening.
- A code comment goes only where the reason for a decision isn't visible from the code.
- User-visible changes are described in [CHANGELOG.md](CHANGELOG.md).
- New dependencies are added only when needed; GitHub Actions are pinned to a full commit SHA.
