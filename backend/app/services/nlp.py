"""Offline NLP engine.

Rule-based natural-language processing that needs no API key:
  * input processing  - cleans and normalises what the student typed
  * text improvement  - grammar/spelling fixes, stronger action verbs, consistent style
  * summary writing   - builds a professional summary from the student's own data
  * job description analysis - extracts skills, qualifications and keywords from a JD
    and compares them with the student's profile.

It never adds a skill, qualification or experience the student did not provide.
The LLM service (llm.py) uses this as its fallback and for the deterministic parts.
"""
from __future__ import annotations

import re
from collections import Counter

from ..schemas import ResumeData

# ---------------------------------------------------------------------------
# Vocabulary
# ---------------------------------------------------------------------------
# canonical name -> aliases (lower-case unless the alias needs exact case)
SKILLS: dict[str, list[str]] = {
    # languages
    "Python": ["python"], "Java": ["java"], "JavaScript": ["javascript", "js", "es6"],
    "TypeScript": ["typescript", "ts"], "C": ["C"], "C++": ["c++", "cpp"], "C#": ["c#", "csharp"],
    "Go": ["golang", "Go"], "Rust": ["rust"], "Kotlin": ["kotlin"], "Swift": ["swift"],
    "PHP": ["php"], "Ruby": ["ruby"], "R": ["R"], "MATLAB": ["matlab"], "Scala": ["scala"],
    "Dart": ["dart"], "SQL": ["sql"], "Bash": ["bash", "shell scripting"],
    "HTML": ["html", "html5"], "CSS": ["css", "css3"],
    # web / frameworks
    "React": ["react", "react.js", "reactjs"], "Angular": ["angular"], "Vue.js": ["vue", "vue.js", "vuejs"],
    "Next.js": ["next.js", "nextjs"], "Node.js": ["node.js", "nodejs", "node"],
    "Express.js": ["express", "express.js", "expressjs"], "Django": ["django"], "Flask": ["flask"],
    "FastAPI": ["fastapi"], "Spring Boot": ["spring boot", "springboot", "spring"],
    "Tailwind CSS": ["tailwind", "tailwindcss", "tailwind css"], "Bootstrap": ["bootstrap"],
    "Redux": ["redux"], "jQuery": ["jquery"], "GraphQL": ["graphql"], "REST APIs": ["rest api", "rest apis", "restful", "rest"],
    "Flutter": ["flutter"], "React Native": ["react native"], "Android": ["android"], ".NET": [".net", "dotnet", "asp.net"],
    # data / AI
    "Machine Learning": ["machine learning", "ml"], "Deep Learning": ["deep learning"],
    "Artificial Intelligence": ["artificial intelligence", "ai"],
    "NLP": ["nlp", "natural language processing"], "Computer Vision": ["computer vision", "opencv"],
    "LLMs": ["llm", "llms", "large language models", "large language model", "generative ai", "genai"],
    "TensorFlow": ["tensorflow"], "PyTorch": ["pytorch"], "Keras": ["keras"], "scikit-learn": ["scikit-learn", "sklearn"],
    "Pandas": ["pandas"], "NumPy": ["numpy"], "Matplotlib": ["matplotlib"], "Data Analysis": ["data analysis", "data analytics"],
    "Data Visualization": ["data visualization", "data visualisation"], "Power BI": ["power bi", "powerbi"],
    "Tableau": ["tableau"], "Excel": ["excel", "ms excel"], "Statistics": ["statistics", "statistical"],
    "Big Data": ["big data"], "Spark": ["spark", "pyspark"], "Hadoop": ["hadoop"],
    # databases
    "MySQL": ["mysql"], "PostgreSQL": ["postgresql", "postgres"], "MongoDB": ["mongodb", "mongo"],
    "SQLite": ["sqlite"], "Redis": ["redis"], "Firebase": ["firebase"], "Oracle": ["oracle"],
    # cloud / devops / tools
    "AWS": ["aws", "amazon web services"], "Azure": ["azure"], "GCP": ["gcp", "google cloud"],
    "Docker": ["docker"], "Kubernetes": ["kubernetes", "k8s"], "CI/CD": ["ci/cd", "cicd", "continuous integration"],
    "Git": ["git"], "GitHub": ["github"], "Linux": ["linux", "unix"], "Jenkins": ["jenkins"],
    "Terraform": ["terraform"], "Postman": ["postman"], "Figma": ["figma"], "Jira": ["jira"],
    "Vercel": ["vercel"], "Nginx": ["nginx"],
    # CS fundamentals
    "Data Structures": ["data structures", "dsa"], "Algorithms": ["algorithms", "algorithm"],
    "OOP": ["oop", "object-oriented", "object oriented"], "DBMS": ["dbms", "database management"],
    "Operating Systems": ["operating systems"], "Computer Networks": ["computer networks", "networking"],
    "System Design": ["system design"], "Microservices": ["microservices", "microservice"],
    "Unit Testing": ["unit testing", "unit tests", "pytest", "jest", "junit"], "Agile": ["agile", "scrum"],
    "Cybersecurity": ["cybersecurity", "cyber security", "information security"],
    "Blockchain": ["blockchain"], "IoT": ["iot", "internet of things"], "Embedded Systems": ["embedded systems", "embedded"],
    "UI/UX": ["ui/ux", "ux", "user experience", "ui design"],
    # soft skills
    "Communication": ["communication"], "Teamwork": ["teamwork", "team player", "collaboration", "collaborate"],
    "Leadership": ["leadership", "lead a team"], "Problem Solving": ["problem solving", "problem-solving"],
    "Critical Thinking": ["critical thinking"], "Time Management": ["time management"],
    "Adaptability": ["adaptability", "adaptable"], "Attention to Detail": ["attention to detail", "detail-oriented"],
}

