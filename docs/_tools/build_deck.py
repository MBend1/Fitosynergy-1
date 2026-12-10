"""Сборка презентации к защите курсового проекта «ФитоСинергия».

Оформление повторяет интерфейс системы: тёмный фон, кремовый текст,
золотой акцент. Документ показывает артефакты, а не пересказывает их:
реальный вывод прогона тестов, фрагмент схемы из кода, экраны с пометками
на конкретных элементах. Все числа — из facts.py или из фактического
прогона тестов.

Запуск: python build_deck.py
"""

from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

import facts as F

OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\Презентация_ФитоСинергия.pptx")
IMG = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures\deck")

# --- палитра ---------------------------------------------------------------
BG = RGBColor(0x0E, 0x15, 0x12)
CARD = RGBColor(0x16, 0x1F, 0x1A)
BORDER = RGBColor(0x2A, 0x36, 0x2D)
CREAM = RGBColor(0xF2, 0xEB, 0xDD)
MUTED = RGBColor(0x9A, 0xA7, 0x9A)
GOLD = RGBColor(0xC9, 0xA9, 0x6B)
GREEN = RGBColor(0x8F, 0xB6, 0x94)
PENALTY = RGBColor(0xD0, 0x8C, 0x6B)
TERMINAL = RGBColor(0x0B, 0x11, 0x0E)

FONT = "Segoe UI"
MONO = "Consolas"

W = Inches(13.333)
H = Inches(7.5)


# --- примитивы -------------------------------------------------------------
def _font(run, size: float, color: RGBColor, bold: bool = False, mono: bool = False) -> None:
    run.font.name = MONO if mono else FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color


def text(slide, x, y, w, h, lines, *, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP,
         spacing: float = 0.0, line: float = 1.0, mono: bool = False):
    box = slide.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    for attr in ("margin_left", "margin_right", "margin_top", "margin_bottom"):
        setattr(tf, attr, 0)

    for i, (value, size, color, bold, *rest) in enumerate(lines):
        par = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        par.alignment = align
        par.line_spacing = line
        if i and spacing:
            par.space_before = Pt(spacing)
        if rest:
            par.space_after = Pt(rest[0])
        run = par.add_run()
        run.text = value
        _font(run, size, color, bold, mono)
    return box


def flat(shape):
    """Убирает ссылку на стиль темы: иначе тёмная тема даёт тень у фигур."""
    style = shape._element.find(qn("p:style"))
    if style is not None:
        shape._element.remove(style)


def rect(slide, x, y, w, h, color, *, shape=MSO_SHAPE.RECTANGLE):
    el = slide.shapes.add_shape(shape, x, y, w, h)
    flat(el)
    el.fill.solid()
    el.fill.fore_color.rgb = color
    el.line.fill.background()
    el.shadow.inherit = False
    return el


def card(slide, x, y, w, h, *, fill=CARD, line=BORDER, radius=0.045):
    el = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h)
    flat(el)
    el.adjustments[0] = radius
    if fill is None:
        el.fill.background()
    else:
        el.fill.solid()
        el.fill.fore_color.rgb = fill
    if line is None:
        el.line.fill.background()
    else:
        el.line.color.rgb = line
        el.line.width = Pt(0.75)
    el.shadow.inherit = False
    return el


def background(slide) -> None:
    slide.background.fill.solid()
    slide.background.fill.fore_color.rgb = BG


def header(slide, kicker: str, title: str) -> None:
    text(slide, Inches(0.85), Inches(0.5), Inches(10.0), Inches(0.3),
         [(kicker.upper(), 11, GOLD, True)])
    text(slide, Inches(0.85), Inches(0.82), Inches(11.4), Inches(0.8),
         [(title, 27, CREAM, True)])
    rect(slide, Inches(0.85), Inches(1.56), Inches(0.62), Inches(0.035), GOLD)


def footer(slide, number: int) -> None:
    text(slide, Inches(0.85), Inches(6.95), Inches(6.0), Inches(0.28),
         [("ФитоСинергия · курсовой проект", 9.5, MUTED, False)])
    text(slide, Inches(11.6), Inches(6.95), Inches(0.9), Inches(0.28),
         [(f"{number:02d}", 9.5, MUTED, False)], align=PP_ALIGN.RIGHT)


def blank(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])


def picture(slide, name: str, x, y, w, h, *, border=True):
    pic = slide.shapes.add_picture(str(IMG / name), x, y, w, h)
    if border:
        pic.line.color.rgb = BORDER
        pic.line.width = Pt(0.75)
    return pic


def pin(slide, cx, cy, n: int) -> None:
    """Нумерованная метка на скриншоте."""
    d = Inches(0.27)
    el = slide.shapes.add_shape(MSO_SHAPE.OVAL, cx - d / 2, cy - d / 2, d, d)
    flat(el)
    el.fill.solid()
    el.fill.fore_color.rgb = GOLD
    el.line.color.rgb = BG
    el.line.width = Pt(1.25)
    el.shadow.inherit = False
    tf = el.text_frame
    for attr in ("margin_left", "margin_right", "margin_top", "margin_bottom"):
        setattr(tf, attr, 0)
    par = tf.paragraphs[0]
    par.alignment = PP_ALIGN.CENTER
    run = par.add_run()
    run.text = str(n)
    _font(run, 10, BG, True)


