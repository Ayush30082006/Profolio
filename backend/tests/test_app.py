"""Unit + system tests. Run from the backend folder:  .venv\\Scripts\\python -m pytest -q"""
import json
import os
import tempfile

# use a throw-away database and the offline engine for tests
_tmp = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}/test.db"
os.environ["AI_PROVIDER"] = "offline"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.sample_data import SAMPLE_JD, SAMPLE_RESUME  # noqa: E402
from app.schemas import Design, ResumeData  # noqa: E402
from app.services import ai_service, nlp  # noqa: E402
from app.services.pdf import render_pdf  # noqa: E402


from app import security  # noqa: E402

HDR = {"X-Requested-With": "fetch"}


@pytest.fixture(autouse=True)
def _fresh_limits():
    security.reset_rate_limits()


@pytest.fixture(scope="module")
def client():
    with TestClient(app, headers=HDR) as c:
        yield c


# ---------------- NLP unit tests ----------------
def test_skill_detection_respects_word_boundaries():
    found = nlp.find_skills("Experience with JavaScript, C++ and React.js; Node.js a plus")
    assert {"JavaScript", "C++", "React", "Node.js"} <= set(found)
    assert "Java" not in found


def test_improve_bullet_uses_action_verbs_and_fixes_spelling():
    text, changes = nlp.improve_bullet("i was responsible for developing a databse for the library")
    assert text.startswith("Developed")
    assert "database" in text and not text.endswith(".")
    assert changes


def test_process_input_normalises_and_dedupes_skills():
    d = ResumeData.model_validate({"personal": {"name": "anu k", "email": "A@B.COM"},
                                   "skills": [{"category": "tech", "items": ["python, Python", "reactjs"]}]})
    clean, notes = nlp.process_input(d)
    assert clean.personal.name == "Anu K"
    assert clean.personal.email == "a@b.com"
    assert clean.skills[0].items == ["Python", "React"]


def test_jd_analysis_matches_without_inventing():
    d, _ = nlp.process_input(ResumeData.model_validate(SAMPLE_RESUME))
    a = nlp.analyze_job_description(d, SAMPLE_JD)
    assert "React" in a["matched_skills"] and "Python" in a["matched_skills"]
    assert "AWS" in a["missing_skills"]                    # asked for, student never mentioned it
    assert "Docker" in a["in_profile_not_listed"]          # used in a project but not in skills list
    assert 0 < a["match_score"] <= 100
    assert any("CGPA" in q for q in a["qualifications"])


def test_generate_never_adds_unknown_skills():
    raw = ResumeData.model_validate(SAMPLE_RESUME)
    out = ai_service.generate(raw, SAMPLE_JD)
    skills = {s for g in out["data"]["skills"] for s in g["items"]}
    assert "AWS" not in skills and "TypeScript" not in skills
    assert "Docker" in skills  # demonstrated in a project, so it is allowed
    assert out["data"]["summary"]
    assert [s["step"] for s in out["steps"]] == ["Input Processing", "AI & NLP Processing",
                                                  "Job Description Analysis", "Resume Generation"]


def test_fact_guard_detects_invented_skills():
    allowed = {"Python", "Flask"}
    assert ai_service._invents_skills("Built APIs with Flask and Kubernetes", allowed) == ["Kubernetes"]


@pytest.mark.parametrize("template", ["classic", "modern", "minimal"])
@pytest.mark.parametrize("font", ["sans", "serif", "mono"])
def test_pdf_generation_all_templates(template, font):
    pdf = render_pdf(ResumeData.model_validate(SAMPLE_RESUME), Design(template=template, font=font))
    assert pdf.startswith(b"%PDF") and len(pdf) > 2000


def test_pdf_handles_empty_and_unicode_data():
    pdf = render_pdf(ResumeData.model_validate({"personal": {"name": "Ñandú 😀 <b>"}}))
    assert pdf.startswith(b"%PDF")


def test_design_validation():
    with pytest.raises(ValueError):
        Design(accent="red")
    assert Design(section_order=["projects"]).section_order[0] == "projects"


# ---------------- API / system tests ----------------
def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_there_are_no_accounts(client):
    for path in ("/api/auth/login", "/api/auth/register", "/api/auth/session", "/api/resumes"):
        assert client.get(path).status_code in (404, 405)
    assert client.post("/api/auth/login", json={}).status_code in (404, 405)