SOFT_SKILLS = {"Communication", "Teamwork", "Leadership", "Problem Solving", "Critical Thinking",
               "Time Management", "Adaptability", "Attention to Detail"}

STOPWORDS = set("""
a about above after again against all am an and any are as at be because been before being below between
both but by can could did do does doing down during each few for from further had has have having he her
here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not
now of off on once only or other our ours ourselves out over own same she should so some such than that the
their theirs them themselves then there these they this those through to too under until up very was we were
what when where which while who whom why will with would you your yours yourself yourselves also etc via
able ability across must may might shall within without per using use used well strong good excellent
knowledge understanding experience experienced work working job role candidate candidates looking team
including include includes required requirements requirement preferred plus skills skill year years
company opportunity responsibilities responsibility apply applicants position ideal intern internship
new great like make ensure help join based related relevant least minimum various other e.g i.e etc.
we're you'll you're it's day days week weeks time full part hands familiarity familiar exposure
build building code coding data develop developing deploy write writing science computer engineering
field student students motivated final-year pre-final-year participate participating join team's
pursuing b.e b.tech b.e./b.tech cgpa gpa degree services service such
""".split())

GERUND_TO_PAST = {
    "developing": "Developed", "building": "Built", "creating": "Created", "designing": "Designed",
    "implementing": "Implemented", "managing": "Managed", "testing": "Tested", "writing": "Wrote",
    "maintaining": "Maintained", "analysing": "Analysed", "analyzing": "Analyzed", "leading": "Led",
    "organising": "Organised", "organizing": "Organized", "fixing": "Fixed", "handling": "Handled",
    "making": "Built", "coding": "Coded", "deploying": "Deployed", "integrating": "Integrated",
}
_GER = "|".join(GERUND_TO_PAST)

# (pattern on lower-case text, replacement). "<G>" means: use the past tense of the captured gerund.
WEAK_PHRASES = [
    (rf"^(i\s+)?(was\s+)?(handled|involved\s+in|in\s+charge\s+of|tasked\s+with)\s+({_GER})\s+", "<G>"),
    (rf"^(i\s+)?(was\s+|am\s+)?responsible\s+for\s+({_GER})\s+", "<G>"),
    (r"^(i\s+)?(was\s+|am\s+)?responsible\s+for\s+", "Managed "),
    (rf"^(i\s+)?(have\s+)?worked\s+on\s+({_GER})\s+", "<G>"),
    (r"^(i\s+)?(have\s+)?worked\s+on\s+", "Developed "),
    (r"^(i\s+)?helped\s+(the\s+|my\s+|our\s+)?team\s+(to\s+)?", "Collaborated with the team to "),
    (r"^(i\s+)?helped\s+(in|with)\s+", "Assisted with "),
    (r"^(i\s+)?made\s+", "Built "),
    (r"^(i\s+)?did\s+", "Completed "),
    (r"^(i\s+)?was\s+(a\s+)?part\s+of\s+", "Contributed to "),
    (r"^(i\s+)?tried\s+to\s+", "Worked to "),
    (r"^(i\s+)?have\s+(done|made)\s+", "Completed "),
    (r"^i\s+(have\s+)?", ""),
]