def legend(slide, x, y, w, items, *, gap=1.05) -> None:
    """Расшифровка меток: номер, заголовок, пояснение."""
    for i, (n, title, note) in enumerate(items):
        top = y + Inches(i * gap)
        text(slide, x, top, Inches(0.34), Inches(0.3), [(str(n), 13, GOLD, True)])
        text(slide, x + Inches(0.36), top - Inches(0.02), w - Inches(0.36), Inches(0.3),
             [(title, 11, CREAM, True)])
        text(slide, x + Inches(0.36), top + Inches(0.25), w - Inches(0.36), Inches(0.6),
             [(note, 9.5, MUTED, False)], line=1.22)


def grid_rows(slide, x, y, w, headers, rows, widths, *, row_h=0.6, sizes=(11, 10)):
    """Таблица без рамок: заголовок, строки и тонкие разделители."""
    total = sum(widths)
    xs, acc = [], x
    for part in widths:
        xs.append(acc)
        acc += Inches(w.inches * part / total)

    for i, h in enumerate(headers):
        text(slide, xs[i], y, Inches(w.inches * widths[i] / total) - Inches(0.1),
             Inches(0.28), [(h.upper(), 9.5, GOLD, True)])
    rect(slide, x, y + Inches(0.34), w, Inches(0.012), BORDER)

    for r, row in enumerate(rows):
        top = y + Inches(0.34) + Inches(r * row_h)
        for c, cell in enumerate(row):
            bold = c == 0
            text(slide, xs[c], top + Inches(0.13),
                 Inches(w.inches * widths[c] / total) - Inches(0.12), Inches(row_h - 0.14),
                 [(cell, sizes[0] if bold else sizes[1], CREAM if bold else MUTED, bold)],
                 line=1.15)
        if r < len(rows) - 1:
            rect(slide, x, top + Inches(row_h) - Inches(0.015), w, Inches(0.008), BORDER)


# --- слайды ----------------------------------------------------------------
def slide_title(prs) -> None:
    s = blank(prs)
    background(s)
    picture(s, "slide_hero.png", Inches(8.55), Inches(0.5), Inches(4.1), Inches(6.1),
            border=False)
    text(s, Inches(0.9), Inches(1.15), Inches(7.2), Inches(0.4),
         [("КУРСОВОЙ ПРОЕКТ · 2026", 12, GOLD, True)])
    text(s, Inches(0.9), Inches(1.62), Inches(7.6), Inches(2.4),
         [("ФитоСинергия", 62, CREAM, True)], line=0.95)
    text(s, Inches(0.9), Inches(2.95), Inches(6.9), Inches(1.5),
         [("Информационная система для разработки\nрецептур фитопрепаратов", 22, MUTED, False)],
         line=1.25)
    rect(s, Inches(0.9), Inches(4.72), Inches(0.62), Inches(0.035), GOLD)
    text(s, Inches(0.9), Inches(5.02), Inches(7.0), Inches(1.6),
         [("Группа ОБ-542-ПИ · пять участников", 15, CREAM, False, 6),
          ("Руководитель — Садуев Н.Б.", 15, MUTED, False, 6),
          ("Улан-Удэ, 2026", 15, MUTED, False)])


def slide_problem(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "постановка задачи", "Что не так с ручным расчётом")
    text(s, Inches(0.85), Inches(1.85), Inches(9.2), Inches(0.8),
         [("Технолог собирает рецептуру в таблице и сверяет дозы с нормами вручную. "
           "Таблица не ловит три вещи.", 15, MUTED, False)], line=1.3)

    items = [
        ("до 30×", "различается содержание вещества между видами сырья одного растения"),
        ("на приём", "задана норма, а не на партию — сравнение требует пересчёта"),
        ("сумма", "несколько растений дают один эффект, и эффекты складываются"),
    ]
    for i, (big, note) in enumerate(items):
        cx = Inches(0.85 + i * 3.95)
        card(s, cx, Inches(2.95), Inches(3.65), Inches(2.35))
        text(s, cx + Inches(0.35), Inches(3.22), Inches(2.95), Inches(0.7),
             [(big, 32, GOLD, True)], line=0.95)
        text(s, cx + Inches(0.35), Inches(3.9), Inches(2.95), Inches(1.2),
             [(note, 12, MUTED, False)], line=1.28)

    text(s, Inches(0.85), Inches(5.85), Inches(11.4), Inches(0.4),
         [("Итог: без пересчёта доз и проверки сочетаний результат не воспроизводится.",
           11.5, MUTED, False)])
    footer(s, n)


