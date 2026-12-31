#!/usr/bin/env python
"""Применяет патч graphify для case-sensitive каталогов Windows.

Зачем: в `graphify/cache.py` функция `_normalize_path()` приводит путь к
нижнему регистру (`os.path.normcase`) ради консистентности ключей кэша, но
результат используется и для обращения к файловой системе (`is_file()`,
`stat()`, `read_bytes()`). На NTFS-каталоге с включённым атрибутом
case-sensitivity (его создаёт git при `core.ignoreCase=false`, см.
`.git/config` этого репозитория) строчный путь не резолвится, поэтому
файл с заглавной буквой в имени считается отсутствующим:

    IsADirectoryError: file_hash requires a file, got: c:\\...\\k-copeland-...json

Из-за этого `graphify extract` падает, `graph.json` не появляется, чек
`graphify-ready` в hook-слое даёт FAIL, а pre-task hook (`charts-qa.js`)
бросает ошибку — запрос промта в OpenCode возвращает HTTP 500.

Патч разделяет две роли пути: нормализованная форма остаётся только ключом
кэша и salt, а все файловые операции идут по исходному написанию пути.
Изменение локальное для установленного пакета и НЕ меняет семантику git
(`core.ignoreCase=false` остаётся как есть).

Использование (из корня control-plane):

    .venv\\Scripts\\python.exe scripts\\graphify\\apply-case-sensitive-path-patch.py
    .venv\\Scripts\\python.exe scripts\\graphify\\apply-case-sensitive-path-patch.py --check

Скрипт идемпотентен: повторный запуск на уже пропатченном файле ничего
не меняет. После любого `pip install -r requirements-tools.txt` патч нужно
применить заново — установка перезаписывает site-packages.

Upstream: https://github.com/Graphify-Labs/graphify — дефект присутствовал в
0.9.94. Версия 0.9.102 содержит native fix; checker распознаёт обе допустимые
формы, чтобы повторная установка не требовала устаревший local patch.
"""

from __future__ import annotations

import argparse
import hashlib
import re
import shutil
import sys
from pathlib import Path

MARKER = "graphify-case-sensitive-paths-patch: v1"
EXPECTED_VERSION = "0.9.102"
NATIVE_FIX_FRAGMENTS = (
    "raw_path = Path(path)",
    "src = Path(_os_long_path(raw_path))",
    "root_src = Path(_os_long_path(raw_root))",
    "resolved = src.resolve()",
    "abs_key = str(_normalize_path(resolved))",
    "walked = Path(os.path.abspath(raw_path))",
    "walked_root = Path(os.path.abspath(raw_root))",
    "st = src.stat()",
    "raw = src.read_bytes()",
)

# (old, new, обязателен ли фрагмент)
REPLACEMENTS: list[tuple[str, str, bool]] = [
    (
        """    global _stat_index_dirty
    p = _normalize_path(Path(path))
    root = _normalize_path(Path(root))
    if not p.is_file():
        raise IsADirectoryError(f"file_hash requires a file, got: {p}")
""",
        """    global _stat_index_dirty
    # graphify-case-sensitive-paths-patch: v1
    # The normalized spelling is the CACHE KEY form; the original spelling is
    # what the filesystem must be asked about. On a case-sensitive directory
    # (NTFS per-directory case flag, or a case-sensitive volume) the lowercased
    # spelling does not resolve, so filesystem access keeps the original path
    # and only keys/salts use the normalized one.
    original = Path(path)
    root_original = Path(root)
    p = _normalize_path(original)
    root = _normalize_path(root_original)
    if not original.is_file():
        raise IsADirectoryError(f"file_hash requires a file, got: {original}")
""",
        True,
    ),
    (
        """    _ensure_stat_index(root, cache_root=cache_root)
    resolved = p.resolve()
    abs_key = str(resolved)
""",
        """    _ensure_stat_index(root, cache_root=cache_root)
    resolved = original.resolve()
    abs_key = str(resolved)
""",
        True,
    ),
    (
        """    resolved_root = root.resolve()
""",
        """    resolved_root = root_original.resolve()
""",
        True,
    ),
    (
        """        walked = Path(os.path.abspath(p))
        walked_root = Path(os.path.abspath(root))
""",
        """        walked = Path(os.path.abspath(original))
        walked_root = Path(os.path.abspath(root_original))
""",
        True,
    ),
    (
        """    try:
        st = p.stat()
        if _stat_sig_fresh(_stat_index.get(abs_key), st):
""",
        """    try:
        st = original.stat()
        if _stat_sig_fresh(_stat_index.get(abs_key), st):
""",
        True,
    ),
    (
        """    raw = p.read_bytes()
    content = _body_content(raw) if p.suffix.lower() == ".md" else raw
""",
        """    raw = original.read_bytes()
    content = _body_content(raw) if original.suffix.lower() == ".md" else raw
""",
        True,
    ),
    (
        """    global _stat_index_dirty
    p = _normalize_path(Path(path))
    root = _normalize_path(Path(root))
    _ensure_stat_index(root, cache_root=cache_root)
    abs_key = str(p.resolve())
    st: "os.stat_result | None" = None
    try:
        st = p.stat()
""",
        """    global _stat_index_dirty
    original = Path(path)
    p = _normalize_path(original)
    root = _normalize_path(Path(root))
    _ensure_stat_index(root, cache_root=cache_root)
    abs_key = str(original.resolve())
    st: "os.stat_result | None" = None
    try:
        st = original.stat()
""",
        True,
    ),
]


