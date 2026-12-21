"""PDF generation with ReportLab: six templates (classic, modern, minimal, plus the two-column photo
templates sidebar, midnight and mocha in pdf_columns.py), choice of font,
font size, accent colour, section order and hidden sections. Text stays selectable (ATS-friendly)."""
from __future__ import annotations

import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.platypus import (HRFlowable, KeepTogether, ListFlowable, ListItem, Paragraph,
                                SimpleDocTemplate, Spacer, Table, TableStyle)

from ..schemas import Design, ResumeData

INK = colors.HexColor("#111111")  # letters stay black: the accent colours rules, bands and bullets only

from .fonts import font_set

SECTION_TITLES = {
    "summary": "Professional Summary", "education": "Education", "skills": "Technical Skills",
    "experience": "Experience", "projects": "Projects", "certifications": "Certifications",
    "achievements": "Achievements", "extracurricular": "Extracurricular Activities",
}


def _e(text: str) -> str:
    """Escape for ReportLab mini-markup and drop characters the base-14 fonts cannot draw."""
    text = (text or "").encode("cp1252", "replace").decode("cp1252")
    return escape(text)


_OPEN_QUOTES = "\"'\u201c\u2018\u00ab"


def _hung(text: str, style: ParagraphStyle) -> Paragraph:
    """Paragraph whose leading quote mark hangs outside the text block."""
    t = (text or "").lstrip()
    if t and t[0] in _OPEN_QUOTES:
        w = stringWidth(t[0], style.fontName, style.fontSize)
        style = ParagraphStyle(f"{style.name}-hung", parent=style, firstLineIndent=style.firstLineIndent - w)
    return Paragraph(_e(t), style)


class _Styles:
    def __init__(self, design: Design):
        reg, bold, ital = font_set(design.font, design.weight)
        fs = design.font_size
        accent = colors.HexColor(design.accent)
        self.accent = accent
        self.reg, self.bold, self.ital = reg, bold, ital
        t = design.template
        align = TA_CENTER if t == "classic" else TA_LEFT
        self.name = ParagraphStyle("name", fontName=bold, fontSize=fs + 11, leading=fs + 14, alignment=align,
                                   textColor=colors.white if t == "modern" else INK)
        self.contact = ParagraphStyle("contact", fontName=reg, fontSize=fs - 1, leading=fs + 2.5, alignment=align,
                                      textColor=colors.white if t == "modern" else colors.HexColor("#444444"))
        self.role = ParagraphStyle("role", parent=self.contact, fontName=ital, fontSize=fs)
        self.heading = ParagraphStyle(
            "heading", fontName=bold, fontSize=fs + (1.5 if t != "minimal" else 0.5), leading=fs + 4,
            textColor=INK if t != "minimal" else colors.HexColor("#333333"),
            spaceBefore=fs * 0.9, spaceAfter=2,
        )
        self.body = ParagraphStyle("body", fontName=reg, fontSize=fs, leading=fs * 1.32, alignment=TA_LEFT)
        self.bold_body = ParagraphStyle("bold_body", parent=self.body, fontName=bold)
        self.right = ParagraphStyle("right", parent=self.body, alignment=TA_RIGHT, textColor=colors.HexColor("#555555"))
        self.small = ParagraphStyle("small", parent=self.body, fontName=ital, textColor=colors.HexColor("#555555"))
        self.bullet = ParagraphStyle("bullet", parent=self.body, leading=fs * 1.28)


def render_pdf(data: ResumeData, design: Design | None = None) -> bytes:
    design = design or Design()
    if design.template in ("sidebar", "midnight", "mocha"):
        from .pdf_columns import render_columns
        return render_columns(data, design)
    s = _Styles(design)
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=13 * mm, bottomMargin=13 * mm,
        title=f"{data.personal.name or 'Resume'} - Resume", author=data.personal.name or "",
        subject="Resume", creator="ProFolio",
    )
    width = doc.width
    story = _header(data, design, s, width)
    for key in design.section_order:
        if key in design.hidden_sections:
            continue
        block = _section(key, data, s, width)
        if block:
            title = SECTION_TITLES[key]
            if key == "skills" and any(g.category and "soft" in g.category.lower() for g in data.skills):
                title = "Skills"
            story.append(KeepTogether(_heading(title, design, s, width) + block[:1]))
            story += block[1:]
    if len(story) <= 2:
        story.append(Paragraph("Fill in your details to see your resume here.", s.body))
    doc.build(story)
    return buf.getvalue()