def slide_solution(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "ключевое проектное решение", "Растение — не сырьё")

    card(s, Inches(0.85), Inches(1.95), Inches(3.5), Inches(1.55))
    text(s, Inches(1.15), Inches(2.12), Inches(2.9), Inches(0.35),
         [("Растение", 16, CREAM, True)])
    text(s, Inches(1.15), Inches(2.5), Inches(2.9), Inches(0.9),
         [("справочная сущность: нормы\nи эффекты", 11, MUTED, False)], line=1.25)

    card(s, Inches(0.85), Inches(3.75), Inches(3.5), Inches(1.55))
    text(s, Inches(1.15), Inches(3.92), Inches(2.9), Inches(0.35),
         [("Партия сырья", 16, CREAM, True)])
    text(s, Inches(1.15), Inches(4.3), Inches(2.9), Inches(0.9),
         [("физическое сырьё: поставщик,\nдата, содержание вещества", 11, MUTED, False)],
         line=1.25)

    for cy in (2.6, 4.4):
        a = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(4.5), Inches(cy),
                               Inches(0.7), Inches(0.36))
        flat(a)
        a.fill.solid()
        a.fill.fore_color.rgb = GOLD
        a.line.fill.background()
        a.shadow.inherit = False

    card(s, Inches(5.45), Inches(1.95), Inches(3.3), Inches(3.35))
    text(s, Inches(5.75), Inches(2.12), Inches(2.7), Inches(0.35),
         [("Расчёт дозы", 16, CREAM, True)])
    text(s, Inches(5.75), Inches(2.55), Inches(2.7), Inches(2.4),
         [("масса × содержание / 100", 10.5, MUTED, False, 7),
          ("масса партии не равна\nмассе вещества", 10.5, MUTED, False, 7),
          ("одно вещество — одно\nзначение на партию", 10.5, MUTED, False, 7),
          ("норма берётся из пары\n«растение + вещество»", 10.5, MUTED, False)],
         line=1.22)

    a2 = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(8.9), Inches(3.44),
                            Inches(0.65), Inches(0.36))
    flat(a2)
    a2.fill.solid()
    a2.fill.fore_color.rgb = GOLD
    a2.line.fill.background()
    a2.shadow.inherit = False

    card(s, Inches(9.7), Inches(1.95), Inches(2.8), Inches(3.35), fill=None)
    text(s, Inches(9.95), Inches(2.12), Inches(2.3), Inches(0.35),
         [("Результат", 16, CREAM, True)])
    text(s, Inches(9.95), Inches(2.55), Inches(2.3), Inches(2.4),
         [("статус каждой дозы", 10.5, MUTED, False, 9),
          ("предупреждения\nо сочетаниях", 10.5, MUTED, False, 9),
          ("балл рецептуры", 10.5, MUTED, False, 9),
          ("версия со снимком\nанализа", 10.5, MUTED, False)],
         line=1.22)

    text(s, Inches(0.85), Inches(5.7), Inches(11.5), Inches(0.7),
         [("Если хранить состав в карточке растения, для одного вещества пришлось бы держать "
           "несколько значений, и расчёт перестал бы быть однозначным. Разделение — это и "
           "есть то, что позволяет считать дозу.", 11, MUTED, False)], line=1.3)
    footer(s, n)


def slide_volume(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "объём реализации", "Проект в цифрах")

    items = [
        (str(F.CODE_FILES), "файлов исходного кода"),
        (f"{F.CODE_LINES:,}".replace(",", " "), "строк TypeScript"),
        (str(F.SCHEMA_TABLES), "таблиц в базе данных"),
        (str(F.SCHEMA_COLUMNS), "колонок в схеме"),
        (str(F.SCREENS), "экранных форм"),
        (str(F.TESTS_TOTAL), "автотестов"),
    ]
    for i, (value, label) in enumerate(items):
        col, row = i % 3, i // 3
        x = Inches(0.85 + col * 3.95)
        y = Inches(1.95 + row * 2.1)
        text(s, x, y, Inches(3.5), Inches(0.85), [(value, 44, GOLD, True)], line=0.9)
        text(s, x, y + Inches(0.74), Inches(3.5), Inches(0.45), [(label, 12.5, MUTED, False)])

    text(s, Inches(0.85), Inches(6.12), Inches(11.4), Inches(0.4),
         [("Замеры по репозиторию: только .ts и .tsx в src, без node_modules.",
           10.5, MUTED, False)])
    footer(s, n)


def slide_stack(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "технологии", "На чём сделано")

    stack = [
        ("Next.js 15", "маршруты и серверный рендеринг"),
        ("TypeScript 5", "типы общие для сервера и клиента"),
        ("React 19", "интерфейс конструктора"),
        ("Tailwind CSS 4", "оформление и тёмная тема"),
        ("Drizzle ORM", "схема в коде, миграции"),
        ("SQLite", "локальная база, один файл"),
        ("Zod 4", "проверка входных данных"),
        ("Vitest", "140 автотестов расчёта"),
    ]
    for i, (name, note) in enumerate(stack):
        col, row = i % 4, i // 4
        x = Inches(0.85 + col * 3.0)
        y = Inches(2.0 + row * 1.9)
        card(s, x, y, Inches(2.75), Inches(1.42))
        text(s, x + Inches(0.28), y + Inches(0.22), Inches(2.2), Inches(0.35),
             [(name, 14.5, CREAM, True)])
        text(s, x + Inches(0.28), y + Inches(0.68), Inches(2.25), Inches(0.7),
             [(note, 10.5, MUTED, False)], line=1.22)

    footer(s, n)


