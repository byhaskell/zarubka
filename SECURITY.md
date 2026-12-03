# Security

## Reporting a vulnerability

Don't open a public issue. Send a private report through GitHub: [Report a vulnerability](https://github.com/byhaskell/zarubka/security/advisories/new).

What helps us move faster:

- the Zarubka version and your system;
- steps to reproduce, or a proof of concept;
- what exactly an attacker can do and under which conditions.

We acknowledge the report within 7 days, and after the fix we release a new version and publish an advisory crediting the reporter, if they agree.

## How we respond

1. **Acknowledgement:** within 7 days we reply in the same private advisory.
2. **Assessment:** we reproduce the problem, determine who it affects and how severe it is (CVSS), and tell you our conclusion. If it isn't a vulnerability, we explain why.
3. **Fix:** we prepare it in the advisory's private fork, add a test that reproduces the problem and, if needed, request a CVE through GitHub.
4. **Release:** we ship a new version; [CHANGELOG.md](CHANGELOG.md) and the release notes name the fixed vulnerability and its CVE.
5. **Disclosure:** we publish the advisory with a description, affected versions and credit to the reporter (unless they asked to stay anonymous). We agree on the date with you; by default it is the release day, and no later than 90 days after the report.

## Supported versions

Fixes ship only in the latest version. Before reporting, check that the problem exists in the [latest release](https://github.com/byhaskell/zarubka/releases/latest).

## Scope

The threat model, protections and known limitations are described in [docs/security.md](docs/security.md). Of particular interest:

- reading notes without the password, the recovery key or Touch ID;
- bypassing auto-lock;
- executing code or accessing files from the interface (renderer) via IPC;
- a forged release that passes the `SHA256SUMS.txt` or attestation check.

Out of scope: malware already running as your user while the vault is unlocked, and physical access to an unlocked computer.
