#!/usr/bin/env python3
"""Read-only intake of a Bitrix24 task chat into .reports/bitrix-context.

The script uses a dedicated persistent browser profile. Authentication happens
once with --login; subsequent runs reuse the profile. It never prints cookies
or session values.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

from playwright.sync_api import BrowserContext, Page, sync_playwright


DEFAULT_PORTAL = "https://tracker.example.internal"
DEFAULT_PROFILE = Path(__file__).resolve().parents[2] / ".reports" / "bitrix-session"
DEFAULT_OUT = Path(__file__).resolve().parents[2] / ".reports" / "bitrix-context"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def safe_name(value: str, fallback: str = "attachment") -> str:
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", value).strip("._")
    return name[:120] or fallback


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def as_list(value: Any) -> list[Any]:
    if isinstance(value, dict):
        return list(value.values())
    if isinstance(value, list):
        return value
    return []


def as_map(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return {str(key): item for key, item in value.items()}
    if isinstance(value, list):
        return {
            str(item.get("id")): item
            for item in value
            if isinstance(item, dict) and item.get("id") is not None
        }
    return {}


def unwrap(data: Any) -> dict[str, Any]:
    if isinstance(data, dict) and isinstance(data.get("result"), dict):
        return data["result"]
    return data if isinstance(data, dict) else {}


def page_is_authenticated(page: Page) -> bool:
    try:
        return bool(
            page.evaluate(
                """async () => {
                    try {
                        if (typeof BX === 'undefined' || typeof BX.rest === 'undefined') return false;
                        const userId = BX.message('USER_ID');
                        if (userId && Number(userId) > 0) return true;
                        const response = await BX.rest.callMethod('user.current');
                        return Boolean(response && (!response.error || !response.error()));
                    } catch (e) {
                        return false;
                    }
                }"""
            )
        )
    except Exception:
        return False


def login_if_needed(page: Page, portal: str, wait_seconds: int) -> None:
    page.goto(portal, wait_until="domcontentloaded", timeout=120_000)
    if page_is_authenticated(page):
        print("Bitrix session is already authenticated.", flush=True)
        return
    print(
        "Bitrix login required. Log in in the opened browser window; "
        f"waiting up to {wait_seconds} seconds.",
        flush=True,
    )
    deadline = time.time() + wait_seconds
    while time.time() < deadline:
        page.wait_for_timeout(2000)
        if page_is_authenticated(page):
            print("Bitrix login completed.", flush=True)
            return
    raise RuntimeError("Bitrix login was not completed before the timeout")


def call_rest(page: Page, dialog_id: str, last_id: int, limit: int) -> dict[str, Any]:
    script = """
    async ({dialogId, lastId, limit}) => {
        const chatId = Number(String(dialogId).replace(/^chat/, ''));
        const attempts = [
            ['im.dialog.messages.get', {DIALOG_ID: dialogId, LAST_ID: lastId, LIMIT: limit}],
            ['im.v2.Chat.Message.list', {chatId: chatId, lastId: lastId, limit: limit}],
            ['im.v2.Chat.Message.list', {dialogId: dialogId, lastId: lastId, limit: limit}],
            ['im.v2.Chat.Message.list', {chat_id: chatId, last_id: lastId, limit: limit}],
            ['im.v2.Chat.Message.list', {dialog_id: dialogId, last_id: lastId, limit: limit}],
        ];
        const errors = [];
        for (const [method, params] of attempts) {
            try {
                const response = await BX.rest.callMethod(method, params);
                if (response && typeof response.error === 'function' && response.error()) {
                    const error = response.error();
                    throw new Error(JSON.stringify(error));
                }
                const data = response && typeof response.data === 'function'
                    ? response.data()
                    : response;
                return {method, data};
            } catch (error) {
                errors.push(`${method} ${JSON.stringify(params)}: ${error && error.message ? error.message : JSON.stringify(error)}`);
            }
        }
        throw new Error(errors.join(' | '));
    }
    """
    result = page.evaluate(script, {"dialogId": dialog_id, "lastId": last_id, "limit": limit})
    if not isinstance(result, dict) or "data" not in result:
        raise RuntimeError("Bitrix REST returned an unexpected response")
    return result


def normalize_messages(payload: dict[str, Any]) -> tuple[list[dict[str, Any]], dict[str, Any], dict[str, Any]]:
    data = unwrap(payload)
    messages = as_list(data.get("messages"))
    users = as_map(data.get("users"))
    files = as_map(data.get("files"))
    return messages, users, files


def message_text(message: dict[str, Any]) -> str:
    for key in ("text", "textOriginal", "message"):
        value = message.get(key)
        if isinstance(value, str) and value.strip():
            return value
    return ""


def message_author(message: dict[str, Any], users: dict[str, Any]) -> str | None:
    author_id = message.get("authorId") or message.get("author_id")
    user = users.get(str(author_id)) if author_id is not None else None
    if isinstance(user, dict):
        name = user.get("name") or user.get("displayName")
        if name:
            return str(name)
    return str(author_id) if author_id is not None else None


def message_file_ids(message: dict[str, Any]) -> list[str]:
    result: list[str] = []
    params = message.get("params")
    if isinstance(params, dict):
        for key in ("FILE_ID", "fileId", "FILES"):
            value = params.get(key)
            if isinstance(value, list):
                result.extend(str(item) for item in value)
            elif value is not None:
                result.append(str(value))
    for key in ("fileId", "fileIds"):
        value = message.get(key)
        if isinstance(value, list):
            result.extend(str(item) for item in value)
        elif value is not None:
            result.append(str(value))
    return list(dict.fromkeys(result))


def file_url(file_info: dict[str, Any], portal: str) -> str | None:
    for key in ("urlDownload", "urlShow", "downloadUrl", "download_url", "url", "link"):
        value = file_info.get(key)
        if isinstance(value, str) and value:
            return urljoin(portal + "/", value)
    return None


def download_attachment(
    context: BrowserContext, url: str, target: Path
) -> dict[str, Any]:
    response = context.request.get(url, timeout=120_000)
    if not response.ok:
        return {"download_status": "HTTP_ERROR", "http_status": response.status}
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(response.body())
    return {
        "download_status": "DOWNLOADED",
        "http_status": response.status,
        "sha256": sha256_file(target),
        "bytes": target.stat().st_size,
        "path": str(target),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only Bitrix task chat intake")
    parser.add_argument("--portal", default=DEFAULT_PORTAL)
    parser.add_argument("--task", default="28554")
    parser.add_argument("--dialog", default="chat39184")
    parser.add_argument("--messages", default="", help="Comma-separated message IDs")
    parser.add_argument("--last-id", type=int, default=0)
    parser.add_argument("--limit", type=int, default=50)
    parser.add_argument("--profile", type=Path, default=DEFAULT_PROFILE)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--login", action="store_true")
    parser.add_argument("--wait-seconds", type=int, default=600)
    parser.add_argument("--headless", action="store_true")
    parser.add_argument("--raw", action="store_true", help="Save the raw REST payload for diagnosis")
    args = parser.parse_args()

    target_ids = {item.strip() for item in args.messages.split(",") if item.strip()}
    last_id = args.last_id or (max((int(item) for item in target_ids), default=0) + 1)
    if last_id <= 0:
        raise SystemExit("Specify --last-id or --messages")

    args.profile.mkdir(parents=True, exist_ok=True)
    task_out = args.out / args.task
    task_out.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as playwright:
        context = playwright.chromium.launch_persistent_context(
            str(args.profile),
            channel="msedge",
            headless=False if args.login else args.headless,
            viewport={"width": 1440, "height": 900},
        )
        try:
            page = context.pages[0] if context.pages else context.new_page()
            if args.login:
                login_if_needed(page, args.portal, args.wait_seconds)
            else:
                page.goto(args.portal, wait_until="domcontentloaded", timeout=120_000)
                if not page_is_authenticated(page):
                    raise RuntimeError(
                        "Bitrix session is not authenticated. Run once with --login."
                    )

            page.goto(
                f"{args.portal}/online/?IM_TASK={args.dialog}&IM_MESSAGE={max(last_id - 1, 1)}",
                wait_until="domcontentloaded",
                timeout=120_000,
            )
            page.wait_for_timeout(3000)
            response = call_rest(page, args.dialog, last_id, args.limit)
            if args.raw:
                raw_path = task_out / f"raw-{args.task}-{last_id}.json"
                raw_path.write_text(
                    json.dumps(response, ensure_ascii=False, indent=2) + "\n",
                    encoding="utf-8",
                )
                print(json.dumps({"raw": str(raw_path)}, ensure_ascii=False))
            messages, users, files = normalize_messages(response["data"])
            messages.sort(key=lambda item: int(item.get("id") or 0))
            selected = [
                item for item in messages if not target_ids or str(item.get("id")) in target_ids
            ]
            if target_ids and not selected:
                raise RuntimeError(
                    f"Messages not found: {sorted(target_ids)}; returned IDs: "
                    f"{[item.get('id') for item in messages]}"
                )

            normalized: list[dict[str, Any]] = []
            for message in selected:
                message_id = str(message.get("id"))
                attachments = []
                for file_id in message_file_ids(message):
                    info = files.get(file_id) or files.get(str(file_id)) or {}
                    if not isinstance(info, dict):
                        info = {}
                    name = str(info.get("name") or info.get("fileName") or f"file-{file_id}")
                    url = file_url(info, args.portal)
                    record: dict[str, Any] = {
                        "id": file_id,
                        "name": name,
                        "size": info.get("size") or info.get("bytes"),
                        "download_url": url,
                    }
                    if url:
                        destination = task_out / "attachments" / message_id / safe_name(name, f"file-{file_id}")
                        record.update(download_attachment(context, url, destination))
                    else:
                        record["download_status"] = "NO_URL"
                    attachments.append(record)
                normalized.append(
                    {
                        "id": message_id,
                        "date": message.get("date"),
                        "author": message_author(message, users),
                        "text": message_text(message),
                        "attachments": attachments,
                    }
                )

            result = {
                "schema_version": 1,
                "task_id": args.task,
                "portal": args.portal,
                "dialog_id": args.dialog,
                "retrieved_at": utc_now(),
                "method": response["method"],
                "requested_message_ids": sorted(target_ids),
                "messages": normalized,
            }
            output_path = task_out / f"messages-{args.task}-{last_id}.json"
            output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print(json.dumps({"output": str(output_path), "messages": len(normalized)}, ensure_ascii=False))
            return 0
        finally:
            context.close()


if __name__ == "__main__":
    sys.exit(main())