def slide_db_screen(prs, n: int) -> None:
    """Схема данных: реальный экран «Данные» с числом записей по таблицам."""
    s = blank(prs)
    background(s)
    header(s, "база данных", "19 таблиц, состав по группам")

    iw = Inches(7.7)
    ix, iy = Inches(0.85), Inches(1.9)
    ih = Inches(7.7 * 9 / 16)
    picture(s, "slide_admin.png", ix, iy, iw, ih)

    def at(px, py):
        return ix + iw * px / 1600, iy + ih * py / 900

    for px, py, num in [(830, 251, 1), (1150, 284, 2), (700, 478, 3)]:
        cx, cy = at(px, py)
        pin(s, cx, cy, num)

    legend(s, Inches(8.8), Inches(1.95), Inches(3.7), [
        (1, "Состав сырья — 20", "партия × вещество × процент: содержание живёт в партии"),
        (2, "Правила — 8", "синергия, антагонизм, противопоказание"),
        (3, "Число записей", "видно, что таблица заполнена, а не пустая"),
    ], gap=1.25)

    text(s, Inches(0.85), Inches(6.5), Inches(11.4), Inches(0.55),
         [("16 таблиц предметной области и 3 служебные: users, sessions, audit_log. "
           "Число в подписи — фактическое количество записей в демонстрационной базе.",
           10.5, MUTED, False)], line=1.25)
    footer(s, n)


def slide_db_code(prs, n: int) -> None:
    """Фрагмент схемы из кода: внешние ключи, составной ключ, достоверность."""
    s = blank(prs)
    background(s)
    header(s, "база данных", "Ключевые решения в схеме")

    card(s, Inches(0.85), Inches(1.9), Inches(7.55), Inches(4.55), fill=TERMINAL)

    lines = [
        ("export const rawMaterialSubstances = sqliteTable(", MUTED),
        ("  'raw_material_substances', {", MUTED),
        ("  rawMaterialId: integer('raw_material_id').notNull()", CREAM),
        ("    .references(() => rawMaterials.id, { onDelete: 'cascade' }),", GREEN),
        ("  substanceId: integer('substance_id').notNull()", CREAM),
        ("    .references(() => substances.id, { onDelete: 'cascade' }),", GREEN),
        ("  contentPercent: real('content_percent').notNull(),", GOLD),
        ("}, (t) => [primaryKey({ columns: [t.rawMaterialId, t.substanceId] })]);", GREEN),
        ("", MUTED),
        ("export const doseReferences = sqliteTable('dose_references', {", MUTED),
        ("  plantId: integer('plant_id').notNull()", CREAM),
        ("    .references(() => plants.id, { onDelete: 'cascade' }),", GREEN),
        ("  minMg: real('min_mg').notNull(), maxMg: real('max_mg').notNull(),", CREAM),
        ("  source: text('source').notNull().default('demo'),", GOLD),
        ("  confidence: text('confidence', { enum: ['high','medium','low'] })", GOLD),
        ("    .notNull().default('low'),", MUTED),
        ("});", MUTED),
    ]
    text(s, Inches(1.15), Inches(2.08), Inches(7.0), Inches(4.1),
         [(v, 9.5, c, False) for v, c in lines], line=1.26, mono=True)
    text(s, Inches(1.15), Inches(6.12), Inches(7.0), Inches(0.3),
         [("src/db/schema.ts — фрагмент; в файле 408 строк", 8.5, MUTED, False)], mono=True)

    text(s, Inches(8.75), Inches(1.95), Inches(3.75), Inches(0.3),
         [("ЧТО ЭТО ДАЁТ", 10.5, GOLD, True)])
    items = [
        ("Составной ключ", "пара «партия + вещество» уникальна: одно вещество нельзя занести дважды"),
        ("Внешние ключи", "ссылка на несуществующую партию невозможна; удаление партии убирает состав"),
        ("Норма на паре", "dose_references ссылается и на растение, и на вещество"),
        ("Источник и достоверность", "source и confidence видны в интерфейсе рядом с нормой"),
    ]
    for i, (title, note) in enumerate(items):
        top = Inches(2.35 + i * 1.02)
        text(s, Inches(8.75), top, Inches(3.75), Inches(0.3), [(title, 11, CREAM, True)])
        text(s, Inches(8.75), top + Inches(0.27), Inches(3.75), Inches(0.7),
             [(note, 9.5, MUTED, False)], line=1.22)

    footer(s, n)


def slide_dose(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "расчётное ядро", "Как считается доза")

    card(s, Inches(0.85), Inches(1.9), Inches(11.6), Inches(1.05))
    text(s, Inches(1.2), Inches(1.9), Inches(11.0), Inches(1.05),
         [("масса сырья × содержание вещества / 100 = масса активного вещества",
           19, CREAM, True)], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)

    text(s, Inches(0.85), Inches(3.25), Inches(4.4), Inches(0.3),
         [("КОНТРОЛЬНЫЙ ПРИМЕР", 10.5, GOLD, True)])
    text(s, Inches(0.85), Inches(3.6), Inches(5.2), Inches(0.5),
         [("2400 мг × 2,5 % = 60 мг ментола", 18, CREAM, True)])
    text(s, Inches(0.85), Inches(4.15), Inches(4.8), Inches(1.2),
         [("Норма для мяты перечной — 50–150 мг,\nзначит доза в норме.", 12, MUTED, False)],
         line=1.3)

    card(s, Inches(6.35), Inches(3.25), Inches(6.1), Inches(2.4))
    text(s, Inches(6.7), Inches(3.45), Inches(5.4), Inches(0.3),
         [("СТАТУС ВЫСТАВЛЯЕТСЯ ПОСЛЕ СРАВНЕНИЯ", 10.5, GOLD, True)])
    text(s, Inches(6.7), Inches(3.85), Inches(5.4), Inches(1.6),
         [("в норме", 12.5, GREEN, False, 5),
          ("ниже нормы", 12.5, PENALTY, False, 5),
          ("выше нормы", 12.5, PENALTY, False, 5),
          ("нет нормы — балл не начисляется", 12.5, MUTED, False)],
         line=1.2)

    text(s, Inches(0.85), Inches(6.1), Inches(11.4), Inches(0.4),
         [("Процент берётся из партии, поэтому одна и та же масса разного сырья даёт "
           "разный результат. Это видно на слайде 12.", 10.5, MUTED, False)])
    footer(s, n)


