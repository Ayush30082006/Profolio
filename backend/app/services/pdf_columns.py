"""PDF layouts for the three two-column photo templates (sidebar, midnight, mocha).

Each page is drawn in two layers: the canvas paints the colour blocks and the photo, then
ReportLab frames flow the text into the columns, so the text stays selectable (ATS-friendly).
The live preview in frontend/src/components/ResumePreview.jsx mirrors these layouts.
"""
from __future__ import annotations

import base64
import io

from reportlab.lib import colors
from reportlab.lib.enums import TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (BaseDocTemplate, Flowable, Frame, FrameBreak, HRFlowable, KeepTogether,
                                NextPageTemplate, PageTemplate, Paragraph, Spacer, Table, TableStyle)

from ..schemas import Design, ResumeData
from .fonts import font_set
from .pdf import SECTION_TITLES, _Styles, _bullets, _dates, _e, _hung, _section

PW, PH = A4
AMBER = colors.HexColor("#f2b33d")
WHITE = colors.white
INK = colors.HexColor("#1d2433")

# which sections sit in the coloured side column
SIDE = {
    "sidebar": {"skills", "certifications"},
    "midnight": {"skills", "certifications", "extracurricular"},
    "mocha": {"skills", "education", "certifications"},
}
SUMMARY_TITLE = {"sidebar": "Profile", "midnight": "Profile", "mocha": "About Me"}
HEADER_SUMMARY_MAX = 520  # midnight puts a short summary next to the photo


# ---------------------------------------------------------------------------
# colour helpers: the side colour comes from the accent, kept dark enough for white text
# ---------------------------------------------------------------------------
def _lum(c: colors.Color) -> float:
    def ch(v):
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c.red) + 0.7152 * ch(c.green) + 0.0722 * ch(c.blue)


def _mix(a: colors.Color, b: colors.Color, t: float) -> colors.Color:
    return colors.Color(a.red + (b.red - a.red) * t, a.green + (b.green - a.green) * t, a.blue + (b.blue - a.blue) * t)


def side_colour(accent: str, max_lum: float = 0.06) -> colors.Color:
    """Darken the accent until white text on it reads at 7:1 or better (same rule as the preview)."""
    c = colors.HexColor(accent)
    for _ in range(30):
        if _lum(c) <= max_lum:
            break
        c = _mix(c, colors.black, 0.12)
    return c


def band_colour(side: colors.Color) -> colors.Color:
    """A lighter tone of the side colour that still keeps white text at 4.5:1 or better."""
    for t in (0.22, 0.16, 0.1, 0.05, 0.0):
        c = _mix(side, colors.white, t)
        if _lum(c) <= 0.17:
            return c
    return side


def _photo(data: ResumeData):
    url = data.personal.photo
    if not url or "," not in url:
        return None
    try:
        return ImageReader(io.BytesIO(base64.b64decode(url.split(",", 1)[1])))
    except Exception:  # a broken photo never stops the PDF
        return None


def _initials(name: str) -> str:
    parts = [p for p in (name or "").split() if p[:1].isalpha()]
    return ("".join(p[0] for p in parts[:2]) or "CV").upper()


def _monogram(c, x, y, w, h, name, fill, ink, font, circle=False):
    c.saveState()
    c.setFillColor(fill)
    if circle:
        c.circle(x + w / 2, y + h / 2, w / 2, stroke=0, fill=1)
    else:
        c.rect(x, y, w, h, stroke=0, fill=1)
    c.setFillColor(ink)
    size = w * 0.32
    c.setFont(font, size)
    c.drawCentredString(x + w / 2, y + h / 2 - size * 0.35, _initials(name))
    c.restoreState()


def _draw_photo(c, img, x, y, w, h, circle=False):
    c.saveState()
    if circle:
        p = c.beginPath()
        p.circle(x + w / 2, y + h / 2, w / 2)
        c.clipPath(p, stroke=0, fill=0)
    c.drawImage(img, x, y, w, h, preserveAspectRatio=False, mask="auto")
    c.restoreState()


# ---------------------------------------------------------------------------
# flowables
# ---------------------------------------------------------------------------
class _Dot(Flowable):
    """Timeline dot drawn on the right edge of its (narrow) table cell, over the timeline line."""

    def __init__(self, width: float, color, r: float = 3.2):
        super().__init__()
        self.width, self.color, self.r = width, color, r

    def wrap(self, aw, ah):
        return self.width, self.r * 2 + 3

    def draw(self):
        self.canv.setFillColor(self.color)
        self.canv.circle(self.width, self.r + 1.5, self.r, stroke=0, fill=1)


