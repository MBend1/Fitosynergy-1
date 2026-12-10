"""
Повторное извлечение PPTX/PDF с принудительной UTF-8 декодировкой.
Часть файлов извлекалась как cp1251 — русский текст терялся.
"""
import re
import zipfile
from pathlib import Path

SRC = Path(r"C:\Users\PC\Desktop\Новая папка (4)")
OUT = Path(r"D:\Programs\OSPanel\home\Phyto\docs\_refs")
OUT.mkdir(parents=True, exist_ok=True)

NS = "{http://schemas.openxmlformats.org/drawingml/2006/main}"


def pptx_text(path: Path) -> str:
    """Читаем XML слайдов напрямую: python-pptx возвращает текст, но
    порядок и группировка параграфов зависят от версии — проще взять <a:t>."""
    out: list[str] = []
    with zipfile.ZipFile(path) as z:
        slides = sorted(
            (n for n in z.namelist() if re.match(r"ppt/slides/slide\d+\.xml$", n)),
            key=lambda n: int(re.search(r"(\d+)", n).group(1)),
        )
        for name in slides:
            idx = int(re.search(r"(\d+)", name).group(1))
            out.append(f"\n=== СЛАЙД {idx} ===")
            xml = z.read(name).decode("utf-8")
            # каждый параграф — отдельная строка
            for para in re.findall(r"<a:p>.*?</a:p>", xml, re.S):
                texts = re.findall(r"<a:t>(.*?)</a:t>", para, re.S)
                line = "".join(texts).strip()
                if line:
                    out.append(line)
    return "\n".join(out)


def docx_text(path: Path) -> str:
    """Извлекаем XML документа напрямую, чтобы не зависеть от кодировки вывода."""
    out: list[str] = []
    with zipfile.ZipFile(path) as z:
        xml = z.read("word/document.xml").decode("utf-8")
    # разбиваем на параграфы
    for para in re.findall(r"<w:p[ >].*?</w:p>", xml, re.S):
        # пропускаем пустые
        texts = re.findall(r"<w:t[^>]*>(.*?)</w:t>", para, re.S)
        line = "".join(texts).strip()
        if not line:
            continue
        # заголовки по стилю
        style = re.search(r'<w:pStyle w:val="([^"]+)"', para)
        prefix = ""
        if style:
            s = style.group(1)
            m = re.match(r"(?:Heading|Заголовок)(\d)", s)
            if m:
                prefix = "#" * min(int(m.group(1)), 6) + " "
        line = (
            line.replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", '"')
            .replace("&apos;", "'")
        )
        out.append(prefix + line)
    return "\n".join(out)


def main() -> None:
    for f in sorted(SRC.iterdir()):
        if not f.is_file():
            continue
        suf = f.suffix.lower()
        if suf not in (".docx", ".pptx"):
            continue
        try:
            text = docx_text(f) if suf == ".docx" else pptx_text(f)
            dest = OUT / (re.sub(r"[^\w\-]+", "_", f.stem) + ".txt")
            dest.write_text(text, encoding="utf-8")
            # проверка: русский текст присутствует
            has_cyr = bool(re.search(r"[А-Яа-яЁё]{4}", text))
            print(f"{'OK ' if has_cyr else 'BAD'} {f.name:44s} {len(text):7d} символов")
        except Exception as exc:  # noqa: BLE001
            print(f"ERR {f.name}: {exc}")


if __name__ == "__main__":
    main()
