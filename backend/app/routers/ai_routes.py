"""AI and PDF endpoints. There are no accounts: anyone can use them, limited per visitor (IP)
so one person cannot use up the AI quota. Nothing sent here is stored."""
import re

from typing import Literal

from fastapi import APIRouter, Query, Request, Response

from ..schemas import (AnalyzeIn, GenerateIn, ImproveIn, ImproveOut, PdfIn, SummaryIn,
                       SummaryOut)
from ..security import rate_limit
from ..services import ai_service
from ..services.nlp import process_input
from ..services.image import pdf_to_image
from ..services.pdf import render_pdf

router = APIRouter(prefix="/api", tags=["ai"])
HOUR = 3600


def safe_name(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", name or "Resume").strip("_") or "Resume"


def pdf_response(pdf: bytes, name: str) -> Response:
    safe = safe_name(name)
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{safe}_Resume.pdf"'})


@router.post("/ai/process-input")
def ai_process_input(body: GenerateIn, request: Request):
    """Step 1 of the flow chart: clean and validate raw input."""
    rate_limit(request, "process", 120, HOUR)
    data, notes = process_input(body.data)
    return {"data": data.model_dump(), "notes": notes}


@router.post("/ai/improve", response_model=ImproveOut)
def ai_improve(body: ImproveIn, request: Request):
    """Improve one text field (summary, a bullet or a list of bullets)."""
    rate_limit(request, "improve", 80, HOUR)
    return ai_service.improve(body.text, body.kind, body.context)


@router.post("/ai/summary", response_model=SummaryOut)
def ai_summary(body: SummaryIn, request: Request):
    rate_limit(request, "summary", 40, HOUR)
    return ai_service.summary(body.data, body.job_description)


@router.post("/ai/analyze-jd")
def ai_analyze(body: AnalyzeIn, request: Request):
    """Extract skills/qualifications/keywords from a job description and compare with the profile."""
    rate_limit(request, "analyze", 60, HOUR)
    return ai_service.analyze(body.data, body.job_description)


@router.post("/ai/generate")
def ai_generate(body: GenerateIn, request: Request):
    """Run the whole pipeline: input processing -> AI/NLP -> JD analysis -> resume generation."""
    rate_limit(request, "generate", 20, HOUR)
    return ai_service.generate(body.data, body.job_description)


@router.post("/pdf")
def pdf_from_data(body: PdfIn, request: Request):
    """Render the resume in the editor as a PDF. It is not saved."""
    rate_limit(request, "pdf", 60, HOUR)
    return pdf_response(render_pdf(body.data, body.design), body.data.personal.name)


@router.post("/image")
def image_from_data(body: PdfIn, request: Request, format: Literal["png", "jpg"] = Query("png")):
    """The same resume as an image (PNG or JPG), made from the PDF so it matches it exactly. It is not saved."""
    rate_limit(request, "image", 60, HOUR)
    img = pdf_to_image(render_pdf(body.data, body.design), format)
    media = "image/png" if format == "png" else "image/jpeg"
    return Response(img, media_type=media,
                    headers={"Content-Disposition": f'attachment; filename="{safe_name(body.data.personal.name)}_Resume.{format}"'})