# ---------------------------------------------------------------------------
def _header(d: ResumeData, design: Design, s: _Styles, width: float) -> list:
    p = d.personal
    contact_bits = [p.email, p.phone, p.location]
    links = [(p.linkedin, "linkedin"), (p.github, "github"), (p.website, "web")]
    contact = " | ".join(_e(c) for c in contact_bits if c)
    link_str = " | ".join(f'<link href="https://{_e(u)}">{_e(u)}</link>' for u, _ in links if u)
    lines = [Paragraph(_e(p.name or "Your Name"), s.name)]
    if d.target_role:
        lines.append(Paragraph(_e(d.target_role), s.role))
    if contact:
        lines.append(Paragraph(contact, s.contact))
    if link_str:
        lines.append(Paragraph(link_str, s.contact))

    if design.template == "modern":
        t = Table([[lines]], colWidths=[width])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), s.accent),
            ("LEFTPADDING", (0, 0), (-1, -1), 12), ("RIGHTPADDING", (0, 0), (-1, -1), 12),
            ("TOPPADDING", (0, 0), (-1, -1), 10), ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ]))
        return [t, Spacer(1, 4)]
    out = lines + [Spacer(1, 3)]
    if design.template == "classic":
        out.append(HRFlowable(width="100%", thickness=1.2, color=s.accent, spaceBefore=2, spaceAfter=2))
    return out


def _heading(title: str, design: Design, s: _Styles, width: float) -> list:
    if design.template == "minimal":
        return [Paragraph(_e(title.upper()), s.heading)]
    if design.template == "modern":
        return [Paragraph(_e(title), s.heading),
                HRFlowable(width="100%", thickness=0.6, color=colors.HexColor("#cccccc"), spaceBefore=0, spaceAfter=3)]
    return [Paragraph(_e(title.upper()), s.heading),
            HRFlowable(width="100%", thickness=0.8, color=s.accent, spaceBefore=0, spaceAfter=3)]


def _two_col(left: str, right: str, s: _Styles, width: float, left_style=None) -> Table:
    t = Table([[Paragraph(left, left_style or s.bold_body), Paragraph(right, s.right)]],
              colWidths=[width * 0.72, width * 0.28])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                           ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                           ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    return t


def _bullets(items: list[str], s: _Styles) -> list:
    items = [i for i in items if i and i.strip()]
    if not items:
        return []
    return [ListFlowable(
        [ListItem(_hung(i, s.bullet), leftIndent=10, value="•") for i in items],
        bulletType="bullet", start="•", leftIndent=10, bulletFontName=s.body.fontName, bulletFontSize=s.body.fontSize - 1,
        bulletColor=s.accent, spaceBefore=1,
    )]


def _dates(a: str, b: str) -> str:
    a, b = (a or "").strip(), (b or "").strip()
    return _e(f"{a} – {b}" if a and b else a or b)


def _section(key: str, d: ResumeData, s: _Styles, width: float) -> list:
    out: list = []
    if key == "summary" and d.summary.strip():
        out.append(_hung(d.summary, s.body))
    elif key == "education":
        for e in d.education:
            out.append(_two_col(_e(e.institution), _dates(e.start, e.end), s, width))
            deg = ", ".join(x for x in [e.degree, e.field] if x)
            line = _e(deg) + (f" — {_e(e.score)}" if e.score else "")
            if line:
                out.append(Paragraph(line, s.small))
            out.append(Spacer(1, 3))
    elif key == "skills":
        for g in d.skills:
            if g.items:
                out.append(Paragraph(f"<font name='{s.bold}'>{_e(g.category or 'Skills')}:</font> {_e(', '.join(g.items))}", s.body))
    elif key == "experience":
        for x in d.experience:
            left = _e(x.role) + (f" — <font name='{s.reg}'>{_e(x.organization)}</font>" if x.organization else "")
            out.append(_two_col(left, _dates(x.start, x.end), s, width))
            out += _bullets(x.bullets, s)
            out.append(Spacer(1, 3))
    elif key == "projects":
        for p in d.projects:
            left = _e(p.title)
            if p.tech:
                left += f" <font name='{s.ital}' color='#555555'>| {_e(p.tech)}</font>"
            right = f'<link href="https://{_e(p.link)}">{_e(p.link)}</link>' if p.link else ""
            out.append(_two_col(left, right, s, width))
            out += _bullets(p.bullets, s)
            out.append(Spacer(1, 3))
    elif key == "certifications":
        items = []
        for c in d.certifications:
            t = c.name + (f" — {c.issuer}" if c.issuer else "") + (f" ({c.year})" if c.year else "")
            items.append(t)
        out += _bullets(items, s)
    elif key == "achievements":
        out += _bullets(d.achievements, s)
    elif key == "extracurricular":
        out += _bullets(d.extracurricular, s)
    return out
