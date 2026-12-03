#!/usr/bin/env python3
"""Decrypts a Zarubka vault (.zrb), backup or export (.zrbx) without the app.

Format: docs/vault-format.md. Needs `pip install cryptography`.

    python3 zarubka-decrypt.py vault.zrb > notes.json
    python3 zarubka-decrypt.py --recovery vault.zrb > notes.json

The password or recovery key is asked interactively, or read from stdin when it is not a terminal.
"""

import argparse
import base64
import binascii
import getpass
import hashlib
import hmac
import json
import re
import sys
import unicodedata

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

KEY_BYTES = 32
IV_BYTES = 12
TAG_BYTES = 16


def b64(text: str) -> bytes:
    return base64.b64decode(text, validate=True)


def open_sealed(key: bytes, sealed: dict) -> bytes:
    iv, ct, tag = b64(sealed["iv"]), b64(sealed["ct"]), b64(sealed["tag"])
    if len(iv) != IV_BYTES or len(tag) != TAG_BYTES:
        raise ValueError("malformed sealed box")
    # cryptography expects the GCM tag appended to the ciphertext; no associated data
    return AESGCM(key).decrypt(iv, ct + tag, None)


def password_key(password: str, kdf: dict) -> bytes:
    if kdf["alg"] != "scrypt":
        raise ValueError(f"unsupported KDF: {kdf['alg']}")
    n, r, p = kdf["N"], kdf["r"], kdf["p"]
    return hashlib.scrypt(
        unicodedata.normalize("NFC", password).encode("utf-8"),
        salt=b64(kdf["salt"]),
        n=n,
        r=r,
        p=p,
        maxmem=2 * 128 * n * r * p,
        dklen=KEY_BYTES,
    )


def hkdf_sha256(ikm: bytes, info: bytes, length: int) -> bytes:
    """RFC 5869 with an empty salt (equivalent to HashLen zero bytes)."""
    prk = hmac.new(b"", ikm, hashlib.sha256).digest()
    out, block = b"", b""
    for i in range(1, -(-length // 32) + 1):
        block = hmac.new(prk, block + info + bytes([i]), hashlib.sha256).digest()
        out += block
    return out[:length]


def recovery_key(text: str) -> bytes:
    clean = re.sub(r"[\s-]", "", text.upper())
    if not re.fullmatch(r"[A-Z2-7]{32}", clean):
        raise ValueError("a recovery key is 32 characters A-Z and 2-7, e.g. ABCD-EFGH-...")
    raw = base64.b32decode(clean)
    return hkdf_sha256(raw, b"zarubka-recovery", KEY_BYTES)


def read_secret(prompt: str) -> str:
    return getpass.getpass(prompt) if sys.stdin.isatty() else sys.stdin.readline().rstrip("\r\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Decrypt a Zarubka vault, backup or export to JSON.")
    parser.add_argument("file", help="vault.zrb, zarubka-backup-*.zrb or an export .zrbx")
    parser.add_argument("--recovery", action="store_true", help="unlock with the recovery key")
    args = parser.parse_args()

    with open(args.file, encoding="utf-8") as f:
        container = json.load(f)
    if container.get("version") != 1:
        print(f"unknown container version: {container.get('version')}", file=sys.stderr)
        return 2

    if args.recovery and "keyByRecovery" not in container:
        print("this file has no recovery key (exports never do)", file=sys.stderr)
        return 2

    try:
        if args.recovery:
            wrap_key = recovery_key(read_secret("Recovery key: "))
            wrapped = container["keyByRecovery"]
        else:
            wrap_key = password_key(read_secret("Password: "), container["kdf"])
            wrapped = container["keyByPassword"]
        dek = open_sealed(wrap_key, wrapped)
        plaintext = open_sealed(dek, container["data"])
    except InvalidTag:
        print("wrong password or recovery key, or the file is damaged", file=sys.stderr)
        return 1
    except (KeyError, ValueError, binascii.Error) as err:
        print(f"cannot decrypt: {err}", file=sys.stderr)
        return 2

    json.dump(json.loads(plaintext), sys.stdout, ensure_ascii=False, indent=2)
    print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