def find_cache_py(explicit: str | None) -> Path:
    if explicit:
        return Path(explicit).resolve()
    try:
        import graphify  # noqa: PLC0415

        return Path(graphify.__file__).resolve().parent / "cache.py"
    except Exception:
        pass
    root = Path(__file__).resolve().parents[2]
    for candidate in (
        root / ".venv" / "Lib" / "site-packages" / "graphify" / "cache.py",
        root / ".venv" / "lib" / "python3" / "site-packages" / "graphify" / "cache.py",
    ):
        if candidate.exists():
            return candidate
    raise SystemExit("GRAPHIFY PATCH: не найден graphify/cache.py; передайте путь через --target")


def installed_version(cache_py: Path) -> str:
    dist = cache_py.parent.parent
    for info in dist.glob("graphifyy-*.dist-info"):
        name = info.name[: -len(".dist-info")]
        match = re.match(r"^graphifyy-(?P<v>[^-]+)$", name)
        if match:
            return match.group("v")
    return "unknown"


def apply(text: str) -> tuple[str, int, list[str]]:
    problems: list[str] = []
    applied = 0
    for old, new, required in REPLACEMENTS:
        count = text.count(old)
        if count == 0:
            if required:
                problems.append("фрагмент не найден:\n" + old.strip().splitlines()[0])
            continue
        if count > 1:
            problems.append(f"фрагмент найден {count} раз, замена неоднозначна:\n" + old.strip().splitlines()[0])
            continue
        text = text.replace(old, new, 1)
        applied += 1
    return text, applied, problems


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, OSError):
            pass
    parser = argparse.ArgumentParser(description="Патч graphify для case-sensitive каталогов Windows")
    parser.add_argument("--target", help="путь к graphify/cache.py (по умолчанию — из venv проекта)")
    parser.add_argument("--check", action="store_true", help="только проверить состояние, не менять файл")
    parser.add_argument("--backup", action="store_true", help="сохранить резервную копию рядом с файлом")
    args = parser.parse_args()

    cache_py = find_cache_py(args.target)
    if not cache_py.exists():
        raise SystemExit(f"GRAPHIFY PATCH: файл не найден: {cache_py}")

    version = installed_version(cache_py)
    # Файл читается и пишется в байтах: переводы строк исходника сохраняются
    # как есть (Path.write_text на Windows перевёл бы LF в CRLF и изменил
    # файл целиком, кроме затронутых строк).
    text = cache_py.read_bytes().decode("utf-8")
    crlf = "\r\n" in text
    original = text.replace("\r\n", "\n")
    already = MARKER in original
    native_fixed = all(fragment in original for fragment in NATIVE_FIX_FRAGMENTS)

    print(f"файл:      {cache_py}")
    print(f"версия:    graphifyy {version}")
    print(f"sha256:    {hashlib.sha256(original.encode('utf-8')).hexdigest()[:16]}")
    state = 'пропатчен' if already else 'исправлено upstream' if native_fixed else 'без патча'
    print(f"состояние: {state}")
    print(f"переводы:  {'CRLF' if crlf else 'LF'}")

    if version != EXPECTED_VERSION:
        print(f"ВНИМАНИЕ: ожидалась версия {EXPECTED_VERSION}, установлена {version}; проверьте патч вручную")

    if args.check:
        if native_fixed:
            print("РЕЗУЛЬТАТ: исправлено upstream; legacy-патч не требуется")
            return 0
        if not already:
            print("РЕЗУЛЬТАТ: требуется применить патч")
            return 1
        print("РЕЗУЛЬТАТ: патч применён")
        return 0

    if already:
        print("РЕЗУЛЬТАТ: патч уже применён, изменений не требуется")
        return 0
    if native_fixed:
        print("РЕЗУЛЬТАТ: исправлено upstream; legacy-патч не применяется")
        return 0

    patched, applied, problems = apply(original)
    if problems:
        print("РЕЗУЛЬТАТ: патч НЕ применён, исходный файл не изменён")
        for problem in problems:
            print(f"  - {problem}")
        return 2
    if applied != len(REPLACEMENTS):
        print(f"РЕЗУЛЬТАТ: применено {applied} из {len(REPLACEMENTS)} правок; файл не изменён")
        return 2

    if args.backup:
        shutil.copy2(cache_py, cache_py.with_suffix(".py.bak"))

    compile(patched, str(cache_py), "exec")
    out = patched.replace("\n", "\r\n") if crlf else patched
    cache_py.write_bytes(out.encode("utf-8"))
    print(f"РЕЗУЛЬТАТ: применено правок {applied}; файл перезаписан и проверен компиляцией")
    return 0


if __name__ == "__main__":
    sys.exit(main())
