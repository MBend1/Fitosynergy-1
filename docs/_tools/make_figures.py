"""
Генерация диаграмм для курсовой работы по АС «ФитоСинергия».

Рисуются напрямую через matplotlib (Graphviz в системе нет), поэтому
внешних зависимостей, кроме matplotlib, нет. Все подписи — по-русски,
шрифт — Times New Roman, чтобы диаграммы сочетались с текстом работы.
"""
from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, Rectangle

OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures")
OUT.mkdir(parents=True, exist_ok=True)

plt.rcParams["font.family"] = "Times New Roman"
plt.rcParams["mathtext.fontset"] = "stix"

INK = "#1f1f1f"
ACCENT = "#2f5d8a"
LIGHT = "#f2f2f2"


def _figure(w: float, h: float):
    fig, ax = plt.subplots(figsize=(w, h), dpi=200)
    ax.set_xlim(0, w)
    ax.set_ylim(0, h)
    ax.axis("off")
    return fig, ax


def box(ax, x, y, w, h, text, *, fc=LIGHT, ec=INK, fs=10, bold=False, round_=True):
    style = "round,pad=0.02,rounding_size=0.12" if round_ else "square,pad=0.02"
    patch = FancyBboxPatch(
        (x, y), w, h, boxstyle=style, linewidth=1.3, facecolor=fc, edgecolor=ec, zorder=2
    )
    ax.add_patch(patch)
    ax.text(
        x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
        fontweight="bold" if bold else "normal", zorder=3, wrap=True, color=INK,
    )
    return patch


def arrow(ax, p1, p2, *, style="-|>", ls="-", color=INK, lw=1.2, rad=0.0):
    ax.add_patch(
        FancyArrowPatch(
            p1, p2, arrowstyle=style, linestyle=ls, color=color, linewidth=lw,
            mutation_scale=13, connectionstyle=f"arc3,rad={rad}", zorder=1,
        )
    )