def _rule(color, width=26, thickness=2, before=1, after=6):
    return HRFlowable(width=width, thickness=thickness, color=color, hAlign="LEFT", spaceBefore=before, spaceAfter=after)


class _Look:
    """Paragraph styles for one column (dark side or light main)."""

    def __init__(self, design: Design, on_dark: bool, head_color, rule_color, bullet_color, full_rule=False):
        base = _Styles(design)
        reg, bold, ital = font_set(design.font, design.weight)
        fs = design.font_size
        text = WHITE if on_dark else INK
        soft = colors.Color(1, 1, 1, 0.82) if on_dark else colors.HexColor("#4a5160")
        self.fs, self.reg, self.bold, self.ital = fs, reg, bold, ital
        self.on_dark, self.head_color, self.rule_color, self.full_rule = on_dark, head_color, rule_color, full_rule
        self.heading = ParagraphStyle("h", fontName=bold, fontSize=fs + 3, leading=fs + 6, textColor=head_color,
                                      spaceBefore=fs * 1.1, spaceAfter=1)
        # reuse the single-column helpers with recoloured styles
        base.body = ParagraphStyle("b", fontName=reg, fontSize=fs, leading=fs * 1.36, textColor=text, alignment=TA_LEFT)
        base.bold_body = ParagraphStyle("bb", parent=base.body, fontName=bold)
        base.right = ParagraphStyle("r", parent=base.body, textColor=soft)
        base.small = ParagraphStyle("s", parent=base.body, fontName=ital, textColor=soft)
        base.bullet = ParagraphStyle("bl", parent=base.body, leading=fs * 1.3)
        base.accent = bullet_color
        self.s = base
        self.meta = ParagraphStyle("m", parent=base.body, fontSize=fs - 0.5, leading=(fs - 0.5) * 1.3, textColor=soft)
        self.label = ParagraphStyle("l", parent=base.body, fontSize=fs - 1.5, leading=(fs - 1.5) * 1.3, textColor=soft)
        self.just = ParagraphStyle("j", parent=base.body, alignment=TA_JUSTIFY)

    def head(self, title: str, width: float) -> list:
        rule = _rule(self.rule_color, width if self.full_rule else 26, 1.4 if self.full_rule else 2)
        return [Paragraph(_e(title.upper()), self.heading), rule]


def _timeline(rows: list[list], look: _Look, width: float, dot_color) -> Table:
    gut = 12
    data = [[_Dot(gut - 6, dot_color), r] for r in rows]
    t = Table(data, colWidths=[gut, width - gut], splitByRow=1)
    line = colors.Color(1, 1, 1, 0.35) if look.on_dark else colors.HexColor("#c9ced8")
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (0, -1), 0), ("RIGHTPADDING", (0, 0), (0, -1), 0),
        ("LEFTPADDING", (1, 0), (1, -1), 10), ("RIGHTPADDING", (1, 0), (1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LINEAFTER", (0, 0), (0, -1), 0.8, line),
    ]))
    return t


def _block(key: str, d: ResumeData, look: _Look, width: float, tpl: str, dot_color) -> list:
    s = look.s
    if key == "summary":
        return [_hung(d.summary, look.just)] if d.summary.strip() else []
    if key in ("experience", "education"):
        rows = []
        if key == "experience":
            for x in d.experience:
                if not (x.role or x.organization):
                    continue
                meta = " · ".join(v for v in [_dates(x.start, x.end), _e(x.organization)] if v)
                rows.append([Paragraph(_e(x.role or x.organization), s.bold_body), Paragraph(meta, look.meta)]
                            + _bullets(x.bullets, s))
        else:
            for e in d.education:
                if not (e.institution or e.degree):
                    continue
                deg = ", ".join(v for v in [e.degree, e.field] if v) + (f" — {e.score}" if e.score else "")
                rows.append([Paragraph(_e(e.institution), s.bold_body),
                             Paragraph(" · ".join(v for v in [_dates(e.start, e.end), _e(deg)] if v), look.meta)])
        if not rows:
            return []
        if tpl == "mocha" and key == "education":  # side column: no timeline, like the reference
            out = []
            for r in rows:
                out += r + [Spacer(1, 6)]
            return out
        return [_timeline(rows, look, width, dot_color)]
    if key == "projects":
        out = []
        for x in d.projects:
            if not (x.title or any(b.strip() for b in x.bullets)):
                continue
            out.append(Paragraph(_e(x.title), s.bold_body))
            link = f'<link href="https://{_e(x.link)}">{_e(x.link)}</link>' if x.link else ""
            meta = " · ".join(v for v in [_e(x.tech), link] if v)
            if meta:
                out.append(Paragraph(meta, look.meta))
            out += _bullets(x.bullets, s) + [Spacer(1, 5)]
        return out
    if key == "skills" and look.on_dark:
        out = []
        for g in d.skills:
            items = [i for i in g.items if i.strip()]
            if items:
                out.append(Paragraph(_e(g.category or "Skills"), s.bold_body))
                out.append(Paragraph(_e(", ".join(items)), look.meta))
                out.append(Spacer(1, 5))
        return out
    return _section(key, d, s, width)


