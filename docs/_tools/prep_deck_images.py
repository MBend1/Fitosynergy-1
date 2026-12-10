"""Подготовка изображений для презентации.

Кадры интерфейса приводятся к 16:9 (1600×900), чтобы вставляться в слайд
без искажений, а для титульного слайда готовится отдельная картинка банки
с прозрачностью по краям.
"""
from pathlib import Path

from PIL import Image, ImageEnhance

SRC = Path(r"D:\Programs\OSPanel\home\Phyto\phyto-web\temp-shots")
DST = Path(r"D:\Programs\OSPanel\home\Phyto\docs\figures\deck")
DST.mkdir(parents=True, exist_ok=True)

W, H = 1600, 900

# (имя, файл, верх области 1440×810)
FRAMES = [
    ("slide_product.png", "scr18_product_card.png", 150),
    ("slide_constructor.png", "scr12_constructor.png", 0),
    ("slide_plants.png", "scr02_plants.png", 60),
    ("slide_admin.png", "scr13_admin.png", 60),
    ("slide_materials.png", "scr04_material_card.png", 60),
]


def to_16x9(im: Image.Image, top: int) -> Image.Image:
    """Вырезает область 1440×810 с указанным верхом и масштабирует до 1600×900."""
    w, h = im.size
    top = max(0, min(top, h - 810))
    crop = im.crop((0, top, w, top + 810))
    return crop.resize((W, H), Image.LANCZOS)


for name, src, top in FRAMES:
    im = Image.open(SRC / src).convert("RGB")
    to_16x9(im, top).save(DST / name, "PNG", optimize=True)
    print(f"{name:24s} 1600x900")


# рабочие области крупным планом: без шапки, но с расчётом и статусами
def window(src: str, name: str, top: int) -> None:
    im = Image.open(SRC / src).convert("RGB")
    w, h = im.size
    top = max(0, min(top, h - 810))
    im.crop((0, top, w, top + 810)).resize((W, H), Image.LANCZOS).save(DST / name, "PNG", optimize=True)
    print(f"{name:24s} 1600x900 (срез с {top} px)")


window("scr12_constructor.png", "slide_constructor_work.png", 430)
window("scr03_plant_card.png", "slide_plant_norms.png", 400)
window("scr06_materials.png", "slide_materials_list.png", 120)
window("scr01_login.png", "slide_login.png", 60)

# Титульный слайд: банка с этикеткой, прозрачная слева и снизу
hero = Image.open(SRC / "scr18_product_card.png").convert("RGB").crop((70, 195, 470, 790))
hero = hero.resize((720, round(hero.height * 720 / hero.width)), Image.LANCZOS)
hero = ImageEnhance.Brightness(hero).enhance(0.92)
hero = ImageEnhance.Contrast(hero).enhance(1.05)

alpha = Image.new("L", hero.size, 255)
fade = int(hero.width * 0.34)
for x in range(fade):
    value = int(255 * (x / fade) ** 0.9)
    for y in range(hero.height):
        alpha.putpixel((x, y), value)
bottom = hero.height
for y in range(bottom - 90, bottom):
    k = (y - (bottom - 90)) / 90
    for x in range(hero.width):
        alpha.putpixel((x, y), int(alpha.getpixel((x, y)) * (1 - 0.55 * k)))

hero = hero.convert("RGBA")
hero.putalpha(alpha)
hero.save(DST / "slide_hero.png", "PNG", optimize=True)
print("slide_hero.png", hero.size)