TYPOS = {
    "teh": "the", "recieve": "receive", "acheive": "achieve", "acheived": "achieved", "achivement": "achievement",
    "achivements": "achievements", "managment": "management", "develope": "develop", "devlopment": "development",
    "developement": "development", "enviroment": "environment", "experiance": "experience", "knowlege": "knowledge",
    "responsibilty": "responsibility", "seperate": "separate", "succesful": "successful", "successfull": "successful",
    "sucessfully": "successfully", "succesfully": "successfully", "comunication": "communication",
    "communcation": "communication", "occured": "occurred", "begining": "beginning", "relevent": "relevant",
    "certifcate": "certificate", "certificaton": "certification", "programing": "programming",
    "proffesional": "professional", "profesional": "professional", "langauge": "language", "langauges": "languages",
    "applcation": "application", "aplication": "application", "databse": "database", "algorithim": "algorithm",
    "intrested": "interested", "intership": "internship", "acheive": "achieve", "analyse": "analyse",
    "wich": "which", "thier": "their", "untill": "until", "alot": "a lot", "becuase": "because", "basicly": "basically",
    "website's": "websites", "colaborated": "collaborated", "collabrated": "collaborated", "maintanance": "maintenance",
    "perfomance": "performance", "improvment": "improvement", "efficency": "efficiency", "utilised": "utilized",
}

PROPER_CASE = {
    "python": "Python", "java": "Java", "javascript": "JavaScript", "typescript": "TypeScript", "html": "HTML",
    "css": "CSS", "sql": "SQL", "mysql": "MySQL", "postgresql": "PostgreSQL", "mongodb": "MongoDB", "react": "React",
    "reactjs": "React", "nodejs": "Node.js", "node.js": "Node.js", "django": "Django", "flask": "Flask",
    "fastapi": "FastAPI", "github": "GitHub", "git": "Git", "aws": "AWS", "api": "API", "apis": "APIs",
    "docker": "Docker", "linux": "Linux", "ml": "ML", "ai": "AI", "nlp": "NLP", "ui": "UI", "ux": "UX",
    "json": "JSON", "tensorflow": "TensorFlow", "pytorch": "PyTorch", "numpy": "NumPy", "pandas": "Pandas",
    "opencv": "OpenCV", "firebase": "Firebase", "kotlin": "Kotlin", "android": "Android", "iot": "IoT",
    "dbms": "DBMS", "oop": "OOP", "dsa": "DSA", "cgpa": "CGPA", "gpa": "GPA", "llm": "LLM", "llms": "LLMs",
    "openai": "OpenAI", "vercel": "Vercel", "tailwind": "Tailwind", "bootstrap": "Bootstrap",
}

_DEGREE_PAT = re.compile(
    r"\b(b\.?\s?e\.?|b\.?\s?tech|m\.?\s?tech|bachelor'?s?|master'?s?|degree|diploma|graduat\w*|"
    r"pursuing|cgpa|gpa|percentage|\d+\+?\s*(years?|yrs?)|final[- ]year|pre[- ]final|batch|certif\w*)\b",
    re.I,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _alias_regex(alias: str) -> re.Pattern:
    flags = 0 if (alias[0].isupper() and len(alias) <= 2) or alias == "Go" else re.I
    return re.compile(r"(?<![A-Za-z0-9+#])" + re.escape(alias) + r"(?![A-Za-z0-9+#])", flags)


_SKILL_PATTERNS = [(canon, [_alias_regex(a) for a in aliases]) for canon, aliases in SKILLS.items()]


def find_skills(text: str) -> list[str]:
    """Return canonical skill names that appear in text, in order of first appearance."""
    hits: list[tuple[int, str]] = []
    for canon, pats in _SKILL_PATTERNS:
        pos = min((m.start() for p in pats for m in [p.search(text)] if m), default=None)
        if pos is not None:
            hits.append((pos, canon))
    # 'Java' inside 'JavaScript' is already excluded by the boundary rule
    return [c for _, c in sorted(hits)]


def _fix_case_and_typos(text: str, changes: list[str] | None = None) -> str:
    def repl(m: re.Match) -> str:
        w = m.group(0)
        lw = w.lower()
        if lw in TYPOS:
            fixed = TYPOS[lw]
            if changes is not None and fixed != lw:
                changes.append(f"Spelling: '{w}' -> '{fixed}'")
            return fixed[0].upper() + fixed[1:] if w[0].isupper() else fixed
        if lw in PROPER_CASE and w != PROPER_CASE[lw] and w.islower():
            return PROPER_CASE[lw]
        return w

    text = re.sub(r"[A-Za-z][A-Za-z.']*[A-Za-z]|[A-Za-z]", repl, text)
    text = re.sub(r"\bi\b", "I", text)
    return text


def clean_text(text: str) -> str:
    """Basic normalisation: whitespace, punctuation spacing, sentence capitalisation."""
    t = (text or "").replace("\r", " ").replace("\t", " ")
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\s+([,.;:!?])", r"\1", t)          # no space before punctuation
    t = re.sub(r"([,;:])(?=[A-Za-z])", r"\1 ", t)    # space after , ; :
    t = re.sub(r"\.{2,}", ".", t)
    t = re.sub(r"([.!?])\s*(?=[a-z])", lambda m: m.group(1) + " ", t)
    t = _fix_case_and_typos(t)
    # capitalise first letter of each sentence
    t = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), t)
    return t


