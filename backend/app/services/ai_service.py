"""The resume-generation pipeline (follows the project flow chart):

    User Input -> Input Processing -> AI & NLP Processing -> Job Description Analysis
    -> Resume Generation -> (Preview & Editing in the browser) -> PDF Generation

Each public function returns which engine produced the result so the UI can show it.
`improve` and `generate` run as LangGraph state graphs: the AI drafts, a fact check rejects
anything the student never supplied and sends it back once, and the offline NLP engine fills in.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import TypedDict

from langgraph.graph import END, START, StateGraph

from .. import config
from ..schemas import ResumeData
from . import llm, nlp


# ---------------------------------------------------------------------------
# Fact guard: reject AI output that mentions technologies the student never gave
# ---------------------------------------------------------------------------
def _allowed_skills(d: ResumeData) -> set[str]:
    return set(nlp.find_skills(nlp._profile_text(d)))


def _invents_skills(text: str, allowed: set[str]) -> list[str]:
    return [s for s in nlp.find_skills(text) if s not in allowed and s not in nlp.SOFT_SKILLS
            and s not in ("Artificial Intelligence",)]


# ---------------------------------------------------------------------------
# Improve a single piece of text  (LangGraph: rewrite -> fact check -> retry / fallback)
# ---------------------------------------------------------------------------
MAX_AI_ATTEMPTS = 2


class ImproveState(TypedDict, total=False):
    text: str
    kind: str
    context: str
    allowed: set
    attempt: int
    draft: str
    invented: list
    error: str
    result: dict


def _improve_rewrite(st: ImproveState) -> ImproveState:
    kind = st["kind"]
    what = {
        "summary": "this resume professional summary (2-3 sentences, about 50-70 words)",
        "bullet": "this single resume bullet point",
        "bullets": "these resume bullet points (keep one bullet per line, same number of bullets or fewer)",
        "general": "this resume text",
    }[kind]
    prompt = f"Rewrite {what} to be clearer, grammatically correct and more professional.\n"
    if st.get("context"):
        prompt += f"Context (for tone only, do not add facts from it): {st['context']}\n"
    if st.get("invented"):
        prompt += (f"Your last rewrite mentioned {', '.join(st['invented'])}, which the student never listed. "
                   "Do not mention anything that is not in the text.\n")
    prompt += f"\nText:\n{st['text']}\n\nReturn only the rewritten text."
    try:
        out = llm.strip_quotes(llm.chat(prompt, 600))
    except llm.LLMError as e:
        return {"error": str(e), "attempt": st.get("attempt", 0) + 1}
    out = "\n".join(l.strip().lstrip("-•* ").rstrip(".") if kind in ("bullet", "bullets") else l
                    for l in out.splitlines() if l.strip())
    return {"draft": out, "attempt": st.get("attempt", 0) + 1, "error": ""}


def _improve_check(st: ImproveState) -> ImproveState:
    return {"invented": _invents_skills(st.get("draft", ""), st["allowed"]) if st.get("draft") else []}


def _improve_route(st: ImproveState) -> str:
    if st.get("error"):
        return "fallback"
    if st.get("draft") and not st.get("invented"):
        return "accept"
    return "rewrite" if st.get("attempt", 0) < MAX_AI_ATTEMPTS else "fallback"


def _improve_accept(st: ImproveState) -> ImproveState:
    changes = ["Rewritten by the AI model for clarity and impact"]
    if st.get("attempt", 1) > 1:
        changes.append("First draft failed the fact check, so the AI rewrote it")
    return {"result": {"text": st["draft"], "changes": changes, "engine": llm.engine_label()}}


def _improve_fallback(st: ImproveState) -> ImproveState:
    result = _offline_improve(st["text"], st["kind"])
    if st.get("error"):
        result["engine"] += f" (AI unavailable: {st['error'][:80]})"
    elif st.get("invented"):
        result["changes"].insert(0, f"AI added skills you did not list ({', '.join(st['invented'])}), so it was rejected")
    else:
        result["changes"].insert(0, "empty AI reply")
    return {"result": result}


@lru_cache(maxsize=1)
def _improve_graph():
    g = StateGraph(ImproveState)
    g.add_node("rewrite", _improve_rewrite)
    g.add_node("fact_check", _improve_check)
    g.add_node("accept", _improve_accept)
    g.add_node("fallback", _improve_fallback)
    g.add_edge(START, "rewrite")
    g.add_edge("rewrite", "fact_check")
    g.add_conditional_edges("fact_check", _improve_route,
                            {"accept": "accept", "rewrite": "rewrite", "fallback": "fallback"})
    g.add_edge("accept", END)
    g.add_edge("fallback", END)
    return g.compile()


def improve(text: str, kind: str, context: str, allowed_context: str = "") -> dict:
    if llm.active_provider() == "offline":
        return _offline_improve(text, kind)
    allowed = set(nlp.find_skills(text + "\n" + allowed_context))
    state = _improve_graph().invoke({"text": text, "kind": kind, "context": context, "allowed": allowed, "attempt": 0})
    return state["result"]


def _offline_improve(text: str, kind: str) -> dict:
    out, changes = nlp.improve_text(text, kind)
    return {"text": out, "changes": changes, "engine": "Offline NLP engine"}


# ---------------------------------------------------------------------------
# Professional summary
# ---------------------------------------------------------------------------
def summary(d: ResumeData, jd: str = "") -> dict:
    d, _ = nlp.process_input(d)
    matched = nlp.analyze_job_description(d, jd)["matched_skills"] if jd.strip() else []
    if llm.active_provider() != "offline":
        prompt = (
            "Write a professional resume summary (2-3 sentences, 45-70 words, no first person) for this student.\n"
            f"Student profile (JSON):\n{_profile_json(d)}\n"
        )
        if matched:
            prompt += f"\nThe target job values these skills the student HAS: {', '.join(matched)}. Emphasise them.\n"
        prompt += "\nReturn only the summary text."
        try:
            out = llm.strip_quotes(llm.chat(prompt, 400))
            if out and not _invents_skills(out, _allowed_skills(d)):
                return {"summary": out, "engine": llm.engine_label()}
        except llm.LLMError:
            pass
    return {"summary": nlp.generate_summary(d, matched), "engine": "Offline NLP engine"}


# ---------------------------------------------------------------------------
# Job description analysis
# ---------------------------------------------------------------------------
def analyze(d: ResumeData, jd: str) -> dict:
    d, _ = nlp.process_input(d)
    result = nlp.analyze_job_description(d, jd)
    result["engine"] = "NLP keyword analysis"
    if llm.active_provider() != "offline":
        prompt = (
            "Compare the student's profile with the job description and give up to 4 short, specific, honest "
            "suggestions to tailor the resume. Only suggest rewording or highlighting things the student "
            "actually has; for missing requirements, suggest learning them instead of claiming them.\n"
            f"Profile (JSON):\n{_profile_json(d)}\n\nJob description:\n{jd[:6000]}\n\n"
            'Return JSON: {"suggestions": ["..."]}'
        )
        try:
            extra = llm.chat_json(prompt, 700).get("suggestions", [])
            extra = [str(s).strip() for s in extra if str(s).strip()][:4]
            if extra:
                result["suggestions"] = [f"AI: {s}" for s in extra] + result["suggestions"]
                result["engine"] = f"NLP keyword analysis + {llm.engine_label()}"
        except (llm.LLMError, AttributeError):
            pass
    return result


# ---------------------------------------------------------------------------
# Full resume generation  (LangGraph, follows the project flow chart)
#
#   input_processing -> ai_rewrite -> fact_check --(rejected, retry)--> ai_rewrite
#                           |              |
#                       (no AI/error)   (accepted or out of tries)
#                           v              v
#                         nlp_polish  <----+  -> jd_analysis -> resume_generation
# ---------------------------------------------------------------------------
class GenState(TypedDict, total=False):
    raw: ResumeData
    jd: str
    d: ResumeData
    allowed: set
    steps: list
    attempt: int
    ai_out: dict
    accepted: set          # ("projects"|"experience", index) rewritten by the AI and fact-checked
    ai_summary: bool
    problems: list
    error: str
    analysis: dict | None
    engine: str


def _gen_input(st: GenState) -> GenState:
    d, notes = nlp.process_input(st["raw"])
    return {"d": d, "allowed": _allowed_skills(d), "attempt": 0, "accepted": set(), "ai_summary": False,
            "problems": [], "error": "", "steps": [{"step": "Input Processing", "detail": notes or ["Input looks clean"]}]}


def _gen_route_start(st: GenState) -> str:
    return "nlp_polish" if llm.active_provider() == "offline" else "ai_rewrite"


def _gen_ai_rewrite(st: GenState) -> GenState:
    d = st["d"]
    prompt = (
        "Improve this student's resume content. Rewrite the project and experience bullets so each starts with a "
        "strong action verb and is clear and concise. Write a 2-3 sentence professional summary. Keep every fact; "
        "do not add technologies, numbers or achievements that are not in the input.\n"
    )
    if st.get("problems"):
        prompt += "Your previous attempt was rejected: " + "; ".join(st["problems"][:4]) + ". Fix that.\n"
    prompt += (
        f"Input (JSON):\n{_profile_json(d)}\n\n"
        'Return JSON: {"summary": "...", "projects": [["bullet", ...], ...], "experience": [["bullet", ...], ...]} '
        "with the projects/experience arrays in the same order and length as the input."
    )
    try:
        out = llm.chat_json(prompt, 2500)
        if not isinstance(out, dict):
            raise llm.LLMError("AI did not return a JSON object")
        return {"ai_out": out, "attempt": st["attempt"] + 1, "error": ""}
    except llm.LLMError as e:
        return {"error": str(e), "attempt": st["attempt"] + 1}


def _gen_route_rewrite(st: GenState) -> str:
    return "nlp_polish" if st.get("error") else "fact_check"


def _gen_fact_check(st: GenState) -> GenState:
    d, out, allowed = st["d"], st["ai_out"], st["allowed"]
    accepted, problems = set(st["accepted"]), []
    for key, items in (("projects", d.projects), ("experience", d.experience)):
        new_lists = out.get(key) or []
        if len(new_lists) != len(items):
            if items:
                problems.append(f"{key} list had {len(new_lists)} entries, expected {len(items)}")
            continue
        for i, (item, new) in enumerate(zip(items, new_lists)):
            if (key, i) in accepted:
                continue
            new = [str(b).strip().lstrip("-•* ").rstrip(".") for b in (new if isinstance(new, list) else [new])
                   if str(b).strip()]
            bad = _invents_skills(" ".join(new), allowed)
            if new and not bad:
                item.bullets = new
                accepted.add((key, i))
            else:
                problems.append(f"{key} {i + 1} mentioned {', '.join(bad)}" if bad else f"{key} {i + 1} was empty")
    summary_ok = st["ai_summary"]
    s = str(out.get("summary", "")).strip()
    if not summary_ok and s:
        bad = _invents_skills(s, allowed)
        if bad:
            problems.append(f"summary mentioned {', '.join(bad)}")
        else:
            d.summary, summary_ok = s, True
    return {"d": d, "accepted": accepted, "ai_summary": summary_ok, "problems": problems}


def _gen_route_check(st: GenState) -> str:
    return "ai_rewrite" if st["problems"] and st["attempt"] < MAX_AI_ATTEMPTS else "nlp_polish"


def _gen_nlp_polish(st: GenState) -> GenState:
    d, accepted = st["d"], st.get("accepted", set())
    changed = 0
    for key, items in (("projects", d.projects), ("experience", d.experience)):
        for i, item in enumerate(items):
            if (key, i) in accepted:
                continue
            new = []
            for b in item.bullets:
                nb, _ = nlp.improve_bullet(b)
                changed += nb != b
                new.append(nb)
            item.bullets = [b for b in new if b]
    if d.summary and not st.get("ai_summary"):
        d.summary, _ = nlp.improve_paragraph(d.summary)

    detail = []
    used_ai = bool(accepted) or st.get("ai_summary")
    if used_ai:
        detail.append(f"{len(accepted)} section(s) rewritten by {llm._pretty_model(config.GEMINI_MODEL) if llm.active_provider() == 'gemini' else 'the AI model'}"
                      + (" and the summary" if st.get("ai_summary") else ""))
        if st["attempt"] > 1:
            detail.append(f"Fact check sent the AI back {st['attempt'] - 1} time(s) to fix: {'; '.join(st['problems'][:3]) or 'rejected parts'}")
    if st.get("error"):
        detail.append(f"AI unavailable ({st['error'][:100]}); used offline NLP")
    if changed or not used_ai:
        detail.append(f"Improved {changed} bullet point(s) with offline NLP: grammar, spelling, action verbs")
    engine = llm.engine_label() if used_ai else "Offline NLP engine"
    return {"d": d, "engine": engine, "steps": st["steps"] + [{"step": "AI & NLP Processing", "detail": detail}]}


def _gen_jd_analysis(st: GenState) -> GenState:
    d, jd = st["d"], st["jd"]
    if not jd.strip():
        return {"analysis": None,
                "steps": st["steps"] + [{"step": "Job Description Analysis", "detail": ["Skipped (no job description given)"]}]}
    analysis = analyze(d, jd)
    added = nlp.add_listed_from_profile(d, analysis["in_profile_not_listed"])
    nlp.prioritise_skills(d, analysis["matched_skills"] + added)
    before = analysis["match_score"]
    if added:  # re-score after adding demonstrated skills; keep the AI's suggestions from the first pass
        ai_tips = [t for t in analysis["suggestions"] if t.startswith("AI: ")]
        rescored = nlp.analyze_job_description(d, jd)
        rescored["suggestions"] = ai_tips + rescored["suggestions"]
        rescored["engine"] = analysis["engine"]
        analysis = rescored
    score = f"Match score: {analysis['match_score']}%"
    if added:
        score += f" (was {before}% before adding skills you already used)"
    detail = [score, f"Matching skills: {', '.join(analysis['matched_skills']) or 'none'}"]
    if added:
        detail.append(f"Added to Skills (already in your projects): {', '.join(added)}")
    if analysis["missing_skills"]:
        detail.append(f"Not claimed (not in your profile): {', '.join(analysis['missing_skills'][:6])}")
    detail.append("Skills reordered so the job's skills come first")
    return {"d": d, "analysis": analysis, "steps": st["steps"] + [{"step": "Job Description Analysis", "detail": detail}]}


def _gen_resume(st: GenState) -> GenState:
    d, jd = st["d"], st["jd"]
    if not d.summary or not st.get("ai_summary"):
        if not d.summary or jd.strip():
            d.summary = summary(d, jd)["summary"]
    return {"d": d, "steps": st["steps"] + [{"step": "Resume Generation",
                                             "detail": ["Professional summary written", "Sections assembled"]}]}


@lru_cache(maxsize=1)
def _generate_graph():
    g = StateGraph(GenState)
    g.add_node("input_processing", _gen_input)
    g.add_node("ai_rewrite", _gen_ai_rewrite)
    g.add_node("fact_check", _gen_fact_check)
    g.add_node("nlp_polish", _gen_nlp_polish)
    g.add_node("jd_analysis", _gen_jd_analysis)
    g.add_node("resume_generation", _gen_resume)
    g.add_edge(START, "input_processing")
    g.add_conditional_edges("input_processing", _gen_route_start, {"ai_rewrite": "ai_rewrite", "nlp_polish": "nlp_polish"})
    g.add_conditional_edges("ai_rewrite", _gen_route_rewrite, {"fact_check": "fact_check", "nlp_polish": "nlp_polish"})
    g.add_conditional_edges("fact_check", _gen_route_check, {"ai_rewrite": "ai_rewrite", "nlp_polish": "nlp_polish"})
    g.add_edge("nlp_polish", "jd_analysis")
    g.add_edge("jd_analysis", "resume_generation")
    g.add_edge("resume_generation", END)
    return g.compile()


def generate(raw: ResumeData, jd: str = "") -> dict:
    st = _generate_graph().invoke({"raw": raw, "jd": jd or ""})
    return {"data": st["d"].model_dump(), "analysis": st["analysis"], "steps": st["steps"], "engine": st["engine"]}


def _profile_json(d: ResumeData) -> str:
    data = d.model_dump(exclude={"personal"})  # personal contact info is not sent to the AI
    return json.dumps(data, ensure_ascii=False)[:8000]
