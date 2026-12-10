"""Извлечение текста ТЗ в plain-text для проверки соответствия реализации."""
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

SRC = r"D:\Programs\OSPanel\home\Phyto\docs\ТЗ_ФитоСинергия.docx"
OUT = r"D:\Programs\OSPanel\home\Phyto\docs\_tz_text.txt"

doc = Document(SRC)
lines: list[str] = []


def iter_block_items(parent):
    """Обход параграфов и таблиц в исходном порядке документа."""
    from docx.oxml.ns import qn

    body = parent.element.body
    for child in body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, parent)
        elif child.tag == qn("w:tbl"):
            yield Table(child, parent)


for block in iter_block_items(doc):
    if isinstance(block, Paragraph):
        text = block.text.strip()
        if not text:
            continue
        style = block.style.name if block.style is not None else ""
        prefix = ""
        if style.lower().startswith("heading"):
            level = style[-1] if style[-1].isdigit() else "1"
            prefix = "#" * int(level) + " "
        lines.append(prefix + text)
    else:
        lines.append("[TABLE]")
        for row in block.rows:
            cells = [c.text.strip().replace("\n", " ") for c in row.cells]
            lines.append(" | ".join(cells))
        lines.append("[/TABLE]")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

print(f"Строк записано: {len(lines)}")
