"""Draw the Midnight Arcade enamel emblem and export the production PNG sizes."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

SIZE = 768
OUT = Path(__file__).resolve().parents[1] / "app" / "assets" / "pwa"


def point(x, y):
    return round(x * SIZE / 512), round(y * SIZE / 512)


def shape(canvas, points, color):
    ImageDraw.Draw(canvas).polygon([point(x, y) for x, y in points], fill=color)


def gradient(top, bottom):
    image = Image.new("RGBA", (SIZE, SIZE))
    draw = ImageDraw.Draw(image)
    for y in range(SIZE):
        t = y / (SIZE - 1)
        color = tuple(round(a + (b - a) * t) for a, b in zip(top, bottom))
        draw.line((0, y, SIZE, y), fill=(*color, 255))
    return image


def octagon(x0, y0, x1, y1, corner):
    return [(x0 + corner, y0), (x1 - corner, y0), (x1, y0 + corner),
            (x1, y1 - corner), (x1 - corner, y1), (x0 + corner, y1),
            (x0, y1 - corner), (x0, y0 + corner)]


def polygon_gradient(canvas, points, top, bottom):
    mask = Image.new("L", canvas.size)
    shape(mask, points, 255)
    canvas.paste(gradient(top, bottom), mask=mask)


def mark(canvas, shift):
    # A segmented cabinet dial. The clipped inner hole keeps the letter crisp at 16 px.
    outer = octagon(116, 121 + shift, 363, 373 + shift, 62)
    inner = octagon(169, 174 + shift, 310, 319 + shift, 33)
    rim = Image.new("L", canvas.size)
    shape(rim, outer, 255)
    shape(rim, inner, 0)
    tail = Image.new("L", canvas.size)
    shape(tail, [(252, 268 + shift), (282, 247 + shift), (392, 352 + shift),
                 (392, 386 + shift), (349, 386 + shift)], 255)
    mask = ImageChops.lighter(rim, tail)
    if shift:
        canvas.paste((8, 15, 23, 255), mask=mask)
        return
    canvas.paste(gradient((243, 254, 173), (139, 221, 80)), mask=mask)
    facet = Image.new("L", canvas.size)
    shape(facet, [(116, 311), (220, 360), (351, 330), (413, 388),
                  (406, 407), (174, 406)], 255)
    canvas.paste((132, 201, 82, 255), mask=ImageChops.multiply(mask, facet))
    shape(canvas, [(178, 121), (301, 121), (323, 143), (184, 143),
                   (144, 182), (116, 183)], (249, 255, 202, 255))
    shape(canvas, [(365, 99), (389, 122), (366, 145), (343, 122)],
          (168, 155, 255, 255))
    shape(canvas, [(365, 99), (389, 122), (364, 119), (343, 122)],
          (220, 208, 255, 255))


def design(maskable):
    canvas = Image.new("RGBA", (SIZE, SIZE))
    if maskable:
        canvas = gradient((21, 28, 48), (9, 14, 26))
    shape(canvas, octagon(25, 38, 487, 485, 86), (7, 11, 24, 255))
    polygon_gradient(canvas, octagon(24, 24, 488, 472, 87),
                     (151, 129, 238), (39, 43, 82))
    polygon_gradient(canvas, octagon(34, 34, 478, 462, 82),
                     (42, 44, 80), (17, 26, 43))
    polygon_gradient(canvas, octagon(49, 49, 463, 447, 73),
                     (42, 48, 80), (13, 26, 39))
    shape(canvas, [(73, 125), (125, 73), (245, 73), (188, 81),
                   (129, 81), (81, 129)], (120, 106, 180, 255))
    shape(canvas, [(373, 424), (428, 369), (428, 329), (436, 360),
                   (436, 373), (377, 432), (321, 432)], (64, 105, 117, 255))
    mark(canvas, 13)
    mark(canvas, 0)
    return canvas


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, pixels in [("favicon.png", 48), ("icon-192.png", 192),
                         ("icon-512.png", 512), ("icon-maskable-512.png", 512)]:
        icon = design("maskable" in name).resize((pixels, pixels), Image.Resampling.LANCZOS)
        if "maskable" in name:
            icon = icon.convert("RGB")
        icon.quantize(colors=192).save(OUT / name, optimize=True)
