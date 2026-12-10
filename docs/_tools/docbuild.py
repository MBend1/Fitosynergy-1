"""
Сборка курсовой работы СТРОГО по XML образца «Курсовая работа.docx».

Все значения взяты из XML образца (twips, sz — полупункты):

Страница (w:sectPr):
    pgSz  11906 × 16838 twips  = 21,0 × 29,7 см
    pgMar top 1134, right 850, bottom 1134, left 1701
          = верх 2,0 · право 1,5 · низ 2,0 · лево 3,0 см
    header 708, footer 708 (1,25 см), titlePg (титул без номера)

docDefaults:
    rFonts Times New Roman, sz=28 (14 pt)          <- ОСНОВНОЙ РАЗМЕР ТЕКСТА
    pPrDefault spacing after=160 line=278 auto

Стиль «Основной текст» (af3):
    spacing after=0 line=360 auto (1,5 строки)
    ind firstLine=709 (1,25 см), jc=both (по ширине)
    размер не задан → наследует 14 pt

Стиль «Заголовок 1 - Основной» (1- на базе heading 1):
    keepNext, spacing after=0 line=360 auto, jc=center
    sz=32 (16 pt), полужирный (задаётся в абзаце: b/bCs)

heading 2 (2) — в образце переопределён в абзаце:
    spacing before=0 after=0 line=360 auto, ind left=0 firstLine=0,
    jc=center, Times New Roman, b/bCs, sz=32 (16 pt)

List Paragraph (a8) с нумерацией:
    spacing after=0 line=240 auto (1 строка), ind left=1072 firstLine=0,
    jc=both, sz=24 (12 pt)

toc 1 (11) / toc 2 (23):
    tabs right/leader=dot pos=9345, spacing after=100, sz=24 (12 pt)
    toc 2: ind left=280

Подписи к рисункам/таблицам: spacing after=0 line=360 auto, jc=center,
    размер наследуется (14 pt).
"""

from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Pt, RGBColor, Twips

FIG_DIR = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures")
SCREEN_DIR = FIG_DIR / "screens_web"

FONT = "Times New Roman"

# --- размеры в twips, как в образце ---
SZ_BODY = 28        # 14 pt  — основой текст (docDefaults)
SZ_HEAD = 32        # 16 pt  — заголовки
SZ_TOC = 24         # 12 pt  — оглавление
SZ_TITLE = 24       # 12 pt  — титульные строки
SZ_TABLE = 24       # 12 pt  — текст таблиц

IND_FIRST = Twips(709)      # 1,25 см
IND_LIST = Twips(1072)      # отступ списка в образце
TAB_RIGHT = Twips(9345)     # позиция табуляции оглавления


def _sz(run, half_points: int):
    """Размер шрифта в полупунктах, как в XML образца."""
    rpr = run._element.get_or_add_rPr()
    for tag in ("w:sz", "w:szCs"):
        el = rpr.find(qn(tag))
        if el is None:
            el = OxmlElement(tag)
            rpr.append(el)
        el.set(qn("w:val"), str(half_points))