def slide_rules(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "совместимость", "Правила и их приоритет")

    rules = [
        ("Противопоказание", "−15", "сильнее всех"),
        ("Антагонизм", "−5", "сильнее синергии"),
        ("Синергия", "+5", "подчиняется первым двум"),
    ]
    for i, (name, delta, note) in enumerate(rules):
        y = Inches(1.95 + i * 1.3)
        card(s, Inches(0.85), y, Inches(6.3), Inches(1.1))
        text(s, Inches(1.15), y + Inches(0.14), Inches(3.4), Inches(0.35),
             [(name, 15, CREAM, True)])
        text(s, Inches(1.15), y + Inches(0.58), Inches(3.6), Inches(0.35),
             [(note, 10.5, MUTED, False)])
        text(s, Inches(5.4), y + Inches(0.22), Inches(1.5), Inches(0.45),
             [(delta, 21, GREEN if delta.startswith("+") else PENALTY, True)],
             align=PP_ALIGN.RIGHT)

    card(s, Inches(7.55), Inches(1.95), Inches(4.95), Inches(3.25))
    text(s, Inches(7.85), Inches(2.15), Inches(4.35), Inches(1.5),
         [("Если правила конфликтуют", 15, CREAM, True),
          ("срабатывает более строгое, а подавленное остаётся в пояснении со своей причиной",
           11, MUTED, False)], line=1.28, spacing=6)
    text(s, Inches(7.85), Inches(3.45), Inches(4.35), Inches(0.3),
         [("НАКОПЛЕНИЕ ЭФФЕКТОВ", 10.5, GOLD, True)])
    text(s, Inches(7.85), Inches(3.8), Inches(4.35), Inches(1.1),
         [("−3 за каждую единицу веса эффекта\nсверх первой, но не ниже −30",
           11, MUTED, False)], line=1.28)

    footer(s, n)


def slide_score(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "оценка рецептуры", "Из чего складывается балл")

    card(s, Inches(0.85), Inches(1.9), Inches(11.6), Inches(1.0))
    text(s, Inches(1.2), Inches(1.9), Inches(11.0), Inches(1.0),
         [("S = 50 + вклад доз + вклад правил + вклад накоплений", 16.5, CREAM, True)],
         align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)

    rows = [("+10", "две дозы в норме", GREEN), ("−5", "одна доза ниже нормы", PENALTY),
            ("+5", "найдена синергия", GREEN), ("−1", "накопление эффектов", PENALTY)]
    for i, (delta, note, color) in enumerate(rows):
        y = Inches(3.2 + i * 0.7)
        text(s, Inches(0.9), y, Inches(0.9), Inches(0.4), [(delta, 15, color, True)])
        text(s, Inches(2.0), y + Inches(0.02), Inches(5.4), Inches(0.4),
             [(note, 12.5, MUTED, False)])

    card(s, Inches(8.1), Inches(3.1), Inches(4.35), Inches(2.75))
    text(s, Inches(8.4), Inches(3.3), Inches(3.8), Inches(0.3),
         [("ТЕКУЩАЯ ВЕРСИЯ", 10.5, GOLD, True)])
    text(s, Inches(8.4), Inches(3.62), Inches(3.8), Inches(1.0), [("59", 52, CREAM, True)],
         line=0.9)
    text(s, Inches(8.4), Inches(4.62), Inches(3.8), Inches(0.35),
         [("из 100 возможных", 11.5, MUTED, False)])
    text(s, Inches(8.4), Inches(5.1), Inches(3.8), Inches(0.6),
         [("База 50 — нейтральная рецептура\nбез нарушений и бонусов", 10, MUTED, False)],
         line=1.22)

    footer(s, n)


def slide_screens(prs, n: int) -> None:
    """Карта экранов: 19 форм в шести группах, с миниатюрами."""
    s = blank(prs)
    background(s)
    header(s, "интерфейс", "19 экранов в шести группах")

    shots = [
        ("slide_login.png", "Вход и отказ в доступе", "3 экрана"),
        ("slide_plants.png", "Каталоги с фильтрами", "4 экрана"),
        ("slide_plant_norms.png", "Карточки сущностей", "4 экрана"),
        ("slide_constructor.png", "Конструктор продукта", "1 экран"),
        ("slide_product.png", "Продукты и версии", "4 экрана"),
        ("slide_admin.png", "Данные и импорт CSV", "3 экрана"),
    ]
    tw, th = Inches(3.55), Inches(2.0)
    for i, (img, title, count) in enumerate(shots):
        col, row = i % 3, i // 3
        x = Inches(0.85 + col * 3.85)
        y = Inches(1.85 + row * 2.55)
        picture(s, img, x, y, tw, th)
        text(s, x, y + th + Inches(0.08), Inches(2.6), Inches(0.28),
             [(title, 10, CREAM, True)])
        text(s, x + Inches(2.7), y + th + Inches(0.08), Inches(0.85), Inches(0.28),
             [(count, 9.5, GOLD, True)], align=PP_ALIGN.RIGHT)

    footer(s, n)


