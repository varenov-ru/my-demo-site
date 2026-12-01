#!/usr/bin/env python3
"""
Собирает папку dist/ — только то, что уходит на хостинг.

    python3 tools/pack_site.py

Перед упаковкой сам вызывает tools/build.py, чтобы index.html и
leadmagnet.html были свежими.

На хостинг попадают только статические файлы сайта: страницы, ассеты,
robots.txt, sitemap.xml. Всё остальное (content/, tools/, *.md) остаётся
локально — исходники, документация и шаблоны в публичный доступ не уходят.
"""

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
CONTENT = ROOT / "content" / "content.json"

PAGES = [
    "index.html",
    "leadmagnet.html",
    "privacy.html",
    "consent.html",
    "robots.txt",
    "sitemap.xml",
]
DIRS = ["assets"]

# В этих файлах домен подставляется на этапе упаковки (build.py их не трогает).
DOMAIN_FILES = ["robots.txt", "sitemap.xml"]


def real_domain() -> str:
    try:
        data = json.loads(CONTENT.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return ""
    value = (data.get("meta") or {}).get("domain") or ""
    return value if value and not value.startswith("{{") else ""


def main() -> int:
    build = ROOT / "tools" / "build.py"
    if build.exists():
        res = subprocess.run([sys.executable, str(build)], cwd=ROOT)
        if res.returncode != 0:
            print("сборка упала — упаковка отменена", file=sys.stderr)
            return res.returncode

    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()

    for name in PAGES:
        src = ROOT / name
        if not src.exists():
            print(f"нет файла: {name}", file=sys.stderr)
            return 1
        shutil.copy2(src, DIST / name)

    domain = real_domain()
    if domain:
        for name in DOMAIN_FILES:
            path = DIST / name
            path.write_text(
                path.read_text(encoding="utf-8").replace("{{DOMAIN}}", domain),
                encoding="utf-8",
            )

    for name in DIRS:
        src = ROOT / name
        if not src.exists():
            print(f"нет папки: {name}", file=sys.stderr)
            return 1
        shutil.copytree(src, DIST / name)

    total = sum(f.stat().st_size for f in DIST.rglob("*") if f.is_file())
    files = sum(1 for f in DIST.rglob("*") if f.is_file())
    print(f"ok  dist/  {files} файлов, {total / 1024:.0f} КБ")

    leftovers = sorted({p.name for p in DIST.rglob("*") if p.suffix in {".md", ".json", ".py"}})
    if leftovers:
        print("внимание, в dist попали лишние файлы:", ", ".join(leftovers), file=sys.stderr)
        return 1

    markers = sorted(
        {
            f"{p.name}: {m}"
            for p in DIST.rglob("*")
            if p.is_file() and p.suffix in {".html", ".txt", ".xml"}
            for m in re.findall(r"\{\{[A-Z_]+\}\}", p.read_text(encoding="utf-8", errors="ignore"))
        }
    )
    if markers:
        print("не заменены маркеры (страница ещё не готова к бою):", file=sys.stderr)
        for item in markers:
            print("  " + item, file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
