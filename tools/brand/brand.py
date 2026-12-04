"""Erzeugt die Pondshare-Markenassets nach der Konstruktion aus dem Styleguide.

Raster 64 x 64, Eckradius Teich 17, Ufer 6,5 (bleibt rundum geschlossen),
Mittelpunkt 25/39, Tropfen Radius 6, Wellenringe Radius 15 und 27, Staerke 5,5.
"""
import json
import os

from PIL import Image, ImageDraw

# Relativ zum Projekt, nicht zum Rechner, auf dem es zufaellig einmal lief.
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

# Hauptfassung: Tropfen + zwei Wellenringe
MAIN = dict(drop=6.0, rings=[15.0, 27.0], width=5.5)
# Kleinfassung ab 32 px: ein Ring statt zwei, kraeftigere Formen
SMALL = dict(drop=7.0, rings=[18.0], width=7.0)


# --------------------------------------------------------------------------
# SVG
# --------------------------------------------------------------------------
def water_svg(spec, color, indent="    "):
    """Die weggenommenen Wasserformen - Tropfen und Ringe."""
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
    """Bildzeichen als reine Silhouette: Teich in einer Farbe, Wasser ausgespart."""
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
    """App-Icon: weisses Bildzeichen auf Moor, 60 % der Flaeche."""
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
# Lockup: Bildzeichen + Schriftzug
# --------------------------------------------------------------------------
def build_lockup(fill="currentColor"):
    """Lockup nach den Massen aus dem Styleguide (Seite 2).

    Bildzeichenhoehe 1,25 em, mittig auf die Versalhoehe gestellt;
    Abstand zum Schriftzug 0,35 der Bildzeichenhoehe.
    """
    wm = json.load(open("wordmark.json"))
    upem = wm["upem"]
    cap = wm["capHeight"]

    mark_h = 1.25 * upem
    gap = 0.35 * mark_h

    # Oberkante Bildzeichen ueber der Grundlinie; SVG rechnet nach unten.
    baseline = cap / 2 + mark_h / 2

    ink_w = wm["inkX1"] - wm["inkX0"]

    mark_scale = mark_h / G
    text_x = mark_h + gap - wm["inkX0"]  # Tinte des P beginnt nach der Luecke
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
    """Bildzeichen rastern. bg=None -> Wasser transparent (Silhouette)."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    tile_px = s * inset
    off = (s - tile_px) / 2
    k = tile_px / G

    def P(v):
        return off + v * k

    # Grundflaeche (bei App-Icon der Moor-Grund, sonst durchsichtig)
    if bg is not None:
        d = ImageDraw.Draw(img)
        _rr(d, (0, 0, s - 1, s - 1), int(round(TILE_R * s / G)), bg)

    # Teich
    tile = Image.new("L", (s, s), 0)
    _rr(ImageDraw.Draw(tile), (P(0), P(0), P(G) - 1, P(G) - 1), TILE_R * k, 255)

    # Wasser
    water = Image.new("L", (s, s), 0)
    wd = ImageDraw.Draw(water)
    r = spec["drop"] * k
    wd.ellipse((P(CX) - r, P(CY) - r, P(CX) + r, P(CY) + r), fill=255)
    w = spec["width"] * k
    for rr_ in spec["rings"]:
        # Pillow zieht die Kontur nach innen - deshalb den Radius um die halbe
        # Staerke aufweiten, damit der Ring wie in SVG mittig auf r sitzt.
        rad = rr_ * k + w / 2
        wd.ellipse(
            (P(CX) - rad, P(CY) - rad, P(CX) + rad, P(CY) + rad),
            outline=255,
            width=int(round(w)),
        )

    # Ufer: Wasser auf die eingerueckte Teichform beschneiden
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
    # SVG-Dateien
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

    # Favicon-SVG: folgt der Darstellung des Betriebssystems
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

    # PNG mit Transparenz - Bildzeichen pur in Moor
    for n in (512, 192, 32, 16):
        spec = SMALL if n <= 32 else MAIN
        render_mark(n, spec, hexrgb(MOOR)).save(
            os.path.join(BRAND, f"mark-{n}.png")
        )
    for n in (512, 192):
        render_mark(n, MAIN, hexrgb(WHITE)).save(
            os.path.join(BRAND, f"mark-weiss-{n}.png")
        )

    # App-Icon: weisses Bildzeichen auf Moor, 60 % der Flaeche
    for n in (512, 192, 180):
        img = render_mark(n, MAIN, hexrgb(WHITE), bg=hexrgb(MOOR), inset=0.6)
        img.save(os.path.join(BRAND, f"app-icon-{n}.png"))
    render_mark(180, MAIN, hexrgb(WHITE), bg=hexrgb(MOOR), inset=0.6).save(
        os.path.join(OUT, "apple-touch-icon.png")
    )

    # favicon.ico - Kleinfassung in Moor
    ico = render_mark(64, SMALL, hexrgb(MOOR))
    ico.save(
        os.path.join(OUT, "favicon.ico"),
        sizes=[(16, 16), (32, 32), (48, 48), (64, 64)],
    )

    # E-Mail-Kopf: weisser Schriftzug auf Moor als PNG (2x)
    print("fertig")
