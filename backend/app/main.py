from functools import lru_cache
"""FastAPI entry point. Run:  uvicorn app.main:app --reload  (from the backend folder)."""
import logging
from contextlib import asynccontextmanager

from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from . import config
from .database import Base, engine
from .routers import ai_routes, analytics_routes
from .security import SecurityMiddleware
from .sample_data import SAMPLE_JD, SAMPLE_RESUME
from .services.llm import engine_label

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)   # only the anonymous analytics table: resumes stay in the visitor's browser
    logging.getLogger("app").info("AI engine: %s", engine_label())
    yield


app = FastAPI(title="ProFolio", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type", "X-Requested-With", "X-Stats-Key"])
app.add_middleware(GZipMiddleware, minimum_size=800, compresslevel=6)
app.add_middleware(SecurityMiddleware)
app.include_router(ai_routes.router)
app.include_router(analytics_routes.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "ai_engine": engine_label(), "database": config.DATABASE_URL.split(":")[0]}


@app.get("/api/sample")
def sample(polished: bool = False):
    """The sample resume. With polished=true: the same facts after ProFolio's offline engine
    (used by the landing page to show a finished resume; never calls a paid AI model)."""
    return {"data": _polished_sample() if polished else SAMPLE_RESUME, "job_description": SAMPLE_JD}


@lru_cache(maxsize=1)
def _polished_sample() -> dict:
    from .schemas import ResumeData
    from .services import nlp

    d, _ = nlp.process_input(ResumeData(**SAMPLE_RESUME))
    for item in [*d.projects, *d.experience]:
        item.bullets = [b for b in (nlp.improve_bullet(x)[0] for x in item.bullets) if b]
    if d.summary.strip():
        d.summary, _ = nlp.improve_paragraph(d.summary)
    else:
        d.summary = nlp.generate_summary(d)
    return d.model_dump()


# ---------------------------------------------------------------------------
# SEO files
# ---------------------------------------------------------------------------
PUBLIC_PAGES = {"": 1.0, "build": 0.8, "privacy": 0.3, "terms": 0.3}          # listed in sitemap.xml
APP_PAGES = set(PUBLIC_PAGES) | {"stats"}                        # every route the React app knows


@app.get("/robots.txt", include_in_schema=False)
def robots():
    return PlainTextResponse(
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /api/\n"
        "Disallow: /stats\n"
        "Disallow: /docs\n"
        f"\nSitemap: {config.SITE_URL}/sitemap.xml\n"
    )


@app.get("/sitemap.xml", include_in_schema=False)
def sitemap():
    built = config.FRONTEND_DIST / "index.html"
    ts = built.stat().st_mtime if built.exists() else datetime.now().timestamp()
    lastmod = datetime.fromtimestamp(ts, timezone.utc).date().isoformat()
    urls = "".join(
        f"  <url><loc>{config.SITE_URL}/{p}</loc><lastmod>{lastmod}</lastmod><priority>{pr}</priority></url>\n"
        for p, pr in PUBLIC_PAGES.items()
    )
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "</urlset>\n")
    return Response(xml, media_type="application/xml")


# Serve the built React app (frontend/dist) so one server runs everything.
if config.FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=config.FRONTEND_DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not found")
        f = (config.FRONTEND_DIST / path).resolve()
        if path and f.is_file() and config.FRONTEND_DIST.resolve() in f.parents:
            return FileResponse(f)
        # Known pages get 200; anything else gets the app's custom 404 page with a real 404 status
        status = 200 if path.strip("/") in APP_PAGES else 404
        return FileResponse(config.FRONTEND_DIST / "index.html", status_code=status)