def _contact(d: ResumeData, look: _Look) -> list:
    p = d.personal
    rows = [("Email", p.email), ("Phone", p.phone), ("Address", p.location),
            ("LinkedIn", p.linkedin), ("GitHub", p.github), ("Website", p.website)]
    out = []
    for label, v in rows:
        if v:
            val = _e(v) if label in ("Email", "Phone", "Address") else f'<link href="https://{_e(v)}">{_e(v)}</link>'
            out += [Paragraph(label, look.label), Paragraph(val, look.s.body), Spacer(1, 4)]
    return out


def _sections_for(design: Design, d: ResumeData, side: bool, tpl: str, skip: set) -> list[str]:
    keys = [k for k in design.section_order if k not in design.hidden_sections and k not in skip]
    return [k for k in keys if (k in SIDE[tpl]) == side]


def _title(key: str, d: ResumeData, tpl: str) -> str:
    if key == "summary":
        return SUMMARY_TITLE[tpl]
    if key == "skills":
        return "Skills"
    return SECTION_TITLES[key]


def _column(keys, d, look, width, tpl, dot_color) -> list:
    out = []
    for k in keys:
        block = _block(k, d, look, width, tpl, dot_color)
        if block:
            out.append(KeepTogether(look.head(_title(k, d, tpl), width) + block[:1]))
            out += block[1:]
    return out


