"""Konturen des Schriftzugs "Pondshare" aus Instrument Sans wght=600 ziehen."""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.misc.transform import Transform
import os

# Relativ zum Projekt, nicht zum Rechner, auf dem es zufaellig einmal lief.
WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

SRC = os.path.join(WURZEL, "public/fonts/instrument-sans-latin.woff2")
TEXT = "Pondshare"
TRACKING = -0.025  # -2,5 % laut Styleguide

f = TTFont(SRC)
print("axes:", [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in f["fvar"].axes])
f = instantiateVariableFont(f, {"wght": 600}, inplace=True, updateFontNames=False)

upem = f["head"].unitsPerEm
cmap = f.getBestCmap()
gs = f.getGlyphSet()
hmtx = f["hmtx"]

print("upem", upem)
print("ascender/descender", f["hhea"].ascender, f["hhea"].descender)
print("capHeight", f["OS/2"].sCapHeight, "xHeight", f["OS/2"].sxHeight)

# Kerning gibt es in Instrument Sans ueber GPOS; wir holen die Paare aus kern/GPOS falls vorhanden.
kern = {}
if "GPOS" in f:
    from fontTools.feaLib.builder import Builder  # noqa: F401  (nur Verfuegbarkeitstest)
    try:
        from fontTools.otlLib.maxContextCalc import maxCtxFont  # noqa: F401
    except Exception:
        pass

# einfacher Weg: ueber harfbuzz haben wir nicht; nutzen GPOS PairPos direkt
def collect_kern(font):
    pairs = {}
    if "GPOS" not in font:
        return pairs
    gpos = font["GPOS"].table
    for lookup in gpos.LookupList.Lookup:
        if lookup.LookupType == 9:  # Extension
            subs = []
            for st in lookup.SubTable:
                subs.append(st.ExtSubTable)
            ltype = subs[0].LookupType if subs else None
        else:
            subs = lookup.SubTable
            ltype = lookup.LookupType
        if ltype != 2:
            continue
        for st in subs:
            if st.Format == 1:
                for gi, first in enumerate(st.Coverage.glyphs):
                    ps = st.PairSet[gi]
                    for rec in ps.PairValueRecord:
                        v = rec.Value1
                        if v and getattr(v, "XAdvance", 0):
                            pairs[(first, rec.SecondGlyph)] = v.XAdvance
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs
                c2 = st.ClassDef2.classDefs
                cov = set(st.Coverage.glyphs)
                for g1 in cov:
                    k1 = c1.get(g1, 0)
                    for g2, k2 in list(c2.items()) + [(g, 0) for g in []]:
                        try:
                            rec = st.Class1Record[k1].Class2Record[k2]
                        except IndexError:
                            continue
                        v = rec.Value1
                        if v and getattr(v, "XAdvance", 0):
                            pairs[(g1, g2)] = v.XAdvance
    return pairs

kern = collect_kern(f)
print("kern pairs:", len(kern))

glyphs = [cmap[ord(c)] for c in TEXT]
tracking_units = TRACKING * upem

paths = []
x = 0.0
for i, gname in enumerate(glyphs):
    pen = SVGPathPen(gs, ntos=lambda v: f"{v:.2f}")
    tp = TransformPen(pen, Transform(1, 0, 0, -1, x, 0))  # y spiegeln -> SVG
    gs[gname].draw(tp)
    d = pen.getCommands()
    if d:
        paths.append(d)
    adv = hmtx[gname][0]
    k = kern.get((gname, glyphs[i + 1]), 0) if i + 1 < len(glyphs) else 0
    x += adv + k + tracking_units

print("advance total:", x)

# Tintenrand des gesamten Schriftzugs bestimmen
from fontTools.pens.boundsPen import BoundsPen

bx0 = by0 = 1e9
bx1 = by1 = -1e9
x = 0.0
for i, gname in enumerate(glyphs):
    bp = BoundsPen(gs)
    gs[gname].draw(bp)
    if bp.bounds:
        gx0, gy0, gx1, gy1 = bp.bounds
        bx0 = min(bx0, gx0 + x)
        bx1 = max(bx1, gx1 + x)
        by0 = min(by0, gy0)
        by1 = max(by1, gy1)
    adv = hmtx[gname][0]
    k = kern.get((gname, glyphs[i + 1]), 0) if i + 1 < len(glyphs) else 0
    x += adv + k + tracking_units

print("Tinte:", bx0, by0, bx1, by1, "Breite", bx1 - bx0, "Hoehe", by1 - by0)

with open("wordmark.json", "w") as fh:
    import json
    json.dump(
        {
            "upem": upem,
            "advance": x - tracking_units,
            "inkX0": bx0,
            "inkX1": bx1,
            "inkY0": by0,
            "inkY1": by1,
            "capHeight": f["OS/2"].sCapHeight,
            "ascender": f["hhea"].ascender,
            "descender": f["hhea"].descender,
            "paths": paths,
        },
        fh,
    )
print("geschrieben: wordmark.json")
