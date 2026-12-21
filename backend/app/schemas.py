"""Request / response models (also used for input validation)."""
import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

SECTION_KEYS = [
    "summary", "education", "skills", "experience", "projects",
    "certifications", "achievements", "extracurricular",
]


PHOTO_MAX_CHARS = 700_000  # about 500 KB of image
TEMPLATES = ("classic", "modern", "minimal", "sidebar", "midnight", "mocha")

# ---------- Resume content ----------
class Personal(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin: str = ""
    github: str = ""
    website: str = ""
    photo: str = Field("", max_length=PHOTO_MAX_CHARS)  # optional, a cropped JPEG as a data: URL

    @field_validator("photo")
    @classmethod
    def _photo(cls, v: str) -> str:
        v = (v or "").strip()
        if v and not re.fullmatch(r"data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+", v):
            raise ValueError("photo must be an image data URL")
        return v


class Education(BaseModel):
    institution: str = ""
    degree: str = ""
    field: str = ""
    start: str = ""
    end: str = ""
    score: str = ""


class SkillGroup(BaseModel):
    category: str = ""
    items: list[str] = []


class Project(BaseModel):
    title: str = ""
    tech: str = ""
    link: str = ""
    bullets: list[str] = []


class Experience(BaseModel):
    role: str = ""
    organization: str = ""
    start: str = ""
    end: str = ""
    bullets: list[str] = []


class Certification(BaseModel):
    name: str = ""
    issuer: str = ""
    year: str = ""


class ResumeData(BaseModel):
    personal: Personal = Personal()
    target_role: str = ""
    career_interests: str = ""
    summary: str = ""
    education: list[Education] = []
    skills: list[SkillGroup] = []
    projects: list[Project] = []
    experience: list[Experience] = []
    certifications: list[Certification] = []
    achievements: list[str] = []
    extracurricular: list[str] = []


class Design(BaseModel):
    template: Literal["classic", "modern", "minimal", "sidebar", "midnight", "mocha"] = "classic"
    font: Literal["sans", "serif", "mono", "poppins", "inter", "roboto", "opensans", "lato", "montserrat", "sourcesans3",
                  "nunitosans", "worksans", "dmsans", "manrope", "ibmplexsans", "plusjakartasans"] = "sans"
    weight: Literal[300, 400, 500, 600, 700] = 400  # text weight: Light, Regular, Medium, Semibold, Bold
    font_size: float = Field(10.5, ge=8, le=13)
    accent: str = "#1f4e79"
    section_order: list[str] = SECTION_KEYS.copy()
    hidden_sections: list[str] = []

    @field_validator("accent")
    @classmethod
    def _hex(cls, v: str) -> str:
        v = v.strip()
        if len(v) != 7 or not v.startswith("#"):
            raise ValueError("accent must be a hex colour like #1f4e79")
        int(v[1:], 16)
        return v

    @field_validator("section_order")
    @classmethod
    def _order(cls, v: list[str]) -> list[str]:
        seen = [s for s in dict.fromkeys(v) if s in SECTION_KEYS]
        return seen + [s for s in SECTION_KEYS if s not in seen]


class AnalyticsEventIn(BaseModel):
    event: Literal["pageview", "resume_created", "resume_generated", "pdf_downloaded", "jd_analyzed", "template_chosen", "photo_added"] = "pageview"
    path: str = Field("/", max_length=200)
    referrer: str = Field("", max_length=500)
    session: str = Field("", max_length=64)


# ---------- AI ----------
class ImproveIn(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    kind: Literal["summary", "bullet", "bullets", "general"] = "general"
    context: str = Field("", max_length=500)


class ImproveOut(BaseModel):
    text: str
    changes: list[str] = []
    engine: str


class SummaryIn(BaseModel):
    data: ResumeData
    job_description: str = Field("", max_length=20000)


class SummaryOut(BaseModel):
    summary: str
    engine: str


class AnalyzeIn(BaseModel):
    data: ResumeData
    job_description: str = Field(min_length=20, max_length=20000)


class GenerateIn(BaseModel):
    data: ResumeData
    job_description: str = Field("", max_length=20000)


class PdfIn(BaseModel):
    data: ResumeData
    design: Design = Design()
