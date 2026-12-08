"""Generates the Pondshare brand assets as described in the style guide.

Grid 64 x 64, corner radius pond 17, shore 6.5 (stays closed all round),
centre 25/39, drop radius 6, wave rings radius 15 and 27, width 5.5.
"""
import json
import os

from PIL import Image, ImageDraw

# Relative to the project, not to the machine it happened to run on.
WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

OUT = os.path.join(WURZEL, "public")
BRAND = os.path.join(OUT, "brand")
os.makedirs(BRAND, exist_ok=True)

MOOR = "#2F4A3A"
WHITE = "#FFFFFF"

G = 64.0
TILE_R = 17.0
SHORE = 6.5
CX, CY = 25.0, 39.0

# Main variant: drop plus two wave rings
MAIN = dict(drop=6.0, rings=[15.0, 27.0], width=5.5)
# Small variant from 32 px down: one ring instead of two, stronger shapes
SMALL = dict(drop=7.0, rings=[18.0], width=7.0)


# --------------------------------------------------------------------------
# SVG
# --------------------------------------------------------------------------
def water_svg(spec, color, indent="    "):
    """The water shapes that are cut out — drop and rings."""
    p = [
        f'{indent}<circle cx="{CX:g}" cy="{CY:g}" r="{spec["drop"]:g}" fill="{color}"/>'
    ]
    for r in spec["rings"]:
        p.append(
            f'{indent}<circle cx="{CX:g}" cy="{CY:g}" r="{r:g}" fill="none" '
            f'stroke="{color}" stroke-width="{spec["width"]:g}"/>'
        )
    return "\n".join(p)


def mark_svg(spec, uid, fill="currentColor", size=None, extra_head=""):
    """The mark as a pure silhouette: pond in one colour, water cut out."""
    inner_r = TILE_R - SHORE
    side = G - 2 * SHORE
    dims = f'width="{size}" height="{size}" ' if size else ""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" {dims}viewBox="0 0 64 64" fill="none">{extra_head}
  <defs>
    <clipPath id="{uid}-ufer">
      <rect x="{SHORE:g}" y="{SHORE:g}" width="{side:g}" height="{side:g}" rx="{inner_r:g}"/>
    </clipPath>
    <mask id="{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" rx="{TILE_R:g}" fill="#fff"/>
      <g clip-path="url(#{uid}-ufer)">
{water_svg(spec, "#000", indent="        ")}
      </g>
    </mask>
  </defs>
  <rect width="64" height="64" rx="{TILE_R:g}" fill="{fill}" mask="url(#{uid})"/>
</svg>
"""


def app_icon_svg(spec, uid, pad_ratio=0.6):
    """App icon: white mark on the brand colour, 60 % of the area."""
    inner = 1024 * pad_ratio
    off = (1024 - inner) / 2
    s = inner / G
    inner_r = TILE_R - SHORE
    side = G - 2 * SHORE
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" fill="none">
  <defs>
    <clipPath id="{uid}-ufer">
      <rect x="{SHORE:g}" y="{SHORE:g}" width="{side:g}" height="{side:g}" rx="{inner_r:g}"/>
    </clipPath>
    <mask id="{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" rx="{TILE_R:g}" fill="#fff"/>
      <g clip-path="url(#{uid}-ufer)">
{water_svg(spec, "#000", indent="        ")}
      </g>
    </mask>
  </defs>
  <rect width="1024" height="1024" fill="{MOOR}"/>
  <g transform="translate({off:g} {off:g}) scale({s:.6f})">
    <rect width="64" height="64" rx="{TILE_R:g}" fill="{WHITE}" mask="url(#{uid})"/>
  </g>
</svg>
"""


# --------------------------------------------------------------------------
# Lockup: mark plus wordmark
# --------------------------------------------------------------------------
def build_lockup(fill="currentColor"):
    """Lockup with the measurements from the style guide (page 2).

    Mark height 1.25 em, centred on the cap height; distance to the
    wordmark 0.35 of the mark height.
    """
    wm = json.load(open("wordmark.json"))
    upem = wm["upem"]
    cap = wm["capHeight"]

    mark_h = 1.25 * upem
    gap = 0.35 * mark_h

    # Top edge of the mark above the baseline; SVG counts downwards.
    baseline = cap / 2 + mark_h / 2

    ink_w = wm["inkX1"] - wm["inkX0"]

    mark_scale = mark_h / G
    text_x = mark_h + gap - wm["inkX0"]  # the ink of the P starts after the gap
    total_w = mark_h + gap + ink_w
    total_h = mark_h

    inner_r = TILE_R - SHORE
    side = G - 2 * SHORE
    paths = "\n".join(
        f'    <path d="{d}"/>' for d in wm["paths"]
    )

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w:.0f} {total_h:.0f}" fill="none" role="img" aria-label="Pondshare">
  <defs>
    <clipPath id="ps-logo-ufer">
      <rect x="{SHORE:g}" y="{SHORE:g}" width="{side:g}" height="{side:g}" rx="{inner_r:g}"/>
    </clipPath>
    <mask id="ps-logo-mark" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
      <rect width="64" height="64" rx="{TILE_R:g}" fill="#fff"/>
      <g clip-path="url(#ps-logo-ufer)">
{water_svg(MAIN, "#000", indent="        ")}
      </g>
    </mask>
  </defs>
  <g transform="scale({mark_scale:.6f})">
    <rect width="64" height="64" rx="{TILE_R:g}" fill="{fill}" mask="url(#ps-logo-mark)"/>
  </g>
  <g transform="translate({text_x:.2f} {baseline:.2f})" fill="{fill}">
{paths}
  </g>