def save(fig, name: str):
    fig.savefig(OUT / name, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print(f"  {name}")


# ---------------------------------------------------------------------------
# 1. Диаграмма вариантов использования
# ---------------------------------------------------------------------------
def use_case() -> None:
    fig, ax = _figure(12, 9)
    ax.text(7.2, 8.65, "АС «ФитоСинергия»", ha="center", fontsize=13, fontweight="bold")

    # граница системы — оставляем зазор до актёров
    ax.add_patch(
        Rectangle((3.55, 0.35), 8.25, 7.9, fill=False, edgecolor=INK, linewidth=1.5, ls="--")
    )

    def actor(x, y, name, sub):
        ax.add_patch(plt.Circle((x, y + 0.55), 0.20, facecolor="white", edgecolor=INK, lw=1.4))
        ax.plot([x, x], [y + 0.35, y - 0.15], color=INK, lw=1.4)
        ax.plot([x - 0.32, x + 0.32], [y + 0.16, y + 0.16], color=INK, lw=1.4)
        ax.plot([x - 0.26, x], [y - 0.35, y - 0.15], color=INK, lw=1.4)
        ax.plot([x + 0.26, x], [y - 0.35, y - 0.15], color=INK, lw=1.4)
        ax.text(x, y - 0.62, name, ha="center", fontsize=9.5, fontweight="bold")
        ax.text(x, y - 0.86, sub, ha="center", fontsize=8, style="italic")
        return x, y

    a1 = actor(1.5, 7.0, "Разработчик", "технолог")
    a2 = actor(1.5, 4.3, "Эксперт", "фитохимик")
    a3 = actor(1.5, 1.7, "Администратор", "системы")

    R = 0.78
    col1 = [
        (5.2, 7.55, "Просмотреть\nсправочники"),
        (5.2, 5.95, "Сформировать\nрецептуру"),
        (5.2, 4.35, "Рассчитать\nдозы и совместимость"),
        (5.2, 2.75, "Сохранить\nверсию продукта"),
        (5.2, 1.15, "Экспортировать\nкарточку"),
    ]
    col2 = [
        (8.9, 7.55, "Вести нормы\nдозировок"),
        (8.9, 5.95, "Вести правила\nсовместимости"),
        (8.9, 4.35, "Импортировать\nданные из CSV"),
    ]
    col3 = [
        (11.1, 2.75, "Управлять\nпользователями"),
    ]

    for x, y, t in col1 + col2 + col3:
        ax.add_patch(plt.Circle((x, y), R, facecolor=LIGHT, edgecolor=ACCENT, lw=1.4, zorder=2))
        ax.text(x, y, t, ha="center", va="center", fontsize=7.6, zorder=3)

    def fan(a, targets, xstop, color="#8c8c8c"):
        """Веер линий от актёра к вариантам использования: все лучи выходят
        из одной точки, поэтому пересечений между собой не образуют."""
        ax_, ay_ = a
        for ux, uy in targets:
            # горизонтальный участок до колонки, затем вертикальный к кругу
            ax.plot([ax_ + 0.42, xstop], [ay_ + 0.02, ay_ + 0.02], color=color, lw=0.9, zorder=1)
            arrow(ax, (xstop, ay_ + 0.02), (ux - R - 0.02, uy), style="-", color=color, lw=0.9)

    # разработчик → вся левая колонка
    fan(a1, [(x, y) for x, y, _ in col1], 3.70)
    # эксперт → справочники и нормы/правила/импорт
    fan(a2, [(col1[0][0], col1[0][1])] + [(x, y) for x, y, _ in col2], 3.85, "#6f8fa8")
    # администратор → управление пользователями
    fan(a3, [(col3[0][0], col3[0][1])], 4.00, "#a8a86f")

    # «include» между вариантами использования
    arrow(ax, (5.72, 5.55), (5.60, 4.85), style="-|>", ls="--", lw=1.0)
    ax.text(5.80, 5.15, "«include»", fontsize=7, style="italic")

    save(fig, "ris01_use_case.png")


# ---------------------------------------------------------------------------
# 2. Диаграмма последовательности
# ---------------------------------------------------------------------------
def sequence() -> None:
    fig, ax = _figure(11, 7.2)
    lanes = [
        (1.1, "Разработчик"),
        (3.3, "Интерфейс\nконструктора"),
        (5.6, "Серверное\nдействие"),
        (7.9, "Расчётное\nядро"),
        (10.1, "База данных\nSQLite"),
    ]
    for x, name in lanes:
        box(ax, x - 0.85, 6.3, 1.7, 0.62, name, fs=8.5, bold=True)
        ax.plot([x, x], [0.5, 6.28], color="#b0b0b0", ls="--", lw=1.0)

    msgs = [
        (1.1, 3.3, 5.6, "Выбрать сырьё,\nзадать массу"),
        (3.3, 5.6, 5.0, "Запрос пересчёта"),
        (5.6, 7.9, 4.4, "calculateDoses(items, rows)"),
        (7.9, 5.6, 3.8, "Факт мг / статус дозы"),
        (5.6, 7.9, 3.2, "checkCompatibility, calculateScore"),
        (7.9, 5.6, 2.6, "Предупреждения, балл"),
        (5.6, 3.3, 2.0, "Отображение результата"),
        (1.1, 3.3, 1.35, "«Сохранить версию»"),
        (3.3, 5.6, 1.1, "saveProduct(черновик)"),
        (5.6, 10.1, 0.75, "INSERT версия + снимок анализа"),
    ]
    for x1, x2, y, text in msgs:
        arrow(ax, (x1, y), (x2, y))
        ax.text((x1 + x2) / 2, y + 0.13, text, ha="center", va="bottom", fontsize=8)

    save(fig, "ris02_sequence.png")


# ---------------------------------------------------------------------------
# 3. Контекстная диаграмма (IDEF0-подобная)
# ---------------------------------------------------------------------------
def context() -> None:
    fig, ax = _figure(11, 6.4)
    box(ax, 4.1, 2.5, 3.0, 1.5, "А0\nРазработка\nрецептуры фитопрепарата",
        fs=10.5, bold=True, fc="#e8eef5", ec=ACCENT)

    # вход
    box(ax, 0.3, 3.0, 1.9, 0.8, "Партии сырья\n(концентрация)", fs=8.5)
    arrow(ax, (2.25, 3.4), (4.05, 3.4))
    # управление
    ax.plot([5.6, 5.6], [6.05, 4.05], color=INK, lw=1.2)
    arrow(ax, (5.6, 4.05), (5.6, 4.0))
    ax.text(5.75, 5.9, "Нормы, правила совместимости (база знаний)", fontsize=8.5, va="top")
    # механизмы
    ax.plot([4.6, 4.6], [2.45, 1.2], color=INK, lw=1.2)
    arrow(ax, (4.6, 1.25), (4.6, 2.45))
    ax.text(4.75, 1.25, "Расчётное ядро, интерфейс конструктора", fontsize=8.5, va="bottom")
    # выход
    arrow(ax, (7.15, 3.4), (8.9, 3.4))
    box(ax, 8.95, 3.0, 1.9, 0.8, "Версия продукта\n(снимок анализа)", fs=8.5)

    save(fig, "ris03_context.png")


# ---------------------------------------------------------------------------
# 4. ER-диаграмма базы данных
# ---------------------------------------------------------------------------
def er() -> None:
    """ER-диаграмма: сетка 4×3 без пересечений.

    Сущности разложены так, чтобы связанные стояли рядом — связи рисуются
    короткими ортогональными отрезками, без длинных линий через всю схему.
    """
    fig, ax = _figure(13.5, 11.2)
    ax.set_xlim(0, 13.5)
    ax.set_ylim(-1.55, 9.65)

    ROW_H, HEAD = 0.245, 0.36

    def entity(x, y_top, name, fields, w, fc="#e8eef5"):
        h = HEAD + ROW_H * len(fields) + 0.10
        y = y_top - h
        ax.add_patch(Rectangle((x, y), w, h, facecolor="white", edgecolor=ACCENT, lw=1.3, zorder=2))
        ax.add_patch(Rectangle((x, y + h - HEAD), w, HEAD, facecolor=fc, edgecolor=ACCENT, lw=1.3, zorder=3))
        ax.text(x + w / 2, y + h - HEAD / 2, name, ha="center", va="center",
                fontsize=8.4, fontweight="bold", zorder=4)
        for i, f in enumerate(fields):
            ax.text(x + 0.10, y + h - HEAD - 0.10 - i * ROW_H, f,
                    ha="left", va="center", fontsize=7.2, zorder=4)
        return {"x": x, "y": y, "w": w, "h": h, "top": y_top, "right": x + w,
                "cy": y + h / 2, "cx": x + w / 2, "left": x}

    def hline(a, b, card, y=None, dx=0.16):
        """Горизонтальная связь правый край a → левый край b с подписью."""
        yy = y if y is not None else a["cy"]
        if yy == a["cy"] == b["cy"]:
            ax.plot([a["right"], b["left"]], [yy, yy], color=INK, lw=1.0, zorder=1)
        else:
            ax.plot([a["right"], a["right"] + dx], [a["cy"], a["cy"]], color=INK, lw=1.0, zorder=1)
            ax.plot([a["right"] + dx, a["right"] + dx], [a["cy"], yy], color=INK, lw=1.0, zorder=1)
            ax.plot([a["right"] + dx, b["left"]], [yy, yy], color=INK, lw=1.0, zorder=1)
        ax.text((a["right"] + b["left"]) / 2, yy + 0.07, card, fontsize=7, ha="center", va="bottom")

    def down(a, b, card, x=None, dx=0.16):
        """Вертикальная связь низ a → верх b."""
        xx = x if x is not None else a["cx"]
        ax.plot([xx, xx], [a["y"], b["top"]], color=INK, lw=1.0, zorder=1)
        ax.text(xx + 0.07, (a["y"] + b["top"]) / 2, card, fontsize=7, ha="left", va="center")

    # ---------------- строка 1: справочники растений и сырья ----------------
    plants = entity(0.25, 9.55, "plants", ["PK id", "latin_name", "ru_name", "family", "origin"], 2.75)
    mats = entity(3.55, 9.55, "raw_materials",
                  ["PK id", "FK plant_id", "FK material_type_id", "FK supplier_id", "name", "batch_number"], 3.15)
    doses = entity(7.25, 9.55, "dose_references",
                   ["PK id", "FK plant_id", "FK substance_id", "min_mg", "max_mg", "confidence"], 3.15)
    rules = entity(10.95, 9.55, "rules",
                   ["PK id", "type", "FK a_substance_id", "FK b_substance_id", "source"], 2.35)

    hline(plants, mats, "1:N")
    hline(plants, doses, "1:N", y=9.30)
    hline(mats, rules, "1:N")

    # ---------------- строка 2: вещества и связи «многие-ко-многим» ----------------
    subs = entity(0.25, 5.95, "substances",
                  ["PK id", "name", "substance_class", "cas_number"], 2.75)
    comp = entity(3.55, 5.95, "raw_material_substances",
                  ["PK FK raw_material_id", "PK FK substance_id", "content_percent"], 3.15, fc="#fdf1dc")
    eff = entity(7.25, 5.95, "substance_effects", ["PK id", "FK substance_id", "name", "rank"], 3.15)
    psrc = entity(10.95, 5.95, "plant_sources",
                  ["PK FK plant_id", "PK FK substance_id", "share"], 2.35, fc="#fdf1dc")

    down(mats, comp, "1:N", x=5.12)
    hline(subs, comp, "1:N")
    hline(subs, eff, "1:N", y=5.55)
    hline(subs, psrc, "1:N", y=5.25)

    # ---------------- строка 3: виды сырья, продукт, доступы ----------------
    types = entity(0.25, 2.55, "material_types",
                   ["PK id", "name", "kind", "measure_unit"], 2.75)
    prod = entity(3.55, 2.55, "products", ["PK id", "name", "kind"], 3.15)
    users = entity(7.25, 2.55, "users", ["PK id", "login", "role", "status"], 3.15, fc="#e9f5e9")
    sess = entity(10.95, 2.55, "sessions", ["PK token_hash", "FK user_id", "expires_at"], 2.35, fc="#e9f5e9")

    down(subs, types, "1:N", x=1.62)
    hline(users, sess, "1:N")

    # ---------------- строка 4: версии рецептуры ----------------
    vers = entity(0.25, -0.45, "recipe_versions",
                  ["PK id", "FK product_id", "version", "status"], 2.75)
    items = entity(3.55, -0.45, "recipe_items",
                   ["PK id", "FK version_id", "FK raw_material_id", "mass_mg"], 3.15)
    anls = entity(7.25, -0.45, "recipe_analyses",
                  ["PK id", "FK version_id", "score", "doses_json"], 3.15)

    down(prod, vers, "1:N", x=1.62)
    hline(vers, items, "1:N")
    hline(items, anls, "1:1")

    save(fig, "ris04_er.png")


# ---------------------------------------------------------------------------
# 5. Схема архитектуры
# ---------------------------------------------------------------------------
def architecture() -> None:
    fig, ax = _figure(11, 6.6)
    ax.text(5.5, 6.35, "Слоистая архитектура АС «ФитоСинергия»", ha="center", fontsize=11.5, fontweight="bold")

    layers = [
        (5.15, "Уровень представления\nReact 19 · компоненты Next.js App Router", "#e8eef5"),
        (3.75, "Уровень серверных действий\nServer Actions · проверка прав · Zod", "#eef5e8"),
        (2.35, "Уровень предметной логики\nдоз. ядро dose.ts · импорт CSV · роли", "#fdf1dc"),
        (0.95, "Уровень доступа к данным\nDrizzle ORM · схема · транзакции", "#f5e8ee"),
    ]
    for y, text, fc in layers:
        box(ax, 1.3, y, 8.4, 1.15, text, fs=9.5, fc=fc, ec=ACCENT)

    for y in (5.15, 3.75, 2.35):
        arrow(ax, (5.5, y), (5.5, y - 0.3), style="-", lw=1.2)

    box(ax, 9.95, 3.6, 1.0, 2.7, "SQLite\nфайл\napp.db", fs=8.5, fc="#e9f5e9")
    arrow(ax, (9.75, 1.5), (9.95, 2.6), style="-", lw=1.1, rad=-0.2)

    save(fig, "ris05_architecture.png")


# ---------------------------------------------------------------------------
# 6. Алгоритм расчёта доз (блок-схема)
# ---------------------------------------------------------------------------
def flowchart() -> None:
    """Блок-схема расчёта доз и присвоения статуса (раздел 4.2.4 ТЗ)."""
    fig, ax = _figure(9.5, 8.8)

    def term(x, y, w, h, text):
        box(ax, x, y, w, h, text, fs=8.5, fc="#e8eef5", ec=ACCENT)

    def proc(x, y, w, h, text):
        box(ax, x, y, w, h, text, fs=8.5, round_=False)

    def dec(x, y, w, h, text):
        ax.add_patch(
            plt.Polygon(
                [[x + w / 2, y + h], [x + w, y + h / 2], [x + w / 2, y], [x, y + h / 2]],
                closed=True, facecolor="#fdf1dc", edgecolor=INK, lw=1.3, zorder=2,
            )
        )
        ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=8, zorder=3)

    # основная вертикаль по центру x=2.85..6.95 (центр 4.9)
    term(3.85, 8.1, 2.1, 0.48, "Начало")
    proc(2.85, 7.05, 4.1, 0.68, "Ввод рецептуры:\nпартии сырья и массы, мг")
    proc(2.85, 5.95, 4.1, 0.72, "Для каждой партии и вещества:\nвзять содержание, %")
    proc(2.85, 4.85, 4.1, 0.72, "мг = Σ (масса × доля / 100)\nпо всем партиям рецептуры")
    dec(3.3, 3.55, 3.2, 0.95, "Норма для\nвещества есть?")

    # ветка «нормы нет»
    proc(7.35, 3.72, 1.95, 0.62, "статус\n«нет нормы»")

    dec(3.3, 2.15, 3.2, 0.95, "мг < min?")

    # статусы
    proc(0.15, 3.6, 2.5, 0.62, "статус\n«ниже нормы»")
    dec(3.3, 0.85, 3.2, 0.95, "мг > max?")
    proc(7.35, 1.0, 1.95, 0.62, "статус\n«выше нормы»")
    proc(0.15, 1.0, 2.5, 0.62, "статус\n«в норме»")

    proc(2.85, -0.55, 4.1, 0.62, "Правила совместимости,\nнакопление, оценка")

    # связи
    arrow(ax, (4.9, 8.1), (4.9, 7.73))
    arrow(ax, (4.9, 7.05), (4.9, 6.67))
    arrow(ax, (4.9, 5.95), (4.9, 5.57))
    arrow(ax, (4.9, 4.85), (4.9, 4.5))
    ax.text(5.05, 4.62, "да", fontsize=7.5)

    # нет нормы → вправо
    arrow(ax, (6.5, 4.02), (7.35, 4.02))
    ax.text(6.6, 4.15, "нет", fontsize=7.5)

    # есть норма → вниз к «мг < min»
    arrow(ax, (4.9, 3.55), (4.9, 3.1))
    ax.text(5.05, 3.25, "да", fontsize=7.5)

    # мг < min → да: «ниже нормы»
    arrow(ax, (3.3, 2.62), (2.65, 2.62))
    ax.text(3.38, 2.75, "да", fontsize=7.5)
    arrow(ax, (2.65, 2.62), (2.65, 3.6), style="-|>", lw=1.2)
    arrow(ax, (1.4, 2.62), (1.4, 3.6))
    ax.text(1.5, 3.05, "нет", fontsize=7.5)

    # нет → к «мг > max»
    arrow(ax, (4.9, 2.15), (4.9, 1.8))
    ax.text(5.05, 1.92, "нет", fontsize=7.5)

    # мг > max → да: «выше нормы»
    arrow(ax, (6.5, 1.32), (7.35, 1.32))
    ax.text(6.6, 1.45, "да", fontsize=7.5)

    # нет → «в норме»
    arrow(ax, (3.3, 1.32), (2.65, 1.32))
    ax.text(3.38, 1.45, "нет", fontsize=7.5)
    arrow(ax, (1.4, 1.32), (1.4, 1.0))

    # все ветки сходятся вниз
    arrow(ax, (4.9, 0.85), (4.9, 0.4))
    arrow(ax, (8.3, 3.72), (8.3, 0.07), style="-", lw=1.0)
    ax.plot([8.3, 6.95], [0.07, 0.07], color=INK, lw=1.0)
    arrow(ax, (6.95, 0.07), (6.95, -0.2))
    arrow(ax, (1.4, 1.0), (1.4, -0.2), style="-", lw=1.0)
    ax.plot([1.4, 2.85], [-0.2, -0.2], color=INK, lw=1.0)

    save(fig, "ris06_flowchart.png")