# ---------------------------------------------------------------------------
# Text improvement
# ---------------------------------------------------------------------------
def improve_bullet(text: str) -> tuple[str, list[str]]:
    changes: list[str] = []
    original = text
    t = re.sub(r"^[\s\-*•·>]+", "", text or "")
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        return "", []
    t = _fix_case_and_typos(t, changes)
    low = t.lower()
    for pat, rep in WEAK_PHRASES:
        m = re.match(pat, low)
        if m:
            new_start = GERUND_TO_PAST[m.group(m.lastindex)] + " " if rep == "<G>" else rep
            t = new_start + t[m.end():]
            if new_start.strip():
                changes.append(f"Stronger action verb: '{new_start.split()[0]}'")
            if rep == "<G>":
                # keep a coordinated verb in the same tense: "Tested the app and fixing bugs" -> "... and fixed bugs"
                t = re.sub(rf"\b(and|,)\s+({_GER})\b",
                           lambda g: f"{g.group(1)} {GERUND_TO_PAST[g.group(2).lower()].lower()}", t)
            break
    t = re.sub(r"\s+([,.;:!?])", r"\1", t)
    t = re.sub(r"([,;:])(?=[A-Za-z])", r"\1 ", t)
    t = t.rstrip(" .;,")
    if t and t[0].islower():
        t = t[0].upper() + t[1:]
    if t != original.strip().rstrip(".") and not changes:
        changes.append("Cleaned formatting, capitalisation and punctuation")
    if not re.search(r"\d", t):
        changes.append("Tip: add a number (users, %, time saved) if you have a real one")
    return t, changes


def improve_paragraph(text: str) -> tuple[str, list[str]]:
    changes: list[str] = []
    t = _fix_case_and_typos(re.sub(r"\s+", " ", text or "").strip(), changes)
    before = t
    # remove first-person filler commonly found in student summaries
    t = re.sub(r"\b[Ii] am an?\s+", "", t, count=1)
    t = re.sub(r"\b[Ii] am\s+", "", t, count=1)
    t = re.sub(r"\bvery\s+", "", t)
    t = re.sub(r"\breally\s+", "", t)
    if t != before:
        changes.append("Removed first-person/filler words for a professional tone")
    t = clean_text(t)
    if t and t[-1] not in ".!?":
        t += "."
    if not changes:
        changes.append("Cleaned grammar, spacing and capitalisation")
    return t, changes


def improve_text(text: str, kind: str = "general") -> tuple[str, list[str]]:
    if kind == "bullets":
        lines = [ln for ln in re.split(r"\n+", text or "") if ln.strip()]
        out, changes = [], []
        for ln in lines:
            b, c = improve_bullet(ln)
            if b:
                out.append(b)
                changes += [x for x in c if not x.startswith("Tip")]
        return "\n".join(out), sorted(set(changes)) or ["Cleaned formatting"]
    if kind == "bullet":
        return improve_bullet(text)
    return improve_paragraph(text)


# ---------------------------------------------------------------------------
# Input processing
# ---------------------------------------------------------------------------
def _split_items(items: list[str]) -> list[str]:
    out: list[str] = []
    for it in items:
        for part in re.split(r"[,;|\n]", it or ""):
            part = part.strip(" .-•\t")
            if part:
                out.append(part)
    return out