def test_ai_endpoints_work_without_login():
    c = TestClient(app)                                         # a fresh visitor: no cookie, no header
    r = c.post("/api/ai/improve", json={"text": "made a todo app using react", "kind": "bullet"})
    assert r.json()["text"].startswith("Built")
    r = c.post("/api/ai/analyze-jd", json={"data": SAMPLE_RESUME, "job_description": SAMPLE_JD})
    assert "matched_skills" in r.json()
    r = c.post("/api/ai/analyze-jd", json={"data": SAMPLE_RESUME, "job_description": "short"})
    assert r.status_code == 422
    r = c.post("/api/ai/generate", json={"data": SAMPLE_RESUME, "job_description": SAMPLE_JD})
    assert r.json()["analysis"]["match_score"] > 0
    r = c.post("/api/pdf", json={"data": r.json()["data"], "design": {"template": "minimal"}})
    assert r.headers["content-type"] == "application/pdf" and r.content.startswith(b"%PDF")
    assert "set-cookie" not in r.headers                        # nothing is tracked or stored


def test_ai_is_rate_limited_per_visitor(client):
    for _ in range(80):
        assert client.post("/api/ai/improve", json={"text": "made a todo app", "kind": "bullet"}).status_code == 200
    r = client.post("/api/ai/improve", json={"text": "made a todo app", "kind": "bullet"})
    assert r.status_code == 429 and "Retry-After" in r.headers


def test_analytics_consent_events_and_owner_only(monkeypatch):
    from app import config
    anon = TestClient(app, headers=HDR)
    assert anon.post("/api/analytics/event", json={"event": "pageview", "path": "/privacy?x=1",
                                                   "referrer": "https://www.google.com/search?q=resume",
                                                   "session": "abc"}).status_code == 204
    assert anon.post("/api/analytics/event", json={"event": "hack"}).status_code == 422
    # no key set: only the server's own computer may read the summary
    monkeypatch.setattr(config, "STATS_KEY", "")
    s = anon.get("/api/analytics/summary").json()
    assert s["pageviews"] >= 1 and {"path": "/privacy", "views": 1} in s["top_pages"]
    assert s["referrers"][0]["host"] == "www.google.com"
    assert anon.get("/api/analytics/summary", headers={"X-Forwarded-For": "8.8.8.8"}).status_code == 403
    # with a key: the key is required, from anywhere
    monkeypatch.setattr(config, "STATS_KEY", "k3y")
    assert anon.get("/api/analytics/summary").status_code == 403
    assert anon.get("/api/analytics/summary", headers={"X-Stats-Key": "k3y"}).status_code == 200


def test_seo_files_security_headers_and_404(client):
    r = client.get("/robots.txt")
    assert r.status_code == 200 and "Sitemap:" in r.text and "Disallow: /api/" in r.text
    r = client.get("/sitemap.xml")
    assert r.status_code == 200 and "<loc>" in r.text and "/privacy</loc>" in r.text and "/stats" not in r.text
    h = client.get("/api/health").headers
    assert h["x-content-type-options"] == "nosniff" and "frame-ancestors 'none'" in h["content-security-policy"]
    from app import config
    if config.FRONTEND_DIST.exists():
        assert client.get("/privacy").status_code == 200
        assert client.get("/no-such-page").status_code == 404
        assert client.get("/api/no-such-endpoint").status_code == 404


def test_bullet_rewrites_keep_one_tense():
    from app.services.nlp import improve_bullet
    assert improve_bullet("handled building the college fest website")[0] == "Built the college fest website"
    assert improve_bullet("was responsible for testing the app and fixing bugs")[0] == "Tested the app and fixed bugs"


def test_polished_sample_is_public_and_clean():
    r = TestClient(app).get("/api/sample?polished=true")
    assert r.status_code == 200
    d = r.json()["data"]
    assert d["personal"]["name"] == "Riya Sharma" and d["summary"]
    assert not any(b.startswith(("i ", "was responsible")) for p in d["projects"] for b in p["bullets"])


# ---------------------------------------------------------------------------
# LangGraph pipelines, driven by a fake model (no network)
# ---------------------------------------------------------------------------
from app.services import llm  # noqa: E402


def _fake_ai(monkeypatch, replies):
    calls = []

    def chat(prompt, max_tokens=1200):
        calls.append(prompt)
        r = replies[min(len(calls) - 1, len(replies) - 1)]
        if isinstance(r, Exception):
            raise r
        return r

    monkeypatch.setattr(llm, "active_provider", lambda: "gemini")
    monkeypatch.setattr(llm, "chat", chat)
    return calls


def test_improve_graph_retries_after_invented_skill(monkeypatch):
    calls = _fake_ai(monkeypatch, ["Built the website with Kubernetes", "Built the website and fixed bugs"])
    r = ai_service.improve("i was in charge of making the website and fixing bugs", "bullet", "")
    assert r["text"] == "Built the website and fixed bugs"
    assert len(calls) == 2 and "Kubernetes" in calls[1]  # the retry tells the model what it invented
    assert r["engine"] == llm.engine_label() and "First draft failed the fact check, so the AI rewrote it" in r["changes"]


