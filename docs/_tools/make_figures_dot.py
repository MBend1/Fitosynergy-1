"""
Диаграммы, которые Graphviz делает точнее ручной отрисовки:
ER-диаграмма базы данных (связи «многие-ко-многим»), схема вариантов
использования и диаграмма последовательности.

Graphviz сам решает задачу раскладки, поэтому пересечений линий нет.
"""
from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures")
OUT.mkdir(parents=True, exist_ok=True)
DOT = r"C:\Program Files\Graphviz\bin\dot.exe"

FONT = "Times New Roman"


def render(source: str, name: str, fmt: str = "png", dpi: int = 200) -> None:
    """Рендер DOT в файл; вывод в PNG с нужным dpi."""
    path = OUT / name
    cmd = [DOT, f"-T{fmt}", f"-Gdpi={dpi}", "-o", str(path)]
    result = subprocess.run(cmd, input=source.encode("utf-8"), capture_output=True)
    if result.returncode != 0:
        raise RuntimeError(f"dot failed for {name}: {result.stderr.decode('utf-8', 'replace')}")
    print(f"  {name} ({path.stat().st_size // 1024} КБ)")


# ---------------------------------------------------------------------------
# ER-диаграмма
# ---------------------------------------------------------------------------
ER_DOT = f"""
digraph ER {{
  graph [rankdir=LR, splines=ortho, nodesep=0.30, ranksep=0.85, fontname="{FONT}",
         bgcolor="white", pad=0.3];
  node  [shape=plaintext, fontname="{FONT}"];
  edge  [fontname="{FONT}", fontsize=10, color="#555555", penwidth=1.1];

  plants [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>plants</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">latin_name</TD></TR>
      <TR><TD ALIGN="LEFT">ru_name</TD></TR>
      <TR><TD ALIGN="LEFT">family</TD></TR>
      <TR><TD ALIGN="LEFT">origin</TD></TR>
    </TABLE>>];

  substances [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>substances</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">name</TD></TR>
      <TR><TD ALIGN="LEFT">substance_class</TD></TR>
      <TR><TD ALIGN="LEFT">cas_number</TD></TR>
    </TABLE>>];

  material_types [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>material_types</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">name</TD></TR>
      <TR><TD ALIGN="LEFT">kind</TD></TR>
      <TR><TD ALIGN="LEFT">measure_unit</TD></TR>
    </TABLE>>];

  raw_materials [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>raw_materials</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK plant_id</TD></TR>
      <TR><TD ALIGN="LEFT">FK material_type_id</TD></TR>
      <TR><TD ALIGN="LEFT">FK supplier_id</TD></TR>
      <TR><TD ALIGN="LEFT">name</TD></TR>
      <TR><TD ALIGN="LEFT">batch_number</TD></TR>
    </TABLE>>];

  raw_material_substances [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#fdf1dc"><B>raw_material_substances</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK FK raw_material_id</TD></TR>
      <TR><TD ALIGN="LEFT">PK FK substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">content_percent</TD></TR>
    </TABLE>>];

  plant_sources [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#fdf1dc"><B>plant_sources</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK FK plant_id</TD></TR>
      <TR><TD ALIGN="LEFT">PK FK substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">share</TD></TR>
    </TABLE>>];

  dose_references [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>dose_references</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK plant_id</TD></TR>
      <TR><TD ALIGN="LEFT">FK substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">min_mg / max_mg</TD></TR>
      <TR><TD ALIGN="LEFT">confidence</TD></TR>
    </TABLE>>];

  substance_effects [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>substance_effects</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">name</TD></TR>
      <TR><TD ALIGN="LEFT">rank</TD></TR>
    </TABLE>>];

  rules [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>rules</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">type</TD></TR>
      <TR><TD ALIGN="LEFT">FK a_substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">FK b_substance_id</TD></TR>
      <TR><TD ALIGN="LEFT">source</TD></TR>
    </TABLE>>];

  products [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>products</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">name</TD></TR>
      <TR><TD ALIGN="LEFT">kind</TD></TR>
    </TABLE>>];

  recipe_versions [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>recipe_versions</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK product_id</TD></TR>
      <TR><TD ALIGN="LEFT">version</TD></TR>
      <TR><TD ALIGN="LEFT">status</TD></TR>
    </TABLE>>];

  recipe_items [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>recipe_items</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK version_id</TD></TR>
      <TR><TD ALIGN="LEFT">FK raw_material_id</TD></TR>
      <TR><TD ALIGN="LEFT">mass_mg</TD></TR>
    </TABLE>>];

  recipe_analyses [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e8eef5"><B>recipe_analyses</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">FK version_id</TD></TR>
      <TR><TD ALIGN="LEFT">score</TD></TR>
      <TR><TD ALIGN="LEFT">doses_json</TD></TR>
    </TABLE>>];

  users [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e9f5e9"><B>users</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK id</TD></TR>
      <TR><TD ALIGN="LEFT">login</TD></TR>
      <TR><TD ALIGN="LEFT">role</TD></TR>
      <TR><TD ALIGN="LEFT">status</TD></TR>
    </TABLE>>];

  sessions [label=<
    <TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="#2f5d8a">
      <TR><TD BGCOLOR="#e9f5e9"><B>sessions</B></TD></TR>
      <TR><TD ALIGN="LEFT">PK token_hash</TD></TR>
      <TR><TD ALIGN="LEFT">FK user_id</TD></TR>
      <TR><TD ALIGN="LEFT">expires_at</TD></TR>
    </TABLE>>];

  plants -> raw_materials [label="1 : N"];
  material_types -> raw_materials [label="1 : N"];
  raw_materials -> raw_material_substances [label="1 : N"];
  substances -> raw_material_substances [label="1 : N"];
  plants -> plant_sources [label="1 : N"];
  substances -> plant_sources [label="1 : N"];
  plants -> dose_references [label="1 : N"];
  substances -> dose_references [label="1 : N"];
  substances -> substance_effects [label="1 : N"];
  substances -> rules [label="1 : N"];
  products -> recipe_versions [label="1 : N"];
  recipe_versions -> recipe_items [label="1 : N"];
  raw_materials -> recipe_items [label="1 : N"];
  recipe_versions -> recipe_analyses [label="1 : 1"];
  users -> sessions [label="1 : N"];
}}
"""


