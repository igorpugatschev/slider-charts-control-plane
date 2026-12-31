#!/usr/bin/env python3
"""Lightweight QA memory store for Slider AI QA process.

The store is intentionally simple: JSONL records in
docs/slider-ai/api-tests/qa/memory/entries.jsonl plus Markdown files for
human-readable stable memory. It is a
low-resource QA memory layer for rules, scenarios, decisions, known issues, and
reusable QA observations.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_STORE = ROOT / "docs" / "slider-ai" / "api-tests" / "qa" / "memory" / "entries.jsonl"

ALLOWED_TYPES = {"atom", "scenario", "decision", "persona", "known_issue", "workflow"}

SECRET_PATTERNS = [
    (re.compile(r"Bearer\s+[A-Za-z0-9._-]+", re.I), "Bearer <redacted>"),
    (re.compile(r"eyJ[A-Za-z0-9._-]+"), "<jwt>"),
    (re.compile(r"([?&](?:token|password|cookie|authorization)=)[^&\s]+", re.I), r"\1<redacted>"),
    (re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"), "<email>"),
]

TOKEN_RE = re.compile(r"[A-Za-zА-Яа-я0-9_/-]{2,}")


@dataclass(frozen=True)
class Entry:
    entry_id: str
    entry_type: str
    title: str
    body: str
    tags: list[str]
    source: str
    created_at: str

    @classmethod
    def from_dict(cls, data: dict) -> "Entry":
        return cls(
            entry_id=str(data.get("id", "")),
            entry_type=str(data.get("type", "")),
            title=str(data.get("title", "")),
            body=str(data.get("body", "")),
            tags=[str(tag) for tag in data.get("tags", [])],
            source=str(data.get("source", "")),
            created_at=str(data.get("created_at", "")),
        )

    def to_dict(self) -> dict:
        return {
            "id": self.entry_id,
            "type": self.entry_type,
            "title": self.title,
            "body": self.body,
            "tags": self.tags,
            "source": self.source,
            "created_at": self.created_at,
        }


def redact(value: str) -> str:
    redacted = value
    for pattern, replacement in SECRET_PATTERNS:
        redacted = pattern.sub(replacement, redacted)
    return redacted


def tokenize(value: str) -> set[str]:
    return {token.lower() for token in TOKEN_RE.findall(value)}


def normalize_tags(raw: str | None) -> list[str]:
    if not raw:
        return []
    return sorted({tag.strip().lower() for tag in raw.split(",") if tag.strip()})


def read_body(args: argparse.Namespace) -> str:
    if args.body_file:
        return Path(args.body_file).read_text(encoding="utf-8")
    if args.body:
        return args.body
    if not sys.stdin.isatty():
        return sys.stdin.read()
    raise SystemExit("Provide --body, --body-file, or stdin.")


def load_entries(store: Path) -> list[Entry]:
    if not store.exists():
        return []
    entries: list[Entry] = []
    for line in store.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        entries.append(Entry.from_dict(json.loads(line)))
    return entries


def write_entries(store: Path, entries: Iterable[Entry]) -> None:
    store.parent.mkdir(parents=True, exist_ok=True)
    lines = [json.dumps(entry.to_dict(), ensure_ascii=False, sort_keys=True) for entry in entries]
    store.write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")


def next_id(entries: list[Entry], entry_type: str) -> str:
    today = datetime.now(timezone.utc).strftime("%Y%m%d")
    prefix = f"{entry_type}-{today}-"
    max_num = 0
    for entry in entries:
        if entry.entry_id.startswith(prefix):
            try:
                max_num = max(max_num, int(entry.entry_id.rsplit("-", 1)[1]))
            except ValueError:
                continue
    return f"{prefix}{max_num + 1:03d}"


def score_entry(entry: Entry, query_tokens: set[str]) -> int:
    haystack = tokenize(" ".join([entry.title, entry.body, " ".join(entry.tags), entry.entry_type]))
    overlap = query_tokens & haystack
    tag_bonus = len(query_tokens & set(entry.tags)) * 3
    title_bonus = len(query_tokens & tokenize(entry.title)) * 2
    return len(overlap) + tag_bonus + title_bonus


def add_entry(args: argparse.Namespace) -> int:
    store = Path(args.store)
    entries = load_entries(store)
    entry_type = args.type
    if entry_type not in ALLOWED_TYPES:
        raise SystemExit(f"Unsupported type: {entry_type}. Allowed: {', '.join(sorted(ALLOWED_TYPES))}")

    body = redact(read_body(args).strip())
    title = redact(args.title.strip())
    source = redact((args.source or "").strip())
    if not title or not body:
        raise SystemExit("Both --title and body are required.")

    entry = Entry(
        entry_id=next_id(entries, entry_type),
        entry_type=entry_type,
        title=title,
        body=body,
        tags=normalize_tags(args.tags),
        source=source,
        created_at=datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
    )
    entries.append(entry)
    write_entries(store, entries)
    print(f"Added {entry.entry_id}: {entry.title}")
    return 0


def search_entries(args: argparse.Namespace) -> int:
    entries = load_entries(Path(args.store))
    query_tokens = tokenize(args.query)
    if not query_tokens:
        raise SystemExit("Search query is empty.")

    scored = [(score_entry(entry, query_tokens), entry) for entry in entries]
    ranked = [(score, entry) for score, entry in scored if score > 0]
    ranked.sort(key=lambda item: (-item[0], item[1].created_at, item[1].entry_id))

    if args.format == "json":
        payload = [entry.to_dict() | {"score": score} for score, entry in ranked[: args.limit]]
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 0

    if not ranked:
        print("No matching QA memory entries.")
        return 0

    for score, entry in ranked[: args.limit]:
        print(f"## {entry.entry_id} [{entry.entry_type}] score={score}")
        print(f"Title: {entry.title}")
        if entry.tags:
            print(f"Tags: {', '.join(entry.tags)}")
        if entry.source:
            print(f"Source: {entry.source}")
        print(f"Created: {entry.created_at}")
        print(entry.body.strip())
        print()
    return 0


def context_entries(args: argparse.Namespace) -> int:
    entries = load_entries(Path(args.store))
    query_tokens = tokenize(args.query)
    ranked = [(score_entry(entry, query_tokens), entry) for entry in entries]
    ranked = [(score, entry) for score, entry in ranked if score > 0]
    ranked.sort(key=lambda item: (-item[0], item[1].created_at, item[1].entry_id))

    print("# QA Memory Context")
    print()
    if not ranked:
        print("- No matching entries.")
        return 0

    for score, entry in ranked[: args.limit]:
        body = " ".join(entry.body.split())
        if len(body) > args.max_chars:
            body = body[: args.max_chars - 3].rstrip() + "..."
        tags = f" tags={','.join(entry.tags)}" if entry.tags else ""
        print(f"- `{entry.entry_id}` [{entry.entry_type}] score={score}{tags}: {entry.title} — {body}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Slider AI QA memory helper")
    parser.add_argument("--store", default=str(DEFAULT_STORE), help="Path to JSONL memory store")

    subparsers = parser.add_subparsers(dest="command", required=True)

    add_parser = subparsers.add_parser("add", help="Add a sanitized memory entry")
    add_parser.add_argument("--type", required=True, choices=sorted(ALLOWED_TYPES))
    add_parser.add_argument("--title", required=True)
    add_parser.add_argument("--tags", default="")
    add_parser.add_argument("--source", default="")
    add_parser.add_argument("--body")
    add_parser.add_argument("--body-file")
    add_parser.set_defaults(func=add_entry)

    search_parser = subparsers.add_parser("search", help="Search memory entries")
    search_parser.add_argument("query")
    search_parser.add_argument("--limit", type=int, default=5)
    search_parser.add_argument("--format", choices=["markdown", "json"], default="markdown")
    search_parser.set_defaults(func=search_entries)

    context_parser = subparsers.add_parser("context", help="Print compact context bullets")
    context_parser.add_argument("query")
    context_parser.add_argument("--limit", type=int, default=5)
    context_parser.add_argument("--max-chars", type=int, default=320)
    context_parser.set_defaults(func=context_entries)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
