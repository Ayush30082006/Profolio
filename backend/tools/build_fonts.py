"""Build the resume fonts from the open-source files in backend/fonts-src (Google Fonts, SIL OFL 1.1).

For every font and weight it writes:
  backend/app/fonts/<id>-<weight>.ttf          used by ReportLab for the PDF
  frontend/public/fonts/<id>-<weight>.woff2    used by the live preview (same outlines, so they match)
Variable fonts are pinned to one weight (other axes at their defaults). Both outputs are trimmed to Latin
and Latin Extended plus the punctuation a resume needs, which keeps the web files small.

Run from backend/:  .venv/Scripts/python.exe tools/build_fonts.py   (needs fonttools and brotli)
"""
import os
import shutil
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "fonts-src")
OUT_PDF = os.path.join(ROOT, "app", "fonts")
OUT_WEB = os.path.join(ROOT, "..", "frontend", "public", "fonts")

WEIGHTS = [300, 400, 500, 600, 700, 800]
STATIC_NAMES = {300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold"}

# id: (source file, or "Family-{w}.ttf" for static families; licence file)
FONTS = {
    "poppins": ("Poppins-{w}.ttf", "OFL-poppins.txt"),
    "lato": ("Lato-{w}.ttf", "OFL-lato.txt"),
    "inter": ("Inter[opsz,wght].ttf", "OFL-inter.txt"),
    "roboto": ("Roboto[wdth,wght].ttf", "OFL-roboto.txt"),
    "opensans": ("OpenSans[wdth,wght].ttf", "OFL-opensans.txt"),
    "montserrat": ("Montserrat[wght].ttf", "OFL-montserrat.txt"),
    "sourcesans3": ("SourceSans3[wght].ttf", "OFL-sourcesans3.txt"),
    "nunitosans": ("NunitoSans[YTLC,opsz,wdth,wght].ttf", "OFL-nunitosans.txt"),
    "worksans": ("WorkSans[wght].ttf", "OFL-worksans.txt"),
    "dmsans": ("DMSans[opsz,wght].ttf", "OFL-dmsans.txt"),
    "manrope": ("Manrope[wght].ttf", "OFL-manrope.txt"),
    "ibmplexsans": ("IBMPlexSans[wdth,wght].ttf", "OFL-ibmplexsans.txt"),
    "plusjakartasans": ("PlusJakartaSans[wght].ttf", "OFL-plusjakartasans.txt"),
}

UNICODES = (
    list(range(0x20, 0x7F)) + list(range(0xA0, 0x180))   # Basic Latin, Latin-1, Latin Extended-A
    + list(range(0x2010, 0x2028)) + list(range(0x2030, 0x203B))  # dashes, quotes, bullets, ellipsis
    + [0x20AC, 0x20B9, 0x2122, 0x2190, 0x2192, 0x2022, 0x25CF, 0x00B7]  # euro, rupee, tm, arrows, dots
)


def instance(path: str, wght: int) -> TTFont:
    font = TTFont(path)
    if "fvar" not in font:
        return font
    limits = {}
    for ax in font["fvar"].axes:
        limits[ax.axisTag] = max(ax.minValue, min(ax.maxValue, wght)) if ax.axisTag == "wght" else ax.defaultValue
    return instancer.instantiateVariableFont(font, limits, updateFontNames=False)


def trim(font: TTFont) -> TTFont:
    opts = subset.Options()
    opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum", "lnum"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.glyph_names = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=UNICODES)
    s.subset(font)
    return font


def main() -> int:
    os.makedirs(OUT_PDF, exist_ok=True)
    os.makedirs(OUT_WEB, exist_ok=True)
    for d in (OUT_PDF, OUT_WEB):
        os.makedirs(os.path.join(d, "licences"), exist_ok=True)
    for fid, (src, lic) in FONTS.items():
        for w in WEIGHTS:
            path = os.path.join(SRC, src.format(w=STATIC_NAMES[w]))
            font = trim(instance(path, w))
            font.flavor = None
            font.save(os.path.join(OUT_PDF, f"{fid}-{w}.ttf"))
            font.flavor = "woff2"
            font.save(os.path.join(OUT_WEB, f"{fid}-{w}.woff2"))
        for d in (OUT_PDF, OUT_WEB):
            shutil.copyfile(os.path.join(SRC, lic), os.path.join(d, "licences", lic))
        print("built", fid)
    return 0


if __name__ == "__main__":
    sys.exit(main())
