"""Resume fonts for the PDF.

Helvetica, Times and Courier are PDF built-ins and come in Regular and Bold only. The other families are
open-source (SIL OFL 1.1) TrueType files built by tools/build_fonts.py into app/fonts, one file per weight,
the same outlines the live preview uses. Those have no italics, so the italic slot uses the regular weight.
"""
from __future__ import annotations

import os
from functools import lru_cache

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

FONT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "fonts")

BUILTIN = {
    "sans": ("Helvetica", "Helvetica-Bold", "Helvetica-Oblique"),
    "serif": ("Times-Roman", "Times-Bold", "Times-Italic"),
    "mono": ("Courier", "Courier-Bold", "Courier-Oblique"),
}
FAMILIES = ("poppins", "inter", "roboto", "opensans", "lato", "montserrat", "sourcesans3", "nunitosans",
            "worksans", "dmsans", "manrope", "ibmplexsans", "plusjakartasans")
WEIGHTS = (300, 400, 500, 600, 700)


def strong_weight(weight: int) -> int:
    """Names, headings and bold labels: Bold, or ExtraBold when the body text is already heavy."""
    return 800 if weight >= 600 else 700


@lru_cache(maxsize=None)
def _register(family: str, weight: int) -> str:
    name = f"{family}-{weight}"
    pdfmetrics.registerFont(TTFont(name, os.path.join(FONT_DIR, f"{name}.ttf")))
    return name


def font_set(font: str, weight: int = 400) -> tuple[str, str, str]:
    """(body, bold, italic) font names for a design's font and text weight."""
    if font in BUILTIN:
        reg, bold, ital = BUILTIN[font]
        if weight >= 600:  # built-ins have no Medium or SemiBold: heavy text uses Bold
            return bold, bold, ital.replace("-Oblique", "-BoldOblique").replace("-Italic", "-BoldItalic")
        return reg, bold, ital
    family = font if font in FAMILIES else "inter"
    reg = _register(family, weight)
    return reg, _register(family, strong_weight(weight)), reg
