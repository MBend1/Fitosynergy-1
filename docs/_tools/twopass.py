"""
Сборка документа в два прохода с готовым оглавлением.

Проблема: номера страниц заголовков неизвестны до вёрстки. Решение:
  1) собрать документ с пустым оглавлением нужного объёма;
  2) отрендерить его в PDF и найти страницу каждого заголовка;
  3) собрать заново, подставив найденные номера.

Так оглавление выглядит как в образце (отточие + номер) и не требует
обновления полей в Word.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

NODE = r"D:\Programs\Deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe"
CLI = (
    r"D:\Programs\Deepseek\resources\app.asar.unpacked\dsh\node_modules"
    r"\@deepseek-ai\libreoffice-kit\lib\cli.js"
)


def render_text(docx: Path, workdir: Path) -> list[str]:
    """Текст страниц документа: список строк, по элементу на страницу."""
    out = workdir / "text"
    out.mkdir(parents=True, exist_ok=True)
    pdf = out / (docx.stem + ".pdf")
    cmd = [
        NODE,
        CLI,
        "convert",
        "--input",
        str(docx),
        "--output",
        str(pdf),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not pdf.exists():
        raise RuntimeError(f"конвертация не удалась: {res.stderr[:400]}")

    from pypdf import PdfReader

    reader = PdfReader(str(pdf))
    pages = []
    for page in reader.pages:
        pages.append(page.extract_text() or "")
    return pages


def find_page_numbers(pages: list[str], headings: list[str]) -> dict[str, int]:
    """Номер страницы каждого заголовка (1-based).

    Два условия, без которых номера в содержании расходятся с текстом:

    1. Совпадение ищется по строке целиком, а не по вхождению подстроки.
       Иначе заголовок «Практическая значимость» из заключения совпадал бы
       с подразделом введения «Практическая значимость и состав работы»
       и указывал чужую страницу.

    2. Поиск идёт последовательно: следующий заголовок ищется не раньше
       страницы предыдущего. Заголовки в документе идут по порядку, поэтому
       так исключаются совпадения с более ранними упоминаниями в тексте —
       например, «проектирование базы данных» встречается во введении
       строчными буквами задолго до самого раздела.
    """
    norm = lambda s: re.sub(r"\s+", " ", s).strip().lower()

    page_lines = [[norm(line) for line in page.split("\n") if line.strip()]
                  for page in pages]

    result: dict[str, int] = {}
    start = 0
    for h in headings:
        needle = norm(h)
        found = None

        # сначала точное совпадение со строкой-заголовком
        for i in range(start, len(page_lines)):
            if needle in page_lines[i]:
                found = i
                break

        # если заголовок перенёсся на две строки — ищем по вхождению,
        # но только начиная с найденной позиции
        if found is None:
            for i in range(start, len(page_lines)):
                if any(needle in line for line in page_lines[i]):
                    found = i
                    break

        if found is not None:
            result[h] = found + 1
            start = found

    return result
