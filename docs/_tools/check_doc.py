"""Проверка собранного DOCX: структура, форматирование, объём."""
import sys
from pathlib import Path

from docx import Document
from docx.shared import Pt

path = Path(sys.argv[1])
doc = Document(str(path))

paras = [p for p in doc.paragraphs if p.text.strip()]
sections = doc.sections[0]

print(f"Файл: {path.name}")
print(f"Абзацев с текстом: {len(paras)}, таблиц: {len(doc.tables)}")
print(f"Поля (см): L={sections.left_margin.cm:.1f} R={sections.right_margin.cm:.1f} "
      f"T={sections.top_margin.cm:.1f} B={sections.bottom_margin.cm:.1f}")
print(f"Страница (см): {sections.page_width.cm:.1f} x {sections.page_height.cm:.1f}")

normal = doc.styles["Normal"]
print(f"Шрифт Normal: {normal.font.name} {normal.font.size.pt}pt, "
      f"интервал {normal.paragraph_format.line_spacing}")

print("\n--- Структура ---")
for p in paras:
    st = p.style.name
    if st in ("Heading 1", "Heading 2"):
        level = "  " if st == "Heading 2" else ""
        print(f"{level}{p.text}")
    if p.text.startswith("Рисунок"):
        pass

figs = [p.text for p in paras if p.text.startswith("Рисунок")]
tabs = [p.text for p in paras if p.text.startswith("Таблица")]
print(f"\nРисунков: {len(figs)}, таблиц: {len(tabs)}")
for t in tabs:
    print(f"  {t[:80]}")

# оценка объёма: символов в тексте
chars = sum(len(p.text) for p in paras)
print(f"\nСимволов текста: {chars}")
print(f"Примерно страниц (1800 симв./стр. при интервале 1,5): {chars // 1800}")
