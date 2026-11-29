"""Persistent, owner-scoped workspace storage and authentication."""
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(os.environ.get("FINSAHAYAK_DATA_DIR", "private-data")).resolve()
ROOT.mkdir(parents=True, exist_ok=True)


@contextmanager
def database():
    connection = sqlite3.connect(ROOT / "workspace.sqlite3", timeout=30)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("BEGIN IMMEDIATE")
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


with database() as db:
    db.executescript("""
        CREATE TABLE IF NOT EXISTS accounts (
            id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
            password TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id),
            expires REAL NOT NULL
        );
        CREATE TABLE IF NOT EXISTS cases (
            id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id),
            data TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS attempts (
            identity TEXT PRIMARY KEY, count INTEGER NOT NULL, started REAL NOT NULL
        );
    """)


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return salt + ":" + digest.hex()


def password_matches(password, stored):
    return hmac.compare_digest(password_hash(password, stored.split(":")[0]), stored)


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def save_case(db, owner, case):
    db.execute("UPDATE cases SET data=? WHERE id=? AND owner=?",
               (json.dumps(case), case["id"], owner))