# ---------------------------------------------------------------------------
def render_columns(d: ResumeData, design: Design) -> bytes:
    tpl = design.template
    reg, bold, _ = font_set(design.font, design.weight)
    fs = design.font_size
    side = side_colour(design.accent)
    img = _photo(d)
    name = d.personal.name or "Your Name"
    buf = io.BytesIO()
    doc = BaseDocTemplate(buf, pagesize=A4, leftMargin=0, rightMargin=0, topMargin=0, bottomMargin=0,
                          title=f"{name} - Resume", author=d.personal.name or "", subject="Resume", creator="ProFolio")

    dark_look = _Look(design, True, WHITE, AMBER if tpl == "midnight" else WHITE,
                      AMBER if tpl == "midnight" else WHITE, full_rule=tpl == "midnight")
    if tpl == "midnight":
        main_look = dark_look
    else:
        main_look = _Look(design, False, INK if tpl == "sidebar" else colors.HexColor("#3b3330"), side, side)

    name_st = ParagraphStyle("n", fontName=bold, fontSize=fs + 15, leading=fs + 17, textColor=WHITE)
    role_st = ParagraphStyle("ro", fontName=reg, fontSize=fs + 1, leading=fs + 5, textColor=colors.Color(1, 1, 1, .9))
    skip: set = set()
    story: list = [NextPageTemplate("later")]

    if tpl == "sidebar":
        SW, TOP = 205, 205
        frames = [Frame(22, 22, SW - 44, PH - TOP - 22 - 16, id="side", showBoundary=0),
                  Frame(SW + 28, 26, PW - SW - 28 - 30, PH - 26 - 36, id="main")]
        later = [Frame(SW + 28, 26, PW - SW - 28 - 30, PH - 26 - 36, id="main2")]

        def first(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, SW, PH, stroke=0, fill=1)
            if img:
                _draw_photo(c, img, 0, PH - TOP, SW, TOP)
            else:
                _monogram(c, 0, PH - TOP, SW, TOP, name, band_colour(side), WHITE, bold)

        def rest(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, SW, PH, stroke=0, fill=1)

        side_w = SW - 44
        story += [Paragraph(_e(name), name_st)]
        if d.target_role:
            story.append(Paragraph(_e(d.target_role.upper()), role_st))
        story.append(_rule(WHITE, 28, 1.5, 4, 10))
        contact = _contact(d, dark_look)
        if contact:
            story += dark_look.head("Contact", side_w) + contact
        story += _column(_sections_for(design, d, True, tpl, skip), d, dark_look, side_w, tpl, WHITE)
        story.append(FrameBreak())
        main_w = PW - SW - 58
        story += _column(_sections_for(design, d, False, tpl, skip), d, main_look, main_w, tpl, side)

    elif tpl == "midnight":
        HB = 205  # white header band
        short = d.summary.strip() and len(d.summary) <= HEADER_SUMMARY_MAX and "summary" not in design.hidden_sections
        if short:
            skip.add("summary")
        frames = [Frame(212, PH - HB + 10, PW - 212 - 38, HB - 10 - 26, id="head"),
                  Frame(38, 24, 178, PH - HB - 24 - 22, id="side"),
                  Frame(236, 24, PW - 236 - 38, PH - HB - 24 - 22, id="main")]
        later = [Frame(38, 30, PW - 76, PH - 60, id="main2")]

        def first(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, PW, PH - HB, stroke=0, fill=1)
            c.rect(0, PH - 16, 70, 16, stroke=0, fill=1)        # the dark corner tab of the reference
            x, y, s_ = 38, PH - HB + 30, 150
            if img:
                _draw_photo(c, img, x, y, s_, s_)
            else:
                _monogram(c, x, y, s_, s_, name, colors.HexColor("#e8ebf2"), side, bold)
            c.setStrokeColor(side)
            c.setLineWidth(2)
            c.rect(x, y, s_, s_, stroke=1, fill=0)
            c.setLineWidth(1.4)
            c.line(212, PH - HB + 22, PW - 38, PH - HB + 22)

        def rest(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, PW, PH, stroke=0, fill=1)

        hn = ParagraphStyle("hn", parent=name_st, textColor=INK, fontSize=fs + 14, leading=fs + 17)
        hr = ParagraphStyle("hr", parent=role_st, textColor=colors.HexColor("#3c4456"))
        hs = ParagraphStyle("hs", fontName=reg, fontSize=fs, leading=fs * 1.36, textColor=INK, alignment=TA_JUSTIFY,
                            spaceBefore=6)
        story += [Paragraph(_e(name), hn)]
        if d.target_role:
            story.append(Paragraph(_e(d.target_role), hr))
        if short:
            story.append(_hung(d.summary, hs))
        story.append(FrameBreak())
        side_w = 178
        contact = _contact(d, dark_look)
        if contact:
            story += dark_look.head("Contact Me", side_w) + contact
        story += _column(_sections_for(design, d, True, tpl, skip), d, dark_look, side_w, tpl, AMBER)
        story.append(FrameBreak())
        story += _column(_sections_for(design, d, False, tpl, skip), d, main_look, PW - 274, tpl, AMBER)

    else:  # mocha
        SW, B0, B1 = 220, PH - 222, PH - 62   # side column width, band bottom and top
        band = band_colour(side)
        frames = [Frame(SW + 26, B0 + 14, PW - SW - 52, B1 - B0 - 28, id="head"),
                  Frame(28, 24, SW - 56, B0 - 24 - 34, id="side"),
                  Frame(SW + 26, 24, PW - SW - 52, B0 - 24 - 18, id="main")]
        later = [Frame(SW + 26, 26, PW - SW - 52, PH - 60, id="main2")]

        def first(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, SW, PH, stroke=0, fill=1)
            c.setFillColor(band)
            c.rect(0, B0, PW, B1 - B0, stroke=0, fill=1)
            r = 80
            cx, cy = SW / 2, (B0 + B1) / 2
            c.setFillColor(WHITE)
            c.circle(cx, cy, r + 6, stroke=0, fill=1)
            if img:
                _draw_photo(c, img, cx - r, cy - r, 2 * r, 2 * r, circle=True)
            else:
                _monogram(c, cx - r, cy - r, 2 * r, 2 * r, name, side, WHITE, bold, circle=True)

        def rest(c, _doc):
            c.setFillColor(side)
            c.rect(0, 0, SW, PH, stroke=0, fill=1)

        mn = ParagraphStyle("mn", parent=name_st, fontSize=fs + 18, leading=fs + 21)
        story += [Spacer(1, 18), Paragraph(_e(name.upper()), mn)]
        if d.target_role:
            story.append(Paragraph(_e(d.target_role.upper()), ParagraphStyle("mr", parent=role_st, fontSize=fs + 3, leading=fs + 7)))
        story.append(FrameBreak())
        side_w = SW - 56
        contact = _contact(d, dark_look)
        if contact:
            story += dark_look.head("Contact Me", side_w) + contact
        story += _column(_sections_for(design, d, True, tpl, skip), d, dark_look, side_w, tpl, WHITE)
        story.append(FrameBreak())
        story += _column(_sections_for(design, d, False, tpl, skip), d, main_look, PW - SW - 52, tpl, side)

    doc.addPageTemplates([PageTemplate(id="first", frames=frames, onPage=first),
                          PageTemplate(id="later", frames=later, onPage=rest)])
    doc.build(story)
    return buf.getvalue()