</svg>
"""


# --------------------------------------------------------------------------
# PNG
# --------------------------------------------------------------------------
SS = 16  # Ueberabtastung


def _rr(draw, box, r, fill):
    draw.rounded_rectangle(box, radius=r, fill=fill)


def render_mark(size, spec, color, bg=None, inset=1.0):
    """Rasterises the mark. bg=None keeps the water transparent."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    tile_px = s * inset
    off = (s - tile_px) / 2
    k = tile_px / G

    def P(v):
        return off + v * k

    # Base surface (the brand colour for the app icon, transparent otherwise)
    if bg is not None:
        d = ImageDraw.Draw(img)
        _rr(d, (0, 0, s - 1, s - 1), int(round(TILE_R * s / G)), bg)

    # Pond
    tile = Image.new("L", (s, s), 0)
    _rr(ImageDraw.Draw(tile), (P(0), P(0), P(G) - 1, P(G) - 1), TILE_R * k, 255)

    # Water
    water = Image.new("L", (s, s), 0)
    wd = ImageDraw.Draw(water)
    r = spec["drop"] * k
    wd.ellipse((P(CX) - r, P(CY) - r, P(CX) + r, P(CY) + r), fill=255)
    w = spec["width"] * k
    for rr_ in spec["rings"]:
        # Pillow draws the outline inwards, so the radius is widened by
        # half the width to put the ring on r as SVG does.
        rad = rr_ * k + w / 2
        wd.ellipse(
            (P(CX) - rad, P(CY) - rad, P(CX) + rad, P(CY) + rad),
            outline=255,
            width=int(round(w)),
        )

    # Shore: clip the water to the inset pond shape
    ufer = Image.new("L", (s, s), 0)
    _rr(
        ImageDraw.Draw(ufer),
        (P(SHORE), P(SHORE), P(G - SHORE) - 1, P(G - SHORE) - 1),
        (TILE_R - SHORE) * k,
        255,
    )
    water = Image.composite(water, Image.new("L", (s, s), 0), ufer)

    alpha = Image.composite(Image.new("L", (s, s), 0), tile, water)

    layer = Image.new("RGBA", (s, s), color)
    layer.putalpha(alpha)
    img = Image.alpha_composite(img, layer)
    return img.resize((size, size), Image.LANCZOS)


def hexrgb(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


# --------------------------------------------------------------------------
if __name__ == "__main__":
    # SVG files
    open(os.path.join(BRAND, "mark.svg"), "w").write(mark_svg(MAIN, "ps-mark"))
    open(os.path.join(BRAND, "mark-small.svg"), "w").write(
        mark_svg(SMALL, "ps-mark-sm")
    )
    open(os.path.join(BRAND, "app-icon.svg"), "w").write(
        app_icon_svg(MAIN, "ps-app")
    )
    open(os.path.join(BRAND, "logo.svg"), "w").write(build_lockup("currentColor"))
    open(os.path.join(BRAND, "logo-moor.svg"), "w").write(build_lockup(MOOR))
    open(os.path.join(BRAND, "logo-weiss.svg"), "w").write(build_lockup(WHITE))

    # Favicon SVG: follows the appearance of the operating system
    fav = mark_svg(
        SMALL,
        "ps-fav",
        fill=MOOR,
        extra_head="""
  <style>
    @media (prefers-color-scheme: dark) { .ps-tile { fill: #FFFFFF } }
  </style>""",
    ).replace(f'fill="{MOOR}" mask=', f'class="ps-tile" fill="{MOOR}" mask=')
    open(os.path.join(BRAND, "favicon.svg"), "w").write(fav)
    open(os.path.join(OUT, "favicon.svg"), "w").write(fav)

    # PNG with transparency — the mark alone in the brand colour
    for n in (512, 192, 32, 16):
        spec = SMALL if n <= 32 else MAIN
        render_mark(n, spec, hexrgb(MOOR)).save(
            os.path.join(BRAND, f"mark-{n}.png")
        )
    for n in (512, 192):
        render_mark(n, MAIN, hexrgb(WHITE)).save(
            os.path.join(BRAND, f"mark-weiss-{n}.png")
        )

    # App icon: white mark on the brand colour, 60 % of the area
    for n in (512, 192, 180):
        img = render_mark(n, MAIN, hexrgb(WHITE), bg=hexrgb(MOOR), inset=0.6)
        img.save(os.path.join(BRAND, f"app-icon-{n}.png"))
    render_mark(180, MAIN, hexrgb(WHITE), bg=hexrgb(MOOR), inset=0.6).save(
        os.path.join(OUT, "apple-touch-icon.png")
    )

    # favicon.ico — small variant in the brand colour
    ico = render_mark(64, SMALL, hexrgb(MOOR))
    ico.save(
        os.path.join(OUT, "favicon.ico"),
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
    )

    # Mail header: white wordmark on the brand colour as a PNG (2x)
    print("fertig")
