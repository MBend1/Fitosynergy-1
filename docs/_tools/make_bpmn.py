"""
BPMN- и UML-диаграммы процессов для курсовой работы.

Нотация (фигуры Graphviz):
    событие начала  — тонкий круг
    событие конца   — круг с толстой рамкой (peripheries=2)
    задача          — прямоугольник со скруглёнными углами
    шлюз            — ромб
    дорожка (lane)  — кластер с подписью роли
    поток сообщений — пунктирная стрелка

Два правила, без которых схема ломается:
1. Ребро, объявленное ВНУТРИ кластера, втягивает в этот кластер оба своих
   конца. Поэтому межролевые связи объявляются после закрытия всех дорожек.
2. Компоновка вертикальная (rankdir=TB). При горизонтальной цепочке из
   десяти шагов схема получается шириной 30 см и при вставке в портретную
   страницу шириной 15,5 см превращается в нечитаемую полоску.

Запуск: python make_bpmn.py
"""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

DOT = r"C:\Program Files\Graphviz\bin\dot.exe"
OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures")

HEAD = """
  graph [rankdir=TB, splines=spline, nodesep=0.30, ranksep=0.38,
         fontname="Arial", fontsize=12, pad=0.18, newrank=true];
  node  [fontname="Arial", fontsize=11];
  edge  [fontname="Arial", fontsize=9, color="#4A5568", arrowsize=0.7];
"""

TASK = ('shape=box, style="rounded,filled", fillcolor="#EAF2FB", '
        'color="#5B8DBE", penwidth=1.2, margin="0.14,0.06"')
TASK_SYS = ('shape=box, style="rounded,filled", fillcolor="#FDF3E3", '
            'color="#C98B2E", penwidth=1.2, margin="0.14,0.06"')
GW = ('shape=diamond, style="filled", fillcolor="#FFF8DC", color="#B8962E", '
      'penwidth=1.2, height=0.78, width=1.5, fontsize=9.5')
EV_START = ('shape=circle, style=filled, fillcolor="#2F6B3F", color="#2F6B3F", '
            'width=0.26, height=0.26, label=""')
EV_END = ('shape=circle, style=filled, fillcolor="#8B2E2E", color="#8B2E2E", '
          'peripheries=2, width=0.26, height=0.26, label=""')

LANE = ('style="filled,rounded", fillcolor="#F7F9FC", color="#CBD5E1", '
        'penwidth=1.1, fontsize=12, fontcolor="#334155", margin=10')

NOTE = ('shape=note, style="filled", fillcolor="#FDECEC", color="#C05252", '
        'fontcolor="#7A2020", fontsize=9')


def lane(name: str, title: str) -> str:
    # внутри кластера атрибуты задаются формой graph [...]:
    # разделение запятыми в свободной записи Graphviz не принимает
    return f'  subgraph cluster_{name} {{\n    label="{title}";\n    graph [{LANE}];\n'


def render(name: str, body: str) -> Path:
    src = f'digraph "{name}" {{\n{HEAD}\n{body}\n}}\n'
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp) / f"{name}.dot"
        p.write_text(src, encoding="utf-8")
        target = OUT / f"{name}.png"
        cmd = [DOT, "-Tpng", "-Gcharset=utf-8", "-Gdpi=170",
               str(p), "-o", str(target)]
        res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
        if res.returncode != 0:
            raise RuntimeError(f"{name}: {res.stderr[:600]}")
    from PIL import Image
    im = Image.open(target)
    w, h = im.size
    print(f"    {w}x{h} px, соотношение {h / w:.2f}")
    return target


