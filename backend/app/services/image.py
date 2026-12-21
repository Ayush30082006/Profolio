"""Resume as an image (PNG or JPG). Rendered from the same PDF the PDF download makes, so all three
formats look exactly alike. Several pages are stacked top to bottom with a thin gap."""
import io

import pypdfium2 as pdfium
from PIL import Image

SCALE = 2.5          # 72 dpi * 2.5 = 180 dpi: A4 comes out at 1488 x 2105 px, sharp enough to print or post
GAP = 24             # pixels between stacked pages


def pdf_to_image(pdf: bytes, fmt: str) -> bytes:
    doc = pdfium.PdfDocument(pdf)
    try:
        pages = [doc[i].render(scale=SCALE, draw_annots=False).to_pil().convert("RGB") for i in range(len(doc))]
    finally:
        doc.close()
    width = max(p.width for p in pages)
    height = sum(p.height for p in pages) + GAP * (len(pages) - 1)
    sheet = Image.new("RGB", (width, height), (232, 232, 236))
    y = 0
    for p in pages:
        sheet.paste(p, (0, y))
        y += p.height + GAP
    out = io.BytesIO()
    if fmt == "png":
        sheet.save(out, "PNG", optimize=True)
    else:
        sheet.save(out, "JPEG", quality=92, optimize=True, progressive=True)
    return out.getvalue()