def _font(run, bold=False, italic=False):
    run.font.name = FONT
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = RGBColor(0, 0, 0)
    rpr = run._element.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        rpr.insert(0, fonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        fonts.set(qn(attr), FONT)


def _bold_cs(run):
    """w:b + w:bCs как в образце."""
    rpr = run._element.get_or_add_rPr()
    for tag in ("w:b", "w:bCs"):
        if rpr.find(qn(tag)) is None:
            rpr.append(OxmlElement(tag))


def _p(par, *, align=None, first=None, left=None, after=None, before=None,
       line=None, keep_next=None, spacing_rule="auto"):
    """Применить pPr: line — доли строки (360 = 1,5; 240 = 1)."""
    pf = par.paragraph_format
    if align is not None:
        pf.alignment = align
    if first is not None:
        pf.first_line_indent = first
    if left is not None:
        pf.left_indent = left
    ppr = par._p.get_or_add_pPr()
    sp = ppr.find(qn("w:spacing"))
    if sp is None:
        sp = OxmlElement("w:spacing")
        ppr.append(sp)
    if after is not None:
        sp.set(qn("w:after"), str(after))
    if before is not None:
        sp.set(qn("w:before"), str(before))
    if line is not None:
        sp.set(qn("w:line"), str(line))
        sp.set(qn("w:lineRule"), spacing_rule)
    if keep_next is not None:
        for tag in ("w:keepNext", "w:keepLines"):
            el = ppr.find(qn(tag))
            if keep_next and el is None:
                ppr.insert(0, OxmlElement(tag))
            elif not keep_next and el is not None:
                ppr.remove(el)
    return par


def _page_field(par):
    run = par.add_run()
    _font(run)
    _sz(run, SZ_TABLE)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for el in (begin, instr, end):
        run._r.append(el)


class Coursework:
    def __init__(self, *, page_numbers=True):
        self.doc = Document()
        self.figure_no = 0
        self.table_no = 0
        self._defaults()
        self._section(page_numbers)

    # --------------------------------------------------------------
    def _defaults(self):
        """docDefaults образца: TNR 14 pt, интервал 278, after 160."""
        styles_el = self.doc.styles.element
        dd = styles_el.find(qn("w:docDefaults"))
        if dd is None:
            dd = OxmlElement("w:docDefaults")
            styles_el.insert(0, dd)
        rpr_def = dd.find(qn("w:rPrDefault"))
        if rpr_def is None:
            rpr_def = OxmlElement("w:rPrDefault")
            dd.insert(0, rpr_def)
        rpr = rpr_def.find(qn("w:rPr"))
        if rpr is None:
            rpr = OxmlElement("w:rPr")
            rpr_def.append(rpr)
        fonts = rpr.find(qn("w:rFonts"))
        if fonts is None:
            fonts = OxmlElement("w:rFonts")
            rpr.insert(0, fonts)
        for attr in ("w:ascii", "w:hAnsi", "w:cs"):
            fonts.set(qn(attr), FONT)
        for tag, val in (("w:sz", SZ_BODY), ("w:szCs", SZ_BODY)):
            el = rpr.find(qn(tag))
            if el is None:
                el = OxmlElement(tag)
                rpr.append(el)
            el.set(qn("w:val"), str(val))

        ppr_def = dd.find(qn("w:pPrDefault"))
        if ppr_def is None:
            ppr_def = OxmlElement("w:pPrDefault")
            dd.append(ppr_def)
        # убираем то, что положила библиотека, и ставим как в образце
        old = ppr_def.find(qn("w:pPr"))
        if old is not None:
            ppr_def.remove(old)
        ppr = OxmlElement("w:pPr")
        sp = OxmlElement("w:spacing")
        sp.set(qn("w:after"), "160")
        sp.set(qn("w:line"), "278")
        sp.set(qn("w:lineRule"), "auto")
        ppr.append(sp)
        ppr_def.append(ppr)

        # Normal — пустой, как в образце
        normal = self.doc.styles["Normal"]
        normal.font.name = FONT
        normal.font.size = Pt(14)
        npf = normal.paragraph_format
        npf.space_after = Pt(0)
        npf.space_before = Pt(0)
        npf.line_spacing = 1.5

        # «Основной текст» — af3: after=0, line=360, firstLine=709, both
        from docx.enum.style import WD_STYLE_TYPE
        body = self.doc.styles.add_style("Основной текст", WD_STYLE_TYPE.PARAGRAPH)
        body.base_style = self.doc.styles["Normal"]
        bpf = body.paragraph_format
        bpf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        bpf.first_line_indent = IND_FIRST
        bpf.space_after = Pt(0)
        bpf.space_before = Pt(0)
        bpf.line_spacing = 1.5

        # «Заголовок 1 - Основной» на базе heading 1
        h1 = self.doc.styles["Heading 1"]
        h1.font.name = FONT
        h1.font.size = Pt(16)
        h1.font.color.rgb = RGBColor(0, 0, 0)
        h1.font.italic = False
        h1pf = h1.paragraph_format
        h1pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
        h1pf.first_line_indent = None
        h1pf.space_before = Pt(0)
        h1pf.space_after = Pt(0)
        h1pf.line_spacing = 1.5
        h1pf.keep_with_next = True

        # heading 2 — как переопределён в образце
        h2 = self.doc.styles["Heading 2"]
        h2.font.name = FONT
        h2.font.size = Pt(16)
        h2.font.italic = False
        h2.font.color.rgb = RGBColor(0, 0, 0)
        h2pf = h2.paragraph_format
        h2pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
        h2pf.first_line_indent = Twips(0)
        h2pf.left_indent = Twips(0)
        h2pf.space_before = Pt(0)
        h2pf.space_after = Pt(0)
        h2pf.line_spacing = 1.5
        h2pf.keep_with_next = True

    def _section(self, page_numbers: bool):
        s = self.doc.sections[0]
        s.page_width = Twips(11906)
        s.page_height = Twips(16838)
        s.top_margin = Twips(1134)
        s.right_margin = Twips(850)
        s.bottom_margin = Twips(1134)
        s.left_margin = Twips(1701)
        s.header_distance = Twips(708)
        s.footer_distance = Twips(708)
        if page_numbers:
            sect = s._sectPr
            if sect.find(qn("w:titlePg")) is None:
                sect.append(OxmlElement("w:titlePg"))
            par = s.footer.paragraphs[0]
            _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0))
            _page_field(par)

    # --------------------------------------------------------------
    # примитивы разметки
    def centered(self, text, *, half_points=SZ_TITLE, bold=False, after=0):
        par = self.doc.add_paragraph(style="Normal")
        _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=after, line=360)
        run = par.add_run(text)
        _font(run, bold=bold)
        if bold:
            _bold_cs(run)
        _sz(run, half_points)
        return par

    def right(self, text, *, half_points=None, bold=False):
        par = self.doc.add_paragraph(style="Normal")
        _p(par, align=WD_ALIGN_PARAGRAPH.RIGHT, first=Twips(0), after=0, line=360)
        run = par.add_run(text)
        _font(run, bold=bold)
        if half_points:
            _sz(run, half_points)
        return par

    def blank(self, n=1):
        for _ in range(n):
            par = self.doc.add_paragraph(style="Normal")
            _p(par, first=Twips(0), after=0, line=360)
            _font(par.add_run(""))

    def page_break(self):
        par = self.doc.add_paragraph(style="Normal")
        _p(par, first=Twips(0), after=0)
        par.add_run().add_break(WD_BREAK.PAGE)

    # --- заголовки ---
    def h1(self, text, *, new_page=False):
        par = self.doc.add_paragraph(style="Heading 1")
        # Разрыв страницы задаётся свойством самого заголовка, а не отдельным
        # абзацем с разрывом: абзац-разрыв на границе страницы порождает
        # пустой лист, а page_break_before пустых страниц не создаёт.
        if new_page:
            par.paragraph_format.page_break_before = True
        _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=0, before=0,
           line=360, keep_next=True)
        run = par.add_run(text)
        _font(run, bold=True)
        _bold_cs(run)
        _sz(run, SZ_HEAD)
        return par

    def h2(self, text):
        par = self.doc.add_paragraph(style="Heading 2")
        _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), left=Twips(0),
           after=0, before=0, line=360, keep_next=True)
        run = par.add_run(text)
        _font(run, bold=True)
        _bold_cs(run)
        _sz(run, SZ_HEAD)
        return par

    def h3(self, text):
        """Подзаголовок 3-го уровня в образце отсутствует — оформляем
        как абзац основного текста с полужирным началом."""
        par = self.doc.add_paragraph(style="Основной текст")
        _p(par, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first=IND_FIRST, after=0, line=360,
           keep_next=True)
        run = par.add_run(text)
        _font(run, bold=True)
        _bold_cs(run)
        return par

    # --- текст ---
    def p(self, text, *, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first=IND_FIRST, after=0):
        if align is None:
            align = WD_ALIGN_PARAGRAPH.CENTER
            first = Twips(0)
        par = self.doc.add_paragraph(style="Основной текст")
        _p(par, align=align, first=first, after=after, line=360)
        self._rich(par, text)
        return par

    def _rich(self, par, text, *, bold=False):
        for token in re.split(r"(\*\*[^*]+\*\*|\*[^*]+\*)", text):
            if not token:
                continue
            if token.startswith("**") and token.endswith("**"):
                run = par.add_run(token[2:-2])
                _font(run, bold=True)
                _bold_cs(run)
            elif token.startswith("*") and token.endswith("*") and len(token) > 2:
                run = par.add_run(token[1:-1])
                _font(run, italic=True)
            else:
                run = par.add_run(token)
                _font(run, bold=bold)

    def bullets(self, items, marker="– "):
        """Как в образце: List Paragraph, отступ 1072, интервал 1, размер 12 pt."""
        for item in items:
            par = self.doc.add_paragraph(style="List Paragraph")
            _p(par, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first=Twips(0), left=IND_LIST,
               after=0, line=240)
            run = par.add_run(marker)
            _font(run)
            _sz(run, SZ_TABLE)
            self._rich_sized(par, item, SZ_TABLE)

    def numbered(self, items):
        for i, item in enumerate(items, 1):
            par = self.doc.add_paragraph(style="List Paragraph")
            _p(par, align=WD_ALIGN_PARAGRAPH.JUSTIFY, first=Twips(0), left=IND_LIST,
               after=0, line=240)
            run = par.add_run(f"{i}. ")
            _font(run)
            _sz(run, SZ_TABLE)
            self._rich_sized(par, item, SZ_TABLE)

    def _rich_sized(self, par, text, half_points):
        for token in re.split(r"(\*\*[^*]+\*\*|\*[^*]+\*)", text):
            if not token:
                continue
            if token.startswith("**") and token.endswith("**"):
                run = par.add_run(token[2:-2])
                _font(run, bold=True)
                _bold_cs(run)
            elif token.startswith("*") and token.endswith("*") and len(token) > 2:
                run = par.add_run(token[1:-1])
                _font(run, italic=True)
            else:
                run = par.add_run(token)
                _font(run)
            _sz(run, half_points)

    # --- рисунки и таблицы ---
    def figure(self, filename, caption, *, width_cm=15.5):
        path = FIG_DIR / filename
        if not path.exists():
            path = SCREEN_DIR / filename
        if not path.exists():
            raise FileNotFoundError(path)
        self.figure_no += 1
        par = self.doc.add_paragraph(style="Normal")
        _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=0, line=240,
           keep_next=True)
        par.add_run().add_picture(str(path), width=Cm(width_cm))
        cap = self.doc.add_paragraph(style="Normal")
        _p(cap, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=0, line=360)
        _font(cap.add_run(f"Рисунок {self.figure_no} - {caption}"))
        return self.figure_no

    def table(self, headers, rows, caption, *, widths=None):
        self.table_no += 1
        cap = self.doc.add_paragraph(style="Normal")
        _p(cap, align=WD_ALIGN_PARAGRAPH.LEFT, first=Twips(0), after=0, line=360,
           keep_next=True)
        _font(cap.add_run(f"Таблица {self.table_no} - {caption}"))

        table = self.doc.add_table(rows=1, cols=len(headers))
        table.style = "Table Grid"
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        tr_pr = table.rows[0]._tr.get_or_add_trPr()
        hdr = OxmlElement("w:tblHeader")
        hdr.set(qn("w:val"), "true")
        tr_pr.append(hdr)

        usable = 16.5
        if widths is None:
            widths = [1.0 / len(headers)] * len(headers)
        total = sum(widths)
        cols = [usable * w / total for w in widths]

        # Ширины колонок задаются и в ячейках, и в сетке таблицы: без w:tblGrid
        # с конкретными gridCol рендерер распределяет колонки по содержимому,
        # и заданные доли игнорируются (колонка «№» раздувается, а основная
        # сжимается). 1 см = 566,93 twips.
        tbl = table._tbl
        tbl_pr = tbl.tblPr
        tbl_w = OxmlElement("w:tblW")
        tbl_w.set(qn("w:w"), str(int(sum(cols) * 566.93)))
        tbl_w.set(qn("w:type"), "dxa")
        tbl_pr.append(tbl_w)
        grid = tbl.find(qn("w:tblGrid"))
        if grid is not None:
            for gc, width in zip(grid.findall(qn("w:gridCol")), cols):
                gc.set(qn("w:w"), str(int(width * 566.93)))

        for i, h in enumerate(headers):
            cell = table.rows[0].cells[i]
            cell.width = Cm(cols[i])
            par = cell.paragraphs[0]
            _p(par, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=0, line=240)
            run = par.add_run(h)
            _font(run, bold=True)
            _bold_cs(run)
            _sz(run, SZ_TABLE)
        for row in rows:
            new_row = table.add_row()
            # строка таблицы не должна разрываться между страницами:
            # иначе половина ячейки остаётся на одной странице,
            # а продолжение — на другой
            tr_pr = new_row._tr.get_or_add_trPr()
            cant = OxmlElement("w:cantSplit")
            cant.set(qn("w:val"), "true")
            tr_pr.append(cant)
            cells = new_row.cells
            for i, value in enumerate(row):
                cells[i].width = Cm(cols[i])
                par = cells[i].paragraphs[0]
                _p(par, align=WD_ALIGN_PARAGRAPH.LEFT, first=Twips(0), after=0, line=240)
                run = par.add_run(str(value))
                _font(run)
                _sz(run, SZ_TABLE)

        after = self.doc.add_paragraph(style="Normal")
        _p(after, first=Twips(0), after=0, line=240)
        return self.table_no

    def code(self, text):
        for line in text.rstrip("\n").split("\n"):
            par = self.doc.add_paragraph(style="Normal")
            _p(par, align=WD_ALIGN_PARAGRAPH.LEFT, first=Twips(0), left=Twips(567),
               after=0, line=240)
            run = par.add_run(line if line else " ")
            run.font.name = "Courier New"
            run.font.size = Pt(11)

    # --- оглавление ---
    def toc_entries(self, entries, *, line: int = 360):
        """Оглавление: заголовок стилем «TOC Heading», пункты — toc 1/toc 2.

        В образце заголовок «Содержание» оформлен стилем TOC Heading (ae),
        пункты — стилями toc 1 (11) и toc 2 (23), размер 12 pt,
        табуляция с отточием до позиции 9345 twips.

        `line` — межстрочный интервал в twips: 360 (1,5) как в образце;
        для длинных оглавлений допускается 240 (одинарный), чтобы
        уместиться на одной странице.
        """
        head = self.doc.add_paragraph(style="Normal")
        # содержание начинается с новой страницы свойством абзаца —
        # отдельный абзац с разрывом давал пустой лист на границе
        head.paragraph_format.page_break_before = True
        _p(head, align=WD_ALIGN_PARAGRAPH.CENTER, first=Twips(0), after=0, line=360)
        shading = OxmlElement("w:shd")
        shading.set(qn("w:val"), "clear")
        shading.set(qn("w:fill"), "D9D9D9")
        head._p.get_or_add_pPr().append(shading)
        run = head.add_run("Содержание")
        _font(run)
        _sz(run, SZ_HEAD)

        for level, text, page in entries:
            par = self.doc.add_paragraph(style="Normal")
            _p(par, align=WD_ALIGN_PARAGRAPH.LEFT, first=Twips(0),
               left=(Twips(0) if level == 1 else Twips(280)),
               after=0, line=line)
            par.paragraph_format.tab_stops.add_tab_stop(
                TAB_RIGHT, WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS
            )
            run = par.add_run(f"{text}\t{page}")
            _font(run)
            _sz(run, SZ_TOC)

    def save(self, path) -> Path:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.doc.save(str(path))
        return path
