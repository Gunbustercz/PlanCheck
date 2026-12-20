#!/usr/bin/env python3
"""Generate crisp 24-bit RGB BMP branding assets for the Windows NSIS installer."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BUILD_DIR = ROOT / "build"
BUILD_DIR.mkdir(parents=True, exist_ok=True)
ICON_PATH = ROOT / "app-icon.png"


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for fp in candidates:
        if Path(fp).exists():
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


def make_vertical_gradient(width: int, height: int, top_rgb, mid_rgb, bottom_rgb) -> Image.Image:
    img = Image.new("RGB", (width, height))
    px = img.load()
    for y in range(height):
        t = y / max(1, height - 1)
        if t < 0.62:
            k = t / 0.62
            r = int(top_rgb[0] + (mid_rgb[0] - top_rgb[0]) * k)
            g = int(top_rgb[1] + (mid_rgb[1] - top_rgb[1]) * k)
            b = int(top_rgb[2] + (mid_rgb[2] - top_rgb[2]) * k)
        else:
            k = (t - 0.62) / 0.38
            r = int(mid_rgb[0] + (bottom_rgb[0] - mid_rgb[0]) * k)
            g = int(mid_rgb[1] + (bottom_rgb[1] - mid_rgb[1]) * k)
            b = int(mid_rgb[2] + (bottom_rgb[2] - mid_rgb[2]) * k)
        for x in range(width):
            px[x, y] = (r, g, b)
    return img


def generate_sidebar(filename: str, subtitle: str, accent_rgb, bottom_rgb):
    w, h = 164, 314
    base = make_vertical_gradient(w, h, (22, 33, 47), (32, 49, 68), bottom_rgb).convert("RGBA")
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Subtle technical blueprint grid matching the PlanCheck logo
    grid_color = (148, 178, 208, 22)
    for x in range(20, w, 24):
        draw.line([(x, 0), (x, h)], fill=grid_color, width=1)
    for y in range(20, h, 24):
        draw.line([(0, y), (w, y)], fill=grid_color, width=1)

    # Soft radial glow behind the app icon
    cx, cy = w // 2, 92
    for radius in range(62, 10, -2):
        alpha = int(28 * (1 - radius / 62))
        draw.ellipse(
            (cx - radius, cy - radius, cx + radius, cy + radius),
            fill=(accent_rgb[0], accent_rgb[1], accent_rgb[2], alpha),
        )

    # Crisp accent strip along bottom edge and right divider
    draw.rectangle((0, h - 5, w, h), fill=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 255))
    draw.line([(w - 1, 0), (w - 1, h)], fill=(255, 255, 255, 34), width=1)

    # Subtle caliper measurement witness lines at lower section
    line_col = (180, 206, 228, 70)
    draw.line([(28, 246), (136, 246)], fill=line_col, width=1)
    for tick_x in range(28, 137, 12):
        tick_h = 8 if (tick_x - 28) % 24 == 0 else 4
        draw.line([(tick_x, 246), (tick_x, 246 + tick_h)], fill=line_col, width=1)

    composed = Image.alpha_composite(base, overlay)

    # Paste centered high-res PlanCheck icon
    icon = Image.open(ICON_PATH).convert("RGBA").resize((84, 84), Image.Resampling.LANCZOS)
    composed.alpha_composite(icon, (cx - 42, cy - 42))

    # Crisp title and subtitle
    text_draw = ImageDraw.Draw(composed)
    title_font = load_font(19, bold=True)
    sub_font = load_font(10, bold=False)
    foot_font = load_font(9, bold=False)

    title = "PlanCheck"
    tb = text_draw.textbbox((0, 0), title, font=title_font)
    text_draw.text(((w - (tb[2] - tb[0])) // 2, 152), title, font=title_font, fill=(244, 248, 252, 255))

    sb = text_draw.textbbox((0, 0), subtitle, font=sub_font)
    text_draw.text(((w - (sb[2] - sb[0])) // 2, 179), subtitle, font=sub_font, fill=(176, 198, 218, 255))

    # Pill tag for DFQ / PDF / SPC with crisp contrast
    tag = "DFQ · PDF · SPC"
    tag_b = text_draw.textbbox((0, 0), tag, font=foot_font)
    tw = tag_b[2] - tag_b[0]
    th = tag_b[3] - tag_b[1]
    px0 = (w - tw) // 2 - 11
    py0 = 201
    pill_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    pill_draw = ImageDraw.Draw(pill_layer)
    pill_draw.rounded_rectangle(
        (px0, py0, px0 + tw + 22, py0 + th + 10),
        radius=10,
        fill=(255, 255, 255, 28),
        outline=(255, 255, 255, 72),
        width=1,
    )
    composed = Image.alpha_composite(composed, pill_layer)
    text_draw = ImageDraw.Draw(composed)
    text_draw.text((px0 + 11, py0 + 4), tag, font=foot_font, fill=(236, 250, 248, 255))

    footer = "GNU GPL v3"
    fb = text_draw.textbbox((0, 0), footer, font=foot_font)
    text_draw.text(((w - (fb[2] - fb[0])) // 2, h - 24), footer, font=foot_font, fill=(154, 176, 198, 200))

    rgb = composed.convert("RGB")
    out_path = BUILD_DIR / filename
    rgb.save(out_path, format="BMP")
    print(f"Generated {out_path} ({rgb.size[0]}x{rgb.size[1]}, {rgb.mode})")
    return rgb


def generate_header(filename: str):
    # NSIS MUI2 header bitmap: 150x57 px placed on the right side of the white header bar
    w, h = 150, 57
    img = Image.new("RGBA", (w, h), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Subtle slate accent bar along bottom right + crisp PlanCheck icon on the right
    draw.rectangle((0, h - 3, w, h), fill=(15, 118, 110, 255))
    icon = Image.open(ICON_PATH).convert("RGBA").resize((38, 38), Image.Resampling.LANCZOS)
    img.alpha_composite(icon, (w - 46, (h - 3 - 38) // 2))

    # Crisp subtle label left of icon
    title_font = load_font(12, bold=True)
    sub_font = load_font(8, bold=False)
    t_text = "PlanCheck"
    tb = draw.textbbox((0, 0), t_text, font=title_font)
    draw.text((w - 54 - (tb[2] - tb[0]), 13), t_text, font=title_font, fill=(28, 39, 53, 255))

    s_text = "Quality Control"
    sb = draw.textbbox((0, 0), s_text, font=sub_font)
    draw.text((w - 54 - (sb[2] - sb[0]), 30), s_text, font=sub_font, fill=(92, 108, 125, 255))

    rgb = img.convert("RGB")
    out_path = BUILD_DIR / filename
    rgb.save(out_path, format="BMP")
    print(f"Generated {out_path} ({rgb.size[0]}x{rgb.size[1]}, {rgb.mode})")
    return rgb


if __name__ == "__main__":
    generate_sidebar("installerSidebar.bmp", "Kontrola měření a kvality", (20, 184, 166), (15, 76, 82))
    generate_sidebar("uninstallerSidebar.bmp", "Odinstalace aplikace", (190, 18, 60), (42, 34, 48))
    generate_header("installerHeader.bmp")