# ---------------------------------------------------------------------------
# 7. Схема разграничения ролей
# ---------------------------------------------------------------------------
def roles() -> None:
    fig, ax = _figure(11, 5.6)
    ax.text(5.5, 5.35, "Матрица прав доступа", ha="center", fontsize=11.5, fontweight="bold")

    roles_list = ["Разработчик", "Эксперт", "Администратор"]
    perms = [
        "Просмотр справочников",
        "Сборка рецептуры, версии",
        "Ведение норм и правил",
        "Раздел «Данные»",
        "Правка записей базы",
        "Импорт CSV",
        "Управление пользователями",
    ]
    # 0 — нет, 1 — да
    matrix = {
        "Разработчик": [1, 1, 0, 0, 0, 0, 0],
        "Эксперт": [1, 1, 1, 1, 0, 1, 0],
        "Администратор": [1, 1, 1, 1, 1, 1, 1],
    }

    x0, y0 = 3.3, 4.35
    dx, dy = 2.45, 0.62
    for j, r in enumerate(roles_list):
        box(ax, x0 + j * dx, y0 + 0.12, dx - 0.12, 0.48, r, fs=9, bold=True, fc="#e8eef5", ec=ACCENT)
    for i, p in enumerate(perms):
        y = y0 - i * dy
        ax.text(3.15, y + 0.24, p, ha="right", va="center", fontsize=8.6)
        for j, r in enumerate(roles_list):
            ok = matrix[r][i]
            ax.add_patch(
                Rectangle(
                    (x0 + j * dx, y), dx - 0.12, 0.48,
                    facecolor="#d8ecd8" if ok else "#f3d8d8", edgecolor="#cccccc", lw=0.7,
                )
            )
            ax.text(x0 + j * dx + (dx - 0.12) / 2, y + 0.24, "Да" if ok else "Нет",
                    ha="center", va="center", fontsize=8.2)

    save(fig, "ris07_roles.png")


def main() -> None:
    print("Генерация рисунков:")
    use_case()
    sequence()
    context()
    er()
    architecture()
    flowchart()
    roles()
    print(f"\nВсего: {len(list(OUT.glob('*.png')))} файлов в {OUT}")


if __name__ == "__main__":
    main()