# ---------------------------------------------------------------------------
# Диаграмма вариантов использования
# ---------------------------------------------------------------------------
UC_DOT = f"""
digraph UC {{
  graph [rankdir=LR, nodesep=0.22, ranksep=1.1, fontname="{FONT}", bgcolor="white", pad=0.3];
  node  [fontname="{FONT}", fontsize=11];
  edge  [fontname="{FONT}", fontsize=10, color="#777777"];

  subgraph cluster_sys {{
    label="АС «ФитоСинергия»";
    fontsize=13; fontname="{FONT}";
    style="dashed"; color="#333333"; margin=14;

    uc1 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Просмотреть\\nсправочники"];
    uc2 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Сформировать\\nрецептуру"];
    uc3 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Рассчитать дозы\\nи совместимость"];
    uc4 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Сохранить версию\\nпродукта"];
    uc5 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Экспортировать\\nкарточку (CSV)"];
    uc6 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Вести нормы\\nдозировок"];
    uc7 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Вести правила\\nсовместимости"];
    uc8 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Импортировать\\nданные CSV"];
    uc9 [shape=ellipse, style="filled", fillcolor="#f2f2f2", color="#2f5d8a",
         label="Управлять\\nпользователями"];
  }}

  developer [shape=box, style="filled", fillcolor="#e8eef5", color="#2f5d8a",
             label="Разработчик\\n(технолог)"];
  expert    [shape=box, style="filled", fillcolor="#e8eef5", color="#2f5d8a",
             label="Эксперт\\n(фитохимик)"];
  admin     [shape=box, style="filled", fillcolor="#e8eef5", color="#2f5d8a",
             label="Администратор"];

  developer -> uc1; developer -> uc2; developer -> uc4; developer -> uc5;
  expert -> uc1; expert -> uc6; expert -> uc7; expert -> uc8;
  admin -> uc9; admin -> uc6;

  uc2 -> uc3 [style=dashed, arrowhead=vee, label="«include»"];
  uc4 -> uc3 [style=dashed, arrowhead=vee, label="«include»"];
}}
"""


# ---------------------------------------------------------------------------
# Диаграмма последовательности
# ---------------------------------------------------------------------------
SEQ_DOT = f"""
digraph SEQ {{
  graph [rankdir=TB, nodesep=1.0, ranksep=0.9, fontname="{FONT}", bgcolor="white", pad=0.3];
  node  [shape=box, fontname="{FONT}", fontsize=11, style="filled",
         fillcolor="#e8eef5", color="#2f5d8a", width=2.6];
  edge  [fontname="{FONT}", fontsize=9.5, color="#333333"];

  developer [label="Разработчик"];
  ui        [label="Интерфейс конструктора"];
  action    [label="Серверное действие"];
  core      [label="Расчётное ядро dose.ts"];
  db        [label="База данных SQLite"];

  developer -> ui     [label=" 1. выбрать сырьё, задать массу"];
  ui        -> action [label=" 2. запрос пересчёта"];
  action    -> core   [label=" 3. calculateDoses()"];
  core      -> action [style=dashed, label=" 4. факт, мг и статус"];
  action    -> core   [label=" 5. checkCompatibility(),\\l    calculateScore()\\l"];
  core      -> action [style=dashed, label=" 6. предупреждения, балл"];
  action    -> ui     [style=dashed, label=" 7. результат"];
  ui        -> developer [style=dashed, label=" 8. дозы и оценка на экране"];
  developer -> ui     [label=" 9. «Сохранить версию»"];
  ui        -> action [label=" 10. saveProduct()"];
  action    -> db     [label=" 11. версия + снимок анализа"];
}}
"""


def main() -> None:
    print("Graphviz-диаграммы:")
    render(ER_DOT, "ris04_er.png")
    render(UC_DOT, "ris01_use_case.png")
    render(SEQ_DOT, "ris02_sequence.png")


if __name__ == "__main__":
    main()
