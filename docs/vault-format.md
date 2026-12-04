# Zarubka vault format

This description lets you read your notes without Zarubka and verify that the app encrypts exactly as claimed. A Python decryptor written only from this description: [tools/zarubka-decrypt.py](../tools/zarubka-decrypt.py).

## Files

| File | What it is | Recovery key |
|---|---|---|
| `vault.zrb` in the app data folder | the vault | yes |
| `zarubka-backup-YYYY-MM-DD.zrb` in the auto-backup folder | a byte-for-byte copy of `vault.zrb` | yes |
| `*.zrbx` | a project export or "Back up all projects" with its own password | no |

All three share the same format: a version 1 container.

## Container

A UTF-8 JSON object:

```json
{
  "version": 1,
  "kdf": { "alg": "scrypt", "salt": "<base64, 16 bytes>", "N": 131072, "r": 8, "p": 1 },
  "keyByPassword": { "iv": "…", "ct": "…", "tag": "…" },
  "keyByRecovery": { "iv": "…", "ct": "…", "tag": "…" },
  "data": { "iv": "…", "ct": "…", "tag": "…" }
}
```

| Field | Contents |
|---|---|
| `version` | always `1`; a different structure gets a different number |
| `kdf` | scrypt parameters for the password-derived key |
| `keyByPassword` | the data encryption key (DEK), encrypted with the password-derived key |
| `keyByRecovery` | the same DEK, encrypted with the key derived from the recovery key; absent in exports |
| `data` | the notes, encrypted with the DEK |

### Encrypted block

`iv`, `ct`, `tag` are standard base64 with padding (RFC 4648 §4).

- Algorithm: AES-256-GCM, no associated data.
- `iv`: 12 bytes, random for every encryption.
- `tag`: 16 bytes. The app rejects shorter tags.
- `ct`: the ciphertext without the tag. In `keyByPassword` and `keyByRecovery` it is exactly 32 bytes (the DEK itself).

## Keys

```
password ──NFC, UTF-8──▶ scrypt(salt, N, r, p, 32 bytes) ──▶ KEK₁ ─┐
                                                                   ├─▶ AES-GCM ─▶ DEK (32 bytes) ─▶ AES-GCM ─▶ data
recovery key ─▶ 20 bytes ─▶ HKDF-SHA256 ─▶ KEK₂ ───────────────────┘
```

**Password-derived key.** The password is normalized to Unicode NFC, encoded as UTF-8 and run through scrypt with the salt from `kdf.salt` and the parameters `N`, `r`, `p`; the key length is 32 bytes. The app creates `N = 2^17`, `r = 8`, `p = 1` and accepts from a file only `N` from 2^14 to 2^17 (a power of two), `r = 8`, `p = 1` and a 16-byte salt.

**Recovery key.** The user sees it as 8 groups of 4 characters: `ABCD-EFGH-…`. It is 20 random bytes in base32 (RFC 4648, alphabet `A–Z2–7`, no padding). Before decoding, case doesn't matter, and spaces and hyphens are removed. The encryption key derived from it: HKDF-SHA256 (RFC 5869), empty salt, `info` = `zarubka-recovery` (ASCII), length 32 bytes.

**Data encryption key (DEK).** 32 random bytes created together with the vault. Changing the password or the recovery key re-encrypts only `keyByPassword` or `keyByRecovery`; the DEK and `data` stay the same.

## How to decrypt

1. Read the JSON and check that `version == 1`.
2. Derive KEK₁ from the password (or KEK₂ from the recovery key).
3. Decrypt `keyByPassword` (or `keyByRecovery`) with the KEK. If the tag doesn't match, the key is wrong.
4. Decrypt `data` with the resulting DEK.
5. The result is UTF-8 JSON, described below.

## Decrypted data

Vault and backup:

```json
{
  "projects": [
    {
      "id": "…",
      "name": "Name",
      "content": "the whole project text",
      "createdAt": "2026-12-03T12:00:00.000Z",
      "updatedAt": "2026-12-03T12:00:00.000Z",
      "parentId": "parent project id, subprojects only"
    }
  ],
  "trash": [{ "project": { "…": "as in projects" }, "deletedAt": "2026-12-03T12:00:00.000Z" }],
  "tags": [{ "name": "доступи", "icon": "🔑", "color": "#d97706" }],
  "attachments": { "0123456789abcdef": "UklGR…" },
  "settings": {
    "autoLockMinutes": 10,
    "markdownHighlight": true,
    "backupDir": "/absolute/path",
    "contentProtection": true
  }
}
```

`trash`, `attachments`, `markdownHighlight`, `backupDir` and `contentProtection` may be absent. Tags, tasks and other markup aren't stored separately: they live in `content` as plain text. `tags` holds only the look of tags; a new vault starts with `доступи` and `ідея`, or `secrets` and `idea` when it is created in English. Values in blocks tagged `#доступи` or `#secrets` are the ones the app masks.

The app refuses data over these limits (lengths in UTF-16 code units, as JavaScript counts them): `id` and `parentId` up to 256, `name` and each tag field up to 1,000, `content` up to 64 Mi, `backupDir` up to 32,767; up to 100,000 projects and 100,000 trash entries, 10,000 tags. The whole data, fields the app doesn't know included, counts toward 192 Mi (every string, key and array slot), the most a 256 MB vault file can hold; unknown fields are kept, not refused.

`attachments` holds pasted images (since 0.6). Each key is the first 16 hex characters of the SHA-256 of the image bytes; each value is those WebP bytes in standard base64 with padding. A project's `content` refers to an image as `![](att:<key>)`. Images nothing refers to are dropped when the vault is unlocked. Older versions ignore the field.

A `.zrbx` export: `{ "projects": [{ "id": "…", "parentId": "…", "name": "…", "content": "…" }], "attachments": { … } }`, where `id`, `parentId` and `attachments` are optional; `attachments` has the images the exported projects refer to.

## Test vector

[tools/example-vault.zrb](../tools/example-vault.zrb) is a real vault created by Zarubka, with known secrets:

- password: `zarubka-example`
- recovery key: `UARU-ZKBG-CIKD-7R5W-QHKC-UY6J-QUKL-BRJP`

It contains one project named "Приклад" ("Example") with the `id` `example`. The app's tests take the password and the key from exactly these two lines and check that the app opens the file both ways. So neither the format nor the published values can change unnoticed.

## Decryptor

Requires Python 3.9+ and the [cryptography](https://cryptography.io) library:

```bash
pip install cryptography
python3 tools/zarubka-decrypt.py tools/example-vault.zrb              # password
python3 tools/zarubka-decrypt.py --recovery tools/example-vault.zrb   # recovery key
```

The password or key is prompted without echo; if stdin isn't a terminal, it is read from the first line of stdin. The decrypted data is printed as JSON to stdout. Nothing is written to disk unless you redirect the output to a file yourself; such a file is no longer encrypted.

To open a real vault, pass the path to `vault.zrb` (see README → "Access and security") or to a backup file. It's best to work on a copy while Zarubka is closed.
