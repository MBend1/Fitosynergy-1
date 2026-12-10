"""
Извлечение текста из учебных материалов и ГОСТов в текстовые файлы,
чтобы прочитать их и написать курсовую строго по требованиям.
"""
import re
import sys
from pathlib import Path

SRC = Path(r"C:\Users\PC\Desktop\Новая папка (4)")
OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\_refs")
OUT.mkdir(parents=True, exist_ok=True)


def docx_text(path: Path) -> str:
    from docx import Document
    from docx.table import Table
    from docx.text.paragraph import Paragraph
    from docx.oxml.ns import qn

    doc = Document(str(path))
    lines: list[str] = []

    def iter_blocks(parent):
        for child in parent.element.body.iterchildren():
            if child.tag == qn("w:p"):
                yield Paragraph(child, parent)
            elif child.tag == qn("w:tbl"):
                yield Table(child, parent)

    for block in iter_blocks(doc):
        if isinstance(block, Paragraph):
            t = block.text.strip()
            if t:
                style = block.style.name if block.style is not None else ""
                prefix = ""
                m = re.match(r"(?:Heading|Заголовок)\s*(\d+)", style, re.I)
                if m:
                    prefix = "#" * min(int(m.group(1)), 6) + " "
                lines.append(prefix + t)
        else:
            lines.append("[ТАБЛИЦА]")
            for row in block.rows:
                cells = [c.text.strip().replace("\n", " ") for c in row.cells]
                lines.append(" | ".join(cells))
            lines.append("[/ТАБЛИЦА]")
    return "\n".join(lines)


def pptx_text(path: Path) -> str:
    from pptx import Presentation

    prs = Presentation(str(path))
    out: list[str] = []
    for i, slide in enumerate(prs.slides, 1):
        out.append(f"\n=== СЛАЙД {i} ===")
        for shape in slide.shapes:
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    t = "".join(r.text for r in para.runs).strip()
                    if t:
                        out.append(t)
            if shape.has_table:
                for row in shape.table.rows:
                    out.append(" | ".join(c.text.strip() for c in row.cells))
        if slide.has_notes_slide:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                out.append(f"[заметки] {notes}")
    return "\n".join(out)


def pdf_text(path: Path) -> str:
    try:
        from pypdf import PdfReader
    except ImportError:
        from PyPDF2 import PdfReader  # type: ignore
    reader = PdfReader(str(path))
    out: list[str] = []
    for i, page in enumerate(reader.pages, 1):
        out.append(f"\n=== СТРАНИЦА {i} ===")
        out.append(page.extract_text() or "")
    return "\n".join(out)


def main() -> None:
    for f in sorted(SRC.iterdir()):
        if not f.is_file():
            continue
        suffix = f.suffix.lower()
        try:
            if suffix == ".docx":
                text = docx_text(f)
            elif suffix == ".pptx":
                text = pptx_text(f)
            elif suffix == ".pdf":
                text = pdf_text(f)
            else:
                continue
            dest = OUT / (re.sub(r"[^\w\-]+", "_", f.stem) + ".txt")
            dest.write_text(text, encoding="utf-8")
            print(f"OK  {f.name:45s} -> {dest.name} ({len(text)} символов)")
        except Exception as exc:  # noqa: BLE001
            print(f"ERR {f.name}: {exc}", file=sys.stderr)


if __name__ == "__main__":
    main()