def process_input(data: ResumeData) -> tuple[ResumeData, list[str]]:
    """Clean and normalise the raw form input. Returns (clean data, notes)."""
    notes: list[str] = []
    d = data.model_copy(deep=True)

    p = d.personal
    for f in ("name", "email", "phone", "location", "linkedin", "github", "website"):
        setattr(p, f, re.sub(r"\s+", " ", getattr(p, f) or "").strip())
    if p.name and p.name == p.name.lower():
        p.name = p.name.title()
        notes.append("Capitalised your name")
    p.email = p.email.lower()
    for f in ("linkedin", "github", "website"):
        v = getattr(p, f)
        if v:
            setattr(p, f, re.sub(r"^https?://(www\.)?", "", v).rstrip("/"))

    d.target_role = clean_text(d.target_role)
    d.career_interests = clean_text(d.career_interests)

    before = len(d.education)
    d.education = [e for e in d.education if (e.institution or e.degree).strip()]
    for e in d.education:
        for f in ("institution", "degree", "field", "start", "end", "score"):
            setattr(e, f, re.sub(r"\s+", " ", getattr(e, f) or "").strip())
    if len(d.education) < before:
        notes.append("Removed empty education entries")

    # skills: split comma lists, canonical casing, de-duplicate
    seen: set[str] = set()
    groups = []
    for g in d.skills:
        items = []
        for it in _split_items(g.items):
            canon = next((c for c in find_skills(it) if c.lower() == it.lower() or it.lower() in [a.lower() for a in SKILLS[c]]), None)
            name = canon or (it if not it.islower() else PROPER_CASE.get(it.lower(), it[0].upper() + it[1:]))
            if name.lower() not in seen:
                seen.add(name.lower())
                items.append(name)
        if items:
            groups.append(type(g)(category=clean_text(g.category) or "Skills", items=items))
    if sum(len(g.items) for g in d.skills) != sum(len(g.items) for g in groups):
        notes.append("Split, de-duplicated and standardised skill names")
    d.skills = groups

    for pr in d.projects:
        pr.title = clean_text(pr.title)
        pr.tech = ", ".join(_split_items([pr.tech]))
        pr.link = re.sub(r"^https?://(www\.)?", "", pr.link.strip()).rstrip("/")
        pr.bullets = [b.strip() for b in _split_bullets(pr.bullets) if b.strip()]
    d.projects = [pr for pr in d.projects if pr.title or pr.bullets]

    for ex in d.experience:
        ex.role = clean_text(ex.role)
        ex.organization = clean_text(ex.organization)
        ex.bullets = [b.strip() for b in _split_bullets(ex.bullets) if b.strip()]
    d.experience = [ex for ex in d.experience if ex.role or ex.organization]

    d.certifications = [c for c in d.certifications if c.name.strip()]
    for c in d.certifications:
        c.name, c.issuer, c.year = clean_text(c.name), clean_text(c.issuer), c.year.strip()
    d.achievements = [clean_text(a).rstrip(".") for a in d.achievements if a.strip()]
    d.extracurricular = [clean_text(a).rstrip(".") for a in d.extracurricular if a.strip()]

    if not p.name:
        notes.append("Missing: your name")
    if not p.email:
        notes.append("Missing: email address")
    if not d.education:
        notes.append("Missing: education details")
    if not d.skills:
        notes.append("Missing: skills")
    return d, notes


def _split_bullets(bullets: list[str]) -> list[str]:
    out = []
    for b in bullets:
        out += re.split(r"\n+", b or "")
    return out


# ---------------------------------------------------------------------------
# Summary generation
# ---------------------------------------------------------------------------
def _all_skills(d: ResumeData) -> list[str]:
    return [i for g in d.skills for i in g.items]


