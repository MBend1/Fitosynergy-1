"""
Заглушки фото для растений, добавленных ради раздела 4.2.2 ТЗ
(у каждого соединения должен быть растение-источник).

Настоящих фотографий для них нет, а пустые кружки на карточках выглядят
как ошибка данных. Рисуется мягкий градиент в «ботанической» палитре
с силуэтом листа — этого достаточно, чтобы карточка читалась,
и это честная заглушка, а не выдуманное фото.

Запуск: python scripts/make_plant_images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "plants"
SIZE = 480

# палитра: (верхний цвет, нижний цвет, цвет листа)
PALETTE = {
    "curcuma": ((246, 208, 122), (196, 132, 32), (128, 74, 20)),
    "camellia": ((176, 214, 168), (58, 120, 74), (28, 78, 46)),
    "glycyrrhiza": ((206, 214, 184), (110, 132, 92), (62, 86, 52)),
    "piper": ((196, 178, 156), (92, 76, 60), (48, 38, 28)),
    "silybum": ((198, 208, 226), (104, 120, 152), (54, 66, 96)),
}


def vertical_gradient(top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    img = Image.new("RGB", (SIZE, SIZE))
    draw = ImageDraw.Draw(img)
    for y in range(SIZE):
        t = y / (SIZE - 1)
        color = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        draw.line([(0, y), (SIZE, y)], fill=color)
    return img


def draw_leaf(draw: ImageDraw.ImageDraw, color: tuple[int, int, int]) -> None:
    """Силуэт листа по центру: два зеркальных многоугольника и прожилка."""
    cx, cy = SIZE / 2, SIZE / 2
    w, h = SIZE * 0.30, SIZE * 0.46

    # контур листа — «ромб с изогнутыми боками»
    points = [
        (cx, cy - h),
        (cx + w * 0.75, cy - h * 0.45),
        (cx + w, cy),
        (cx + w * 0.7, cy + h * 0.5),
        (cx, cy + h),
        (cx - w * 0.7, cy + h * 0.5),
        (cx - w, cy),
        (cx - w * 0.75, cy - h * 0.45),
    ]
    draw.polygon(points, fill=color)

    # центральная прожилка и боковые
    lighter = tuple(min(255, c + 26) for c in color)
    draw.line([(cx, cy - h * 0.92), (cx, cy + h * 0.92)], fill=lighter, width=4)
    for i in range(1, 5):
        y = cy - h * 0.6 + i * h * 0.32
        spread = w * (0.55 - i * 0.07)
        draw.line([(cx, y), (cx + spread, y - h * 0.16)], fill=lighter, width=2)
        draw.line([(cx, y), (cx - spread, y - h * 0.16)], fill=lighter, width=2)


def build(name: str, top, bottom, leaf) -> None:
    img = vertical_gradient(top, bottom)

    # мягкое виньетирование: затемнение к краям
    vignette = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(vignette).ellipse(
        [-SIZE * 0.15, -SIZE * 0.15, SIZE * 1.15, SIZE * 1.15], fill=255
    )
    vignette = vignette.filter(ImageFilter.GaussianBlur(SIZE * 0.12))
    shade = Image.new("RGB", (SIZE, SIZE), (0, 0, 0))
    img = Image.composite(img, Image.blend(img, shade, 0.28), vignette)

    layer = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_leaf(ImageDraw.Draw(layer), tuple(leaf) + (200,))
    layer = layer.filter(ImageFilter.GaussianBlur(1.1))

    img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    path = OUT / f"{name}.jpg"
    img.save(path, "JPEG", quality=86, optimize=True)
    print(f"  создано: {path.name} ({path.stat().st_size // 1024} КБ)")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    print("Заглушки фото для новых растений:")
    for name, (top, bottom, leaf) in PALETTE.items():
        build(name, top, bottom, leaf)


if __name__ == "__main__":
    main()
