"""Check staged sources and, optionally, all reachable Git blobs."""
import argparse
import re
import subprocess
from pathlib import PurePosixPath

RULES = (
    ("bearer token", re.compile(rb"(?i)bearer[ \t]+[A-Za-z0-9._~+/-]{25,}")),
    ("JWT", re.compile(rb"eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}")),
    ("Google Sheet identifier", re.compile(rb"docs\.google\.com/spreadsheets/d/[A-Za-z0-9_-]{25,}")),
    ("GitHub token", re.compile(rb"(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{25,}")),
    ("private key", re.compile(rb"-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----")),
)
PRIVATE_DIRS = {"private", "exports"}
PRIVATE_EXTENSIONS = {".xls", ".xlsx", ".csv", ".db", ".sqlite", ".zip"}


def findings(path, data):
    name = PurePosixPath(path)
    if (
        PRIVATE_DIRS.intersection(name.parts)
        or (name.name.startswith(".env") and name.name != ".env.example")
        or name.suffix.lower() in PRIVATE_EXTENSIONS
    ):
        yield "private file type or path"
    for label, pattern in RULES:
        if pattern.search(data):
            yield label


def git(*args):
    return subprocess.check_output(("git", *args))


def staged_blobs():
    for path in git("ls-files", "-z").decode().split("\0"):
        if path:
            yield path, git("show", ":" + path)


def historical_blobs():
    seen = set()
    for commit in git("rev-list", "--all", "HEAD").decode().splitlines():
        for entry in git("ls-tree", "-r", "-z", commit).decode().split("\0"):
            if not entry:
                continue
            metadata, path = entry.split("\t", 1)
            _, kind, sha = metadata.split()
            if kind == "blob" and (path, sha) not in seen:
                seen.add((path, sha))
                yield path, git("cat-file", "blob", sha)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", action="store_true")
    args = parser.parse_args()
    checks = [(path, label) for path, data in staged_blobs() for label in findings(path, data)]
    if args.history:
        checks.extend((path, label) for path, data in historical_blobs() for label in findings(path, data))
    for path, label in sorted(set(checks)):
        print(f"{path}: {label}")
    if not checks:
        print("Publication scan passed")
    return int(bool(checks))


if __name__ == "__main__":
    raise SystemExit(main())