def slide_constructor(prs, n: int) -> None:
    """Конструктор с метками на конкретных элементах расчёта."""
    s = blank(prs)
    background(s)
    header(s, "интерфейс · конструктор", "Один экран вместо таблицы")

    iw = Inches(8.3)
    ix, iy = Inches(0.85), Inches(1.9)
    ih = Inches(8.3 * 9 / 16)
    picture(s, "slide_constructor_work.png", ix, iy, iw, ih)

    def at(px, py):
        return ix + iw * px / 1600, iy + ih * py / 900

    for px, py, num in [(1420, 272, 1), (600, 360, 2), (1135, 520, 3), (1355, 561, 4)]:
        cx, cy = at(px, py)
        pin(s, cx, cy, num)

    legend(s, Inches(9.5), Inches(1.95), Inches(3.0), [
        (1, "Итог — 59 / 100", "пересчитывается при каждом изменении, без кнопки"),
        (2, "Расшифровка", "+10 за дозы в норме, −5 за одну ниже, +5 синергия, −1 накопление"),
        (3, "Источник нормы", "у каждой строки указано, откуда взята норма"),
        (4, "Статус дозы", "ментол 34 мг при норме 50–150 — ниже нормы"),
    ], gap=1.06)

    footer(s, n)


def slide_plant(prs, n: int) -> None:
    """Карточка растения: нормы с основанием и достоверностью, отдельно сырьё."""
    s = blank(prs)
    background(s)
    header(s, "интерфейс · карточка растения", "Норма, основание и достоверность рядом")

    iw = Inches(8.3)
    ix, iy = Inches(0.85), Inches(1.9)
    ih = Inches(8.3 * 9 / 16)
    picture(s, "slide_plant_norms.png", ix, iy, iw, ih)

    def at(px, py):
        return ix + iw * px / 1600, iy + ih * py / 900

    for px, py, num in [(960, 358, 1), (1200, 358, 2), (340, 510, 3), (460, 745, 4)]:
        cx, cy = at(px, py)
        pin(s, cx, cy, num)

    legend(s, Inches(9.5), Inches(1.95), Inches(3.0), [
        (1, "Основание нормы", "из какого документа или источника взято число"),
        (2, "Достоверность", "в демо-наборе низкая — показано, а не скрыто"),
        (3, "Нормы — на растении", "это справочные величины, а не состав"),
        (4, "Сырьё отдельно", "у партии свой поставщик, дата и метод анализа"),
    ], gap=1.06)

    footer(s, n)