def test_improve_graph_falls_back_to_offline(monkeypatch):
    _fake_ai(monkeypatch, [llm.LLMError("busy")])
    r = ai_service.improve("i was in charge of making the website", "bullet", "")
    assert r["engine"].startswith("Offline NLP engine (AI unavailable")
    assert r["text"]


def test_generate_graph_keeps_facts(monkeypatch):
    d = ResumeData(**SAMPLE_RESUME)
    n_proj, n_exp = len(d.projects), len(d.experience)
    bad = json.dumps({"summary": "Student skilled in Kubernetes.",
                      "projects": [["Built it with Kubernetes"]] * n_proj, "experience": [["Did work"]] * n_exp})
    good = json.dumps({"summary": "Student who builds web apps.",
                       "projects": [["Built a web app"]] * n_proj, "experience": [["Fixed bugs"]] * n_exp})
    calls = _fake_ai(monkeypatch, [bad, good, '{"suggestions": []}'])
    out = ai_service.generate(d, "")
    text = json.dumps(out["data"])
    assert "Kubernetes" not in text
    assert out["data"]["projects"][0]["bullets"] == ["Built a web app"]
    assert out["data"]["experience"][0]["bullets"] == ["Did work"]  # accepted on the first try, kept
    ai_step = next(s for s in out["steps"] if s["step"] == "AI & NLP Processing")
    assert any("Fact check sent the AI back" in x for x in ai_step["detail"])
    assert len(calls) == 2


def test_generate_graph_offline_when_ai_fails(monkeypatch):
    _fake_ai(monkeypatch, [llm.LLMError("timeout")])
    out = ai_service.generate(ResumeData(**SAMPLE_RESUME), SAMPLE_JD)
    assert out["engine"] == "Offline NLP engine"
    assert [s["step"] for s in out["steps"]] == ["Input Processing", "AI & NLP Processing",
                                                 "Job Description Analysis", "Resume Generation"]


# ---------------------------------------------------------------------------
# Photo templates and photo crop
# ---------------------------------------------------------------------------
import base64  # noqa: E402
import io  # noqa: E402

from PIL import Image  # noqa: E402



def _png_data_url(w=400, h=600, color=(200, 120, 90)):
    buf = io.BytesIO()
    Image.new("RGB", (w, h), color).save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def test_personal_photo_must_be_data_url():
    with pytest.raises(Exception):
        ResumeData(personal={"photo": "https://example.com/me.jpg"})
    assert ResumeData(personal={"photo": _png_data_url(100, 100)}).personal.photo


@pytest.mark.parametrize("tpl", ["classic", "modern", "minimal", "sidebar", "midnight", "mocha"])
@pytest.mark.parametrize("with_photo", [True, False])
def test_every_template_renders_pdf(tpl, with_photo):
    d = ResumeData(**SAMPLE_RESUME)
    if with_photo:
        buf = io.BytesIO()
        Image.new("RGB", (600, 600), (200, 120, 90)).save(buf, "JPEG")  # what the in-browser cropper makes
        d.personal.photo = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    pdf = render_pdf(d, Design(template=tpl, accent="#f4c2d7"))  # a light accent still gets dark side colour
    assert pdf.startswith(b"%PDF") and len(pdf) > 2000


def test_side_colour_keeps_white_text_readable():
    from app.services.pdf_columns import _lum, band_colour, side_colour
    for acc in ("#ffffff", "#f4c2d7", "#1f4e79", "#5c4636"):
        side = side_colour(acc)
        assert (1.05) / (_lum(side) + 0.05) >= 7
        assert (1.05) / (_lum(band_colour(side)) + 0.05) >= 4.5


@pytest.mark.parametrize("fmt,magic,mime", [("png", b"\x89PNG", "image/png"), ("jpg", b"\xff\xd8\xff", "image/jpeg")])
def test_image_export_matches_formats(client, fmt, magic, mime):
    r = client.post(f"/api/image?format={fmt}", json={"data": SAMPLE_RESUME, "design": {"template": "sidebar"}})
    assert r.status_code == 200 and r.content.startswith(magic)
    assert r.headers["content-type"] == mime
    assert r.headers["content-disposition"].endswith(f'_Resume.{fmt}"')


def test_image_export_rejects_unknown_format(client):
    assert client.post("/api/image?format=gif", json={"data": SAMPLE_RESUME}).status_code == 422