# ===========================================================================
# 1. BPMN «как есть» — ручной процесс
# ===========================================================================
def bpmn_as_is() -> Path:
    body = f"""
{lane("tech", "Технолог рецептур")}
      start [{EV_START}];
      t1 [{TASK}, label="Изучить литературу\\nи подобрать сырьё"];
      t2 [{TASK}, label="Составить рецептуру\\nв таблице"];
      t3 [{TASK}, label="Рассчитать содержание\\nвеществ вручную"];
      t4 [{TASK}, label="Скорректировать\\nмассы"];
      t5 [{TASK}, label="Проверить совместимость\\nвручную"];
      t6 [{TASK}, label="Передать рецептуру\\nна проверку"];
      g1 [{GW}, label="все дозы\\nв норме?"];
      start -> t1 -> t2 -> t3 -> g1;
      g1 -> t4 [label=" нет"];
      t4 -> t3;
      g1 -> t5 [label=" да"];
      t5 -> t6;
    }}
{lane("check", "Специалист по проверке")}
      t7 [{TASK}, label="Проверить состав\\nи расчёт"];
      t8 [{TASK}, label="Вернуть\\nна доработку"];
      t9 [{TASK}, label="Утвердить\\nрецептуру"];
      g2 [{GW}, label="есть\\nзамечания?"];
      end [{EV_END}];
      t7 -> g2;
      g2 -> t8 [label=" да"];
      g2 -> t9 [label=" нет"];
      t9 -> end;
    }}

    // межролевые связи — вне дорожек, иначе они втягивают чужие задачи
    t6 -> t7 [style=dashed, label=" сообщение"];
    t8 -> t2 [style=dashed, label=" сообщение", constraint=false];

    note1 [{NOTE}, label="Расчёт и пересчёт\\nзанимают часы"];
    note2 [{NOTE}, label="Из 45 возможных пар\\nпроверяется часть"];
    note3 [{NOTE}, label="Обоснование расчёта\\nне сохраняется"];
    note1 -> t3 [style=dotted, arrowhead=none, color="#C05252"];
    note2 -> t5 [style=dotted, arrowhead=none, color="#C05252"];
    note3 -> t9 [style=dotted, arrowhead=none, color="#C05252"];
"""
    return render("bpmn01_as_is", body)


# ===========================================================================
# 2. BPMN «как будет» — процесс с системой
# ===========================================================================
def bpmn_to_be() -> Path:
    body = f"""
{lane("tech", "Технолог рецептур")}
      start [{EV_START}];
      t1 [{TASK}, label="Открыть конструктор,\\nзадать продукт"];
      t2 [{TASK}, label="Выбрать партии сырья\\nи задать массы"];
      t3 [{TASK}, label="Изучить расчёт,\\nоценку, предупреждения"];
      t4 [{TASK}, label="Скорректировать массы:\\nвручную или балансировкой"];
      t5 [{TASK}, label="Сохранить\\nверсию"];
      t6 [{TASK}, label="Экспортировать\\nкарточку"];
      g1 [{GW}, label="нужна\\nкорректировка?"];
      endt [{EV_END}];
      start -> t1 -> t2;
      t3 -> g1;
      g1 -> t4 [label=" да"];
      t4 -> t2 [constraint=false];
      g1 -> t5 [label=" нет"];
      t5 -> t6 -> endt;
    }}
{lane("sys", "Система «ФитоСинергия»")}
      s1 [{TASK_SYS}, label="Рассчитать содержание\\nвеществ"];
      s2 [{TASK_SYS}, label="Сопоставить\\nс нормативами"];
      s3 [{TASK_SYS}, label="Проверить совместимость\\nи накопление эффектов"];
      s4 [{TASK_SYS}, label="Сформировать оценку\\nи расшифровку"];
      s7 [{TASK_SYS}, label="Пересчитать и сохранить\\nснимок анализа"];
      s1 -> s2 -> s3 -> s4;
    }}

    // межролевые связи
    t2 -> s1 [style=dashed, label=" вызов"];
    s4 -> t3 [style=dashed, label=" результат"];
    t5 -> s7 [style=dashed, label=" вызов"];
    s7 -> t5 [style=dashed, label=" снимок", constraint=false];

    note1 [{NOTE}, label="Нормы дозировок и правила\\nсовместимости ведёт эксперт\\nв разделе «Данные»"];
    note2 [{NOTE}, label="Балансировка подбирает массы\\nпо границам норм. Если решения\\nнет — выводится предупреждение\\nс перечнем веществ вне нормы"];
    note1 -> s2 [style=dotted, arrowhead=none, color="#C05252", constraint=false];
    note2 -> t4 [style=dotted, arrowhead=none, color="#C05252", constraint=false];
"""
    return render("bpmn02_to_be", body)