def slide_product(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    picture(s, "slide_product.png", 0, 0, W, H, border=False)
    rect(s, 0, Inches(6.16), W, Inches(1.34), BG)
    rect(s, 0, Inches(6.16), W, Inches(0.02), GOLD)
    text(s, Inches(0.85), Inches(6.34), Inches(6.0), Inches(0.28),
         [("ИНТЕРФЕЙС", 10.5, GOLD, True)])
    text(s, Inches(0.85), Inches(6.64), Inches(8.4), Inches(0.45),
         [("Карточка продукта с упаковкой", 21, CREAM, True)])
    text(s, Inches(9.4), Inches(6.7), Inches(3.1), Inches(0.6),
         [("Упаковка рисуется вектором:\nназвание и состав — из версии", 10, MUTED, False)],
         line=1.25, align=PP_ALIGN.RIGHT)


def slide_tests_table(prs, n: int) -> None:
    """Состав автотестов по модулям — фактические числа прогона."""
    s = blank(prs)
    background(s)
    header(s, "испытания", "140 автотестов по пяти модулям")

    rows = [
        ("domain/dose.test.ts", "формула доз, статусы, приоритет правил, оценка, балансировка", "36"),
        ("csv/prepare.test.ts", "валидация ячеек, числа с запятой, ссылки по названию, повторы", "41"),
        ("csv/parse.test.ts", "кавычки, переводы строк, BOM, кодировка, разделители", "23"),
        ("auth/roles.test.ts", "матрица прав, роли, пароли, логины", "24"),
        ("csv/write.test.ts", "атомарность на настоящей SQLite, откат, upsert", "16"),
    ]
    grid_rows(s, Inches(0.85), Inches(1.85), Inches(11.6),
              ["Модуль", "Что проверяет", "Тестов"], rows, [3.0, 8.0, 1.0], row_h=0.62)

    card(s, Inches(0.85), Inches(4.85), Inches(11.6), Inches(1.1))
    text(s, Inches(1.15), Inches(5.05), Inches(2.4), Inches(0.3),
         [("ИТОГО", 10.5, GOLD, True)])
    text(s, Inches(1.15), Inches(5.3), Inches(3.4), Inches(0.4),
         [("140 тестов, 5 файлов", 13, CREAM, True)])
    text(s, Inches(5.0), Inches(5.1), Inches(7.1), Inches(0.7),
         [("Отдельно — 18 тест-кейсов программы и методики испытаний: права доступа, "
           "контрольный расчёт, импорт, откат, экспорт.", 10.5, MUTED, False)], line=1.25)

    text(s, Inches(0.85), Inches(6.2), Inches(11.4), Inches(0.4),
         [("Числа в колонке «Тестов» совпадают с выводом прогона на следующем слайде.",
           10.5, MUTED, False)])
    footer(s, n)


def slide_tests_run(prs, n: int) -> None:
    """Реальный вывод прогона и замеры производительности."""
    s = blank(prs)
    background(s)
    header(s, "испытания", "Прогон и замеры")

    card(s, Inches(0.85), Inches(1.85), Inches(6.9), Inches(3.5), fill=TERMINAL)
    def run_line(path: str, count: int) -> str:
        return f"✓ {path:<30}{count:>3}"

    run_lines = [
        ("$ npm test", MUTED),
        ("", MUTED),
        (run_line("src/lib/domain/dose.test.ts", 36), GREEN),
        (run_line("src/lib/csv/prepare.test.ts", 41), GREEN),
        (run_line("src/lib/csv/parse.test.ts", 23), GREEN),
        (run_line("src/lib/auth/roles.test.ts", 24), GREEN),
        (run_line("src/lib/csv/write.test.ts", 16), GREEN),
        ("", MUTED),
        ("Test Files  5 passed (5)", CREAM),
        ("     Tests  140 passed (140)", CREAM),
        ("  Duration  1.85s", MUTED),
    ]
    text(s, Inches(1.15), Inches(2.05), Inches(6.3), Inches(3.8),
         [(v, 9.5, c, c == CREAM) for v, c in run_lines], line=1.4, mono=True)

    text(s, Inches(8.15), Inches(1.9), Inches(4.3), Inches(0.3),
         [("ЗАМЕРЫ НА РАБОТАЮЩЕЙ СИСТЕМЕ", 10.5, GOLD, True)])
    bench = [
        ("вход в систему", "227–356 мс", "регламент 1 с"),
        ("импорт 1000 строк", "365–524 мс", "регламент 10 с"),
        ("фильтрация списков", "менее 50 мс", "регламент 0,5 с"),
    ]
    for i, (name, value, limit) in enumerate(bench):
        top = Inches(2.3 + i * 1.12)
        text(s, Inches(8.15), top, Inches(4.3), Inches(0.3), [(name, 11, CREAM, False)])
        text(s, Inches(8.15), top + Inches(0.28), Inches(4.3), Inches(0.35),
             [(value, 16, GOLD, True)])
        text(s, Inches(8.15), top + Inches(0.64), Inches(4.3), Inches(0.3),
             [(limit, 9.5, MUTED, False)])

    text(s, Inches(0.85), Inches(5.75), Inches(11.4), Inches(0.5),
         [("Вывод получен прогоном в репозитории проекта; замеры — на демонстрационном "
           "наборе, а не на промышленном объёме.", 10.5, MUTED, False)], line=1.25)
    footer(s, n)


def slide_defects(prs, n: int) -> None:
    """Что нашли при испытаниях и что изменилось."""
    s = blank(prs)
    background(s)
    header(s, "испытания", "Дефекты: что было и что стало")

    rows = [
        ("D-02", "оценка не учитывала веса эффектов 1,0 и 0,4", "введены веса и пересчёт накоплений"),
        ("D-03", "накопление однотипных эффектов не считалось", "добавлена функция поиска накоплений"),
        ("D-05", "синергия маскировала противопоказание", "введён приоритет типов правил"),
        ("D-06", "балансировка смотрела только первое вещество партии", "перебор по всем веществам партии"),
        ("D-01", "даты писались в миллисекундах, читались в секундах", "все колонки на timestamp_ms"),
    ]
    grid_rows(s, Inches(0.85), Inches(1.85), Inches(11.6),
              ["№", "Что было", "Что исправлено"], rows, [0.8, 6.5, 4.3], row_h=0.66)

    text(s, Inches(0.85), Inches(5.55), Inches(11.4), Inches(0.7),
         [("Всего найдено 10 дефектов: три высокого приоритета меняли результат расчёта, "
           "остальные — интерфейс и данные. Каждый закрыт тестом или повторной проверкой.",
           10.5, MUTED, False)], line=1.28)
    footer(s, n)


def slide_dataset(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "демонстрационный набор", "Что занесено в справочники")

    items = [
        ("10", "растений"),
        ("12", "активных соединений"),
        ("41", "эффект (22 основных и 19 дополнительных)"),
        ("16", "норм дозировок с источниками"),
        ("8", "правил совместимости"),
        ("3", "версии рецептур с оценками 59, 59 и 55"),
    ]
    for i, (value, label) in enumerate(items):
        y = Inches(1.9 + i * 0.74)
        card(s, Inches(0.85), y, Inches(11.6), Inches(0.62), fill=None)
        text(s, Inches(1.2), y + Inches(0.09), Inches(1.2), Inches(0.4),
             [(value, 20, GOLD, True)])
        text(s, Inches(2.5), y + Inches(0.16), Inches(9.6), Inches(0.35),
             [(label, 12, CREAM, False)])

    text(s, Inches(0.85), Inches(6.4), Inches(11.4), Inches(0.4),
         [("Эти же числа видны в разделе «Данные» на слайде 6 — набор не вымышленный.",
           10.5, MUTED, False)])
    footer(s, n)


def slide_team(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    header(s, "команда", "Кто за что отвечал")

    team = [
        ("Рыбин М. А.", "аналитик, руководитель разработки и справочная база"),
        ("Васильев М. В.", "база данных: схема, запросы, целостность"),
        ("Цыбенов Д. Д.", "серверная логика: расчёт, версии, права"),
        ("Васильев Т. В.", "интерфейс: экраны, конструктор, экспорт"),
        ("Саая А. С.", "испытания, развёртывание, документация"),
    ]
    for i, (name, role) in enumerate(team):
        y = Inches(1.95 + i * 0.86)
        card(s, Inches(0.85), y, Inches(11.6), Inches(0.72), fill=None)
        text(s, Inches(1.2), y + Inches(0.12), Inches(2.9), Inches(0.35),
             [(f"{i + 1}.  {name}", 13.5, CREAM, True)])
        text(s, Inches(4.3), y + Inches(0.14), Inches(7.9), Inches(0.35),
             [(role, 12, MUTED, False)])

    footer(s, n)


def slide_final(prs, n: int) -> None:
    s = blank(prs)
    background(s)
    text(s, Inches(0.85), Inches(1.15), Inches(11.4), Inches(0.35),
         [("ИТОГИ", 12, GOLD, True)])
    text(s, Inches(0.85), Inches(1.55), Inches(11.4), Inches(1.5),
         [("Одиннадцать требований —\nодиннадцать подтверждений", 38, CREAM, True)], line=1.1)

    stats = [("11 / 11", "требований ТЗ выполнено"), ("140", "автотестов проходят"),
             ("19", "экранов в системе")]
    for i, (value, label) in enumerate(stats):
        x = Inches(0.85 + i * 3.95)
        text(s, x, Inches(3.4), Inches(3.5), Inches(0.7), [(value, 28, GOLD, True)])
        text(s, x, Inches(4.1), Inches(3.5), Inches(0.5), [(label, 11.5, MUTED, False)])

    rect(s, Inches(0.85), Inches(5.15), Inches(0.62), Inches(0.035), GOLD)
    text(s, Inches(0.85), Inches(5.45), Inches(7.6), Inches(0.45),
         [("Спасибо за внимание", 24, CREAM, True)])
    text(s, Inches(0.85), Inches(6.0), Inches(7.6), Inches(0.35),
         [("Готовы ответить на вопросы", 14, MUTED, False)])
    text(s, Inches(9.0), Inches(5.4), Inches(3.5), Inches(0.9),
         [("Пояснительная записка,\nматериалы к защите\nи сценарии — в комплекте",
           10, MUTED, False)], line=1.25)


def build() -> Path:
    prs = Presentation()
    prs.slide_width = W
    prs.slide_height = H

    slide_title(prs)
    slide_problem(prs, 2)
    slide_solution(prs, 3)
    slide_volume(prs, 4)
    slide_stack(prs, 5)
    slide_db_screen(prs, 6)
    slide_db_code(prs, 7)
    slide_dose(prs, 8)
    slide_rules(prs, 9)
    slide_score(prs, 10)
    slide_screens(prs, 11)
    slide_constructor(prs, 12)
    slide_plant(prs, 13)
    slide_product(prs, 14)
    slide_tests_table(prs, 15)
    slide_tests_run(prs, 16)
    slide_defects(prs, 17)
    slide_dataset(prs, 18)
    slide_team(prs, 19)
    slide_final(prs, 20)

    notes = [
        "Приветствие: тема, группа из пяти человек, роль руководителя.",
        "Три следствия ручного расчёта: концентрация от 6 до 30 раз, норма на приём, эффекты складываются.",
        "Ключевое решение: растение — справочник, партия — физическое сырьё. Показать, что это даёт расчёту.",
        "Объём: 72 файла, 10 614 строк, 19 таблиц, 19 экранов, 140 тестов.",
        "Стек и причина выбора: общие типы, схема в коде, один файл базы.",
        "Открыть раздел «Данные»: видно 16 предметных таблиц и число записей в каждой.",
        "Показать фрагмент схемы: составной ключ, внешние ключи, норма на паре, source и confidence.",
        "Формула дозы и контрольный пример 2400 мг × 2,5 % = 60 мг при норме 50–150.",
        "Приоритет правил: противопоказание сильнее антагонизма, антагонизм сильнее синергии.",
        "Оценка: база 50 плюс вклады. Демо-версия 59: +10, −5, +5, −1.",
        "Девятнадцать экранов в шести группах — карта показывает объём интерфейса.",
        "Конструктор: состав слева, оценка и расшифровка справа, статус каждой дозы.",
        "Карточка растения: у нормы есть основание и достоверность, сырьё — отдельно.",
        "Карточка продукта: упаковка рисуется вектором, поля подставляются из версии.",
        "140 тестов по пяти модулям — числа совпадают с прогоном на следующем слайде.",
        "Показать реальный вывод прогона и замеры: вход, импорт, фильтрация.",
        "Дефекты, найденные испытаниями: три меняли расчёт, остальные — интерфейс и данные.",
        "Демонстрационный набор: 10 растений, 12 соединений, 41 эффект, 16 норм, 8 правил, 3 версии.",
        "Команда: пять человек, у каждого своя часть доклада.",
        "Итог: 11 из 11 требований подтверждены. Приглашение к вопросам.",
    ]
    for slide, note in zip(prs.slides, notes):
        slide.notes_slide.notes_text_frame.text = note

    prs.save(OUT)
    return OUT


if __name__ == "__main__":
    print("готово:", build())
