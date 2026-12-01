#!/usr/bin/env python3
"""
Сборка статических страниц из content/content.json.

    python3 tools/build.py

Читает:
    content/content.json
    tools/index.template.html
    tools/leadmagnet.template.html

Пишет:
    index.html
    leadmagnet.html

Правила шаблона:
    {{path.to.value}}            — подставить значение из JSON
    <!--each:path.to.list-->     — повторить блок для каждого элемента
        {{.field}} / {{.0}}      — поле элемента (объект или массив)
    <!--/each-->
Неизвестные пути (например {{РАЙОН_МЕТРО}}) остаются в тексте как есть:
это маркеры для мастера, их список — в TODO_REPLACE.md.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "content" / "content.json"
TPL_PATH = ROOT / "tools" / "index.template.html"
LEAD_TPL_PATH = ROOT / "tools" / "leadmagnet.template.html"

EACH_RE = re.compile(
    r"<!--each:([\w.]+)-->(?:(?!<!--each:).)*?<!--/each-->", re.S
)


def get_path(obj, path):
    cur = obj
    for part in path.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        elif isinstance(cur, (list, tuple)) and part.isdigit() and int(part) < len(cur):
            cur = cur[int(part)]
        else:
            return None
    return cur


def render(text, data):
    # 1. Повторяющиеся блоки: сначала внутренние, затем внешние.
    while True:
        match = EACH_RE.search(text)
        if not match:
            break
        items = get_path(data, match.group(1))
        if not isinstance(items, list):
            items = []
        chunk = []

        for item in items:
            block = match.group(0)
            block = re.sub(
                r"<!--each:[\w.]+-->|<!--/each-->", "", block, count=0
            )
            if isinstance(item, dict):
                block = re.sub(
                    r"\{\{\.([\w]+)\}\}",
                    lambda m, it=item: str(it.get(m.group(1), m.group(0))),
                    block,
                )
            elif isinstance(item, (list, tuple)):
                block = re.sub(
                    r"\{\{\.(\d+)\}\}",
                    lambda m, it=item: str(it[int(m.group(1))])
                    if int(m.group(1)) < len(it)
                    else m.group(0),
                    block,
                )
            else:
                block = block.replace("{{.}}", str(item))
            chunk.append(block)
        text = text[: match.start()] + "".join(chunk) + text[match.end():]

    # 2. Обычные {{path}} — только если путь есть в JSON.
    def sub(match):
        value = get_path(data, match.group(1))
        if value is None or isinstance(value, (dict, list)):
            return match.group(0)
        return str(value)

    text = re.sub(r"\{\{([A-Za-z0-9_.]+)\}\}", sub, text)
    return text


def faq_jsonld(data):
    items = []
    for item in data["faq"]["items"]:
        items.append(
            "{\n"
            '  "@type": "Question",\n'
            f'  "name": {json.dumps(item["q"], ensure_ascii=False)},\n'
            '  "acceptedAnswer": {\n'
            '    "@type": "Answer",\n'
            f'    "text": {json.dumps(item["a"], ensure_ascii=False)}\n'
            "  }\n"
            "}"
        )
    body = ",\n".join(items)
    return (
        '<script type="application/ld+json">\n'
        "{\n"
        '  "@context": "https://schema.org",\n'
        '  "@type": "FAQPage",\n'
        '  "mainEntity": [\n' + body + "\n  ]\n"
        "}\n"
        "</script>"
    )


def site_data(data):
    payload = {
        "quiz": data["quiz"],
        "heroes": data["heroes"],
        "forms": data["forms"],
        "analytics": data["analytics"],
        "tokens": {
            "telegram": data["tokens"]["telegram"],
            "max": data["tokens"]["max"],
            "whatsapp": data["tokens"].get("whatsapp", ""),
            "phone": data["tokens"]["phone"],
            "replyTime": data["tokens"]["replyTime"],
            "district": data["tokens"]["district"],
            "nextSlot": data["tokens"]["nextSlot"],
        },
    }
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def build_page(template_path, out_path, data, extra=None):
    tpl = template_path.read_text(encoding="utf-8")
    html = render(tpl, data)
    if extra:
        for key, value in extra.items():
            html = html.replace(key, value)
    out_path.write_text(html, encoding="utf-8")
    return out_path


def main():
    if not JSON_PATH.exists():
        sys.exit(f"Нет файла {JSON_PATH}")
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))

    page = build_page(
        TPL_PATH,
        ROOT / "index.html",
        data,
        {
            "<!--JSONLD_FAQ-->": faq_jsonld(data),
            "<!--SITE_DATA-->": site_data(data),
        },
    )
    print(f"ok  {page.relative_to(ROOT)}")

    if LEAD_TPL_PATH.exists():
        lead = build_page(LEAD_TPL_PATH, ROOT / "leadmagnet.html", data)
        print(f"ok  {lead.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