# ===========================================================================
# 3. BPMN авторизация и разграничение доступа
# ===========================================================================
def bpmn_auth() -> Path:
    body = f"""
{lane("user", "Пользователь")}
      start [{EV_START}];
      u1 [{TASK}, label="Открыть раздел\\nсистемы"];
      u2 [{TASK}, label="Ввести логин\\nи пароль"];
      start -> u1;
    }}
{lane("sys", "Система")}
      g1 [{GW}, label="cookie\\nсессии есть?"];
      s1 [{TASK_SYS}, label="Проверить логин\\nи хеш пароля"];
      g2 [{GW}, label="данные\\nверны?"];
      s2 [{TASK_SYS}, label="Показать ошибку,\\nзаписать в журнал"];
      s3 [{TASK_SYS}, label="Создать сессию,\\nзаписать вход"];
      s4 [{TASK_SYS}, label="Проверить право\\nроли на раздел"];
      g3 [{GW}, label="право\\nесть?"];
      s5 [{TASK_SYS}, label="Страница отказа\\nв доступе"];
      s6 [{TASK_SYS}, label="Отдать страницу\\nраздела"];
      e1 [{EV_END}];
      e2 [{EV_END}];
      s1 -> g2;
      g2 -> s2 [label=" нет"];
      g2 -> s3 [label=" да"];
      s3 -> s4;
      s4 -> g3;
      g3 -> s5 [label=" нет"];
      g3 -> s6 [label=" да"];
      s5 -> e1;
      s6 -> e2;
      {{rank=same; s2; s3;}}
      {{rank=same; s5; s6;}}
    }}

    // межролевые связи
    u1 -> g1 [style=dashed, constraint=false, label=" запрос"];
    g1 -> u2 [style=dashed, label=" сессии нет"];
    u2 -> s1 [style=dashed, constraint=false];
    g1 -> s4 [label=" да", constraint=false];
    s2 -> u2 [style=dashed, label=" повтор", constraint=false];
    // якоря: держат дорожки рядом
    {{rank=same; u1; g1;}}
    {{rank=same; u2; s1;}}
"""
    return render("bpmn03_auth", body)


# ===========================================================================
# 4. BPMN импорт CSV
# ===========================================================================
def bpmn_import() -> Path:
    body = f"""
{lane("exp", "Эксперт")}
      start [{EV_START}];
      u1 [{TASK}, label="Выбрать файл CSV\\nпо шаблону"];
      u2 [{TASK}, label="Нажать\\n«Импортировать»"];
      start -> u1;
      u1 -> u2 [constraint=false];
      {{rank=same; u1; u2;}}
    }}
{lane("sys", "Система")}
      s1 [{TASK_SYS}, label="Проверить кодировку,\\nразобрать строки,\\nпроверить поля и ссылки"];
      g1 [{GW}, label="файл\\nкорректен?"];
      s2 [{TASK_SYS}, label="Показать отчёт\\nоб ошибках по строкам"];
      s3 [{TASK_SYS}, label="Открыть транзакцию\\nи записать строки"];
      g2 [{GW}, label="ошибка\\nзаписи?"];
      s4 [{TASK_SYS}, label="Откатить транзакцию,\\nсообщить: не сохранено\\nни одной строки"];
      s5 [{TASK_SYS}, label="Зафиксировать,\\nпоказать итог импорта"];
      er1 [{EV_END}];
      ok [{EV_END}];
      s1 -> g1;
      g1 -> s2 [label=" нет"];
      g1 -> s3 [label=" да"];
      s3 -> g2;
      g2 -> s4 [label=" да"];
      g2 -> s5 [label=" нет"];
      s4 -> er1;
      s5 -> ok;
      {{rank=same; s4; s5;}}
    }}

    // межролевые связи
    u2 -> s1 [style=dashed];
    s2 -> u1 [style=dashed, label=" отчёт", constraint=false];
"""
    return render("bpmn04_import", body)