def generate_summary(d: ResumeData, priority_skills: list[str] | None = None) -> str:
    """Build a 2-3 sentence professional summary using only the student's data."""
    edu = d.education[0] if d.education else None
    role = d.target_role or "software development"
    tech = [s for s in _all_skills(d) if s not in SOFT_SKILLS]
    soft = [s for s in _all_skills(d) if s in SOFT_SKILLS]
    if priority_skills:
        pri = [s for s in priority_skills if s in tech]
        tech = pri + [s for s in tech if s not in pri]

    if edu and edu.degree:
        subject = f"{edu.degree}{' in ' + edu.field if edu.field and edu.field.lower() not in edu.degree.lower() else ''}"
        who = f"{subject} student" + (f" at {edu.institution}" if edu.institution else "")
        if edu.score:
            who += f" ({edu.score})"
    else:
        who = "Student"
    interest = d.career_interests.rstrip(".") if d.career_interests else ""
    if interest:
        interest = interest[0].lower() + interest[1:] if not interest[:2].isupper() else interest
        parts = [f"{who} with a strong interest in {interest}."]
    else:
        parts = [f"{who} seeking {_article(role)} {role} role." if d.target_role else f"{who}."]

    if tech:
        parts.append(f"Skilled in {_join(tech[:5])}" + (
            f", with hands-on experience building {_join([p.title for p in d.projects[:2] if p.title])}." if d.projects else "."))
    elif d.projects:
        parts.append(f"Built projects including {_join([p.title for p in d.projects[:2]])}.")
    if d.experience:
        ex = d.experience[0]
        parts.append(f"Gained practical experience as {_article(ex.role)} {ex.role}" + (f" at {ex.organization}." if ex.organization else "."))
    closing = f"Looking for {_article(role)} {role} role" if d.target_role else "Looking for an opportunity"
    if soft:
        closing += f" to apply strong {_join([s.lower() for s in soft[:2]])} skills and contribute to a team."
    else:
        closing += " to apply these skills and contribute to a team."
    if interest or d.target_role:
        parts.append(closing)
    return " ".join(parts)


def _article(word: str) -> str:
    return "an" if word[:1].lower() in "aeiou" else "a"


def _join(items: list[str]) -> str:
    items = [i for i in items if i]
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


# ---------------------------------------------------------------------------
# Job description analysis
# ---------------------------------------------------------------------------
def _profile_text(d: ResumeData, include_skills: bool = True) -> str:
    chunks = [d.summary, d.target_role, d.career_interests]
    if include_skills:
        chunks += _all_skills(d)
    for p in d.projects:
        chunks += [p.title, p.tech, *p.bullets]
    for e in d.experience:
        chunks += [e.role, e.organization, *e.bullets]
    for e in d.education:
        chunks += [e.degree, e.field]
    chunks += [c.name for c in d.certifications] + d.achievements + d.extracurricular
    return "\n".join(c for c in chunks if c)


def extract_keywords(jd: str, exclude: set[str], top: int = 12) -> list[str]:
    words = re.findall(r"[A-Za-z][A-Za-z+#.\-/]*[A-Za-z+#]|[A-Za-z]", jd)
    toks = [w.lower().strip(".") for w in words]
    excl = {e.lower() for e in exclude}
    for canon in exclude:
        for al in SKILLS.get(canon, []):
            excl.add(al.lower())
            excl.update(w for w in al.lower().split() if len(w) > 3)
    good = [t for t in toks if t not in STOPWORDS and len(t) > 2 and t not in excl]
    counts = Counter(good)
    bigrams = Counter(
        f"{a} {b}" for a, b in zip(toks, toks[1:])
        if a not in STOPWORDS and b not in STOPWORDS and len(a) > 2 and len(b) > 2 and a not in excl and b not in excl
    )
    ranked: list[tuple[str, float]] = [(b, c * 2.2) for b, c in bigrams.items() if c >= 2]
    ranked += [(w, float(c)) for w, c in counts.items()]
    ranked.sort(key=lambda x: (-x[1], x[0]))
    out: list[str] = []
    for k, _ in ranked:
        if any(k in o or o in k for o in out):
            continue
        out.append(k)
        if len(out) >= top:
            break
    return out


def extract_qualifications(jd: str) -> list[str]:
    sentences = re.split(r"(?<=[.!?])\s+|\n+|\s*[•\u2022]\s*", jd)
    quals = []
    for s in sentences:
        s = s.strip(" -*•\t")
        if 10 < len(s) < 220 and _DEGREE_PAT.search(s):
            quals.append(s.rstrip("."))
    return list(dict.fromkeys(quals))[:8]