# ===========================================================================
# 5. UML Activity — алгоритм расчёта доз
# ===========================================================================
def uml_activity_dose() -> Path:
    body = f"""
  start [{EV_START}];
  a1 [{TASK}, label="Получить позиции рецептуры\\nи состав партий"];
  a2 [{TASK}, label="Для каждого соединения\\nвычислить m = Σ (M × c / 100)"];
  a3 [{TASK}, label="Найти норму\\nдля соединения"];
  g1 [{GW}, label="норма\\nзадана?"];
  a4 [{TASK}, label="Статус\\n«норма не задана»"];
  g2 [{GW}, label="m > max?"];
  a5 [{TASK}, label="Статус\\n«выше нормы»"];
  g3 [{GW}, label="m < min?"];
  a6 [{TASK}, label="Статус\\n«ниже нормы»"];
  a7 [{TASK}, label="Статус\\n«в норме»"];
  j [shape=circle, style=filled, fillcolor="#4A5568", width=0.20, label=""];
  a8 [{TASK}, label="Сохранить вклад партий,\\nотсортировать по массе"];
  end [{EV_END}];

  start -> a1 -> a2 -> a3 -> g1;
  g1 -> g2 [label=" да"];
  g1 -> a4 [label=" нет"];
  g2 -> a5 [label=" да"];
  g2 -> g3 [label=" нет"];
  g3 -> a6 [label=" да"];
  g3 -> a7 [label=" нет"];
  a4 -> j; a5 -> j; a6 -> j; a7 -> j;
  j -> a8 -> end;
  {{rank=same; a4; a5; a6; a7;}}
"""
    return render("uml_activity_dose", body)


# ===========================================================================
# 6. UML State — жизненный цикл версии рецептуры
# ===========================================================================
def uml_state_version() -> Path:
    body = f"""
  node [shape=box, style="rounded,filled", fillcolor="#EAF2FB",
        color="#5B8DBE", penwidth=1.2, fontname="Arial", fontsize=11];
  edge [fontname="Arial", fontsize=9.5, color="#4A5568"];

  start [shape=circle, style=filled, fillcolor="#2F6B3F", color="#2F6B3F", width=0.26, label=""];
  stop  [shape=circle, style=filled, fillcolor="#8B2E2E", color="#8B2E2E",
         peripheries=2, width=0.26, label=""];

  draft1 [label="Черновик\\nрецептуры"];
  v1     [label="Версия 1\\nзафиксирована", fillcolor="#E4F2E6", color="#4C8C5A"];
  draft2 [label="Черновик на основе\\nверсии 1"];
  v2     [label="Версия 2\\nзафиксирована", fillcolor="#E4F2E6", color="#4C8C5A"];

  start  -> draft1;
  draft1 -> v1 [label=" сохранить\\n продукт"];
  v1 -> draft2 [label=" доработать\\n рецептуру"];
  draft2 -> v2 [label=" сохранить\\n продукт"];
  v2 -> stop;
  draft1 -> stop [label=" отменить", style=dashed, constraint=false];

  note [shape=note, style="filled", fillcolor="#FFFBEA", color="#C9A227",
        fontcolor="#6B5200", fontsize=9,
        label="Зафиксированную версию нельзя\\nизменить или удалить: снимок\\nанализа хранится вместе с ней.\\n\\nОценка версии 1 остаётся 59\\nи после создания версии 2."];
  v1 -> note [style=dotted, arrowhead=none, color="#C9A227", constraint=false];
  {{rank=same; v1; note;}}
"""
    return render("uml_state_version", body)


# ===========================================================================
def main() -> None:
    makers = [
        ("BPMN «как есть»", bpmn_as_is),
        ("BPMN «как будет»", bpmn_to_be),
        ("BPMN авторизация", bpmn_auth),
        ("BPMN импорт CSV", bpmn_import),
        ("UML Activity: расчёт доз", uml_activity_dose),
        ("UML State: версии", uml_state_version),
    ]
    for title, fn in makers:
        print(f"  {title}")
        p = fn()
        print(f"    -> {p.name} ({p.stat().st_size // 1024} КБ)")


if __name__ == "__main__":
    print("Диаграммы процессов:")
    main()