def analyze_job_description(d: ResumeData, jd: str) -> dict:
    jd_skills = find_skills(jd)
    skill_names = {s.lower() for s in _all_skills(d)}
    # canonicalise the student's listed skills too (e.g. "reactjs" -> React)
    listed = set()
    for s in _all_skills(d):
        listed.update(c for c in find_skills(s))
        listed.add(s)
    listed_l = {s.lower() for s in listed} | skill_names
    elsewhere_text = _profile_text(d, include_skills=False)
    elsewhere = set(find_skills(elsewhere_text))

    matched, in_profile_not_listed, missing = [], [], []
    for s in jd_skills:
        if s.lower() in listed_l:
            matched.append(s)
        elif s in elsewhere:
            in_profile_not_listed.append(s)
        else:
            missing.append(s)

    total = len(jd_skills)
    score = round(100 * (len(matched) + 0.5 * len(in_profile_not_listed)) / total) if total else 0
    keywords = extract_keywords(jd, set(jd_skills))
    profile_l = _profile_text(d).lower()
    keyword_status = [{"keyword": k, "present": k.lower() in profile_l} for k in keywords]

    suggestions: list[str] = []
    for s in in_profile_not_listed:
        where = _where_mentioned(d, s)
        suggestions.append(f"Add \u201c{s}\u201d to your Skills section — you already used it in {where}.")
    if missing:
        suggestions.append(
            "The job also asks for: " + ", ".join(missing[:8]) +
            ". Only add these if you have genuinely used them; otherwise they are good topics to learn next "
            "(a small project would let you list them honestly)."
        )
    if d.target_role and d.summary and d.target_role.lower() not in d.summary.lower():
        suggestions.append(f"Mention your target role \u201c{d.target_role}\u201d in your summary.")
    if matched and d.summary and not any(m.lower() in d.summary.lower() for m in matched[:3]):
        suggestions.append("Name your strongest matching skills (" + ", ".join(matched[:3]) + ") in your summary.")
    missing_kw = [k["keyword"] for k in keyword_status if not k["present"]][:5]
    if missing_kw:
        suggestions.append("Where it truthfully describes your work, use the job description\u2019s wording: " + ", ".join(f"\u201c{k}\u201d" for k in missing_kw) + ".")
    bullets = [b for p in d.projects for b in p.bullets] + [b for e in d.experience for b in e.bullets]
    if bullets and not any(re.search(r"\d", b) for b in bullets):
        suggestions.append("Quantify at least one project result (e.g. accuracy %, users, response time) if you measured it.")
    if not suggestions:
        suggestions.append("Great match! Keep your most relevant project first.")

    return {
        "match_score": score,
        "jd_skills": jd_skills,
        "matched_skills": matched,
        "in_profile_not_listed": in_profile_not_listed,
        "missing_skills": missing,
        "keywords": keyword_status,
        "qualifications": extract_qualifications(jd),
        "suggestions": suggestions,
        "soft_skills_requested": [s for s in jd_skills if s in SOFT_SKILLS],
    }


def _where_mentioned(d: ResumeData, skill: str) -> str:
    for p in d.projects:
        if skill in find_skills("\n".join([p.title, p.tech, *p.bullets])):
            return f"your project \u201c{p.title}\u201d"
    for e in d.experience:
        if skill in find_skills("\n".join([e.role, *e.bullets])):
            return f"your {e.role} experience"
    return "your profile"


def prioritise_skills(d: ResumeData, matched: list[str]) -> None:
    """Move skills the job asks for to the front of each group (in place). Adds nothing new."""
    order = {s.lower(): i for i, s in enumerate(matched)}
    for g in d.skills:
        g.items.sort(key=lambda s: order.get(s.lower(), len(order) + 1))
    d.skills.sort(key=lambda g: min((order.get(s.lower(), 999) for s in g.items), default=999))


def add_listed_from_profile(d: ResumeData, skills: list[str]) -> list[str]:
    """Add skills the student already demonstrated in projects/experience to the skills list."""
    if not skills:
        return []
    existing = {s.lower() for s in _all_skills(d)}
    new = [s for s in skills if s.lower() not in existing]
    if not new:
        return []
    from ..schemas import SkillGroup
    tech_group = None
    for words in (("framework", "tool", "technolog", "technical"), ("skill",)):
        tech_group = next((g for g in d.skills if any(w in g.category.lower() for w in words)
                           and "soft" not in g.category.lower()), None)
        if tech_group:
            break
    if tech_group is None:
        tech_group = SkillGroup(category="Technical Skills", items=[])
        d.skills.insert(0, tech_group)
    tech_group.items.extend(new)
    return new
