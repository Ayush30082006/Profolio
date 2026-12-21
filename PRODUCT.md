# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
College students, mainly engineering students in India, writing their first resume for internships and campus placements. They know what they have done (courses, projects, a CGPA, maybe one internship) but not how to phrase it or what a recruiter scans for. They usually arrive with a specific job or internship posting in mind. (Confirmed: students first.)

Secondary: teachers evaluating the project as a college mini-project (Dept. of ISE, Dr. Ambedkar Institute of Technology). They see the same product; it is not designed around them.

## Product Purpose
ProFolio turns a student's own details into a clean, job-ready resume. It processes the input, improves the wording with an AI language model (or an offline NLP engine), compares the profile with a pasted job description, generates the resume, lets the student edit it with a live preview, and exports a PDF. Success: a student leaves with a resume they would actually send, built only from things they really did.

## Positioning
It never invents qualifications. The AI rewrites wording but cannot add skills, employers or results the student did not enter; skills a job asks for that the student lacks are shown as "missing", not inserted. That honesty, plus the job-description match, is the difference from generic resume templates and from asking a chatbot.

## Operating Context
Used on laptops and phones, often the night before an application deadline, with a job posting open in another tab. The output is a one-page PDF uploaded to a placement portal or emailed.

## Capabilities and Constraints
- Accounts (email + password, HttpOnly session cookie), saved resumes, data export and account deletion.
- Flow (from the synopsis): User Input → Input Processing → AI & NLP Processing → Job Description Analysis → Resume Generation → Preview & Editing → PDF Generation.
- AI: OpenAI- or Anthropic-compatible model when a key is set on the server; otherwise a built-in offline NLP engine. Contact details are never sent to the AI.
- Job description analysis: match score, matching skills, skills used in projects but missing from the Skills list, missing skills, keywords, qualifications, suggestions.
- 3 resume templates (Classic, Modern, Minimal), font, size, accent colour, section order and visibility.
- Stack: React 19 + Vite frontend, FastAPI + SQLAlchemy backend, ReportLab PDFs. Strict CSP (self-hosted fonts and assets only).
- Free. No pricing, no paid tier.

## Brand Commitments
- Name: **ProFolio** (renamed from "ResumeAI for Students" on 2026-12-20, user's choice).
- Voice: plain, direct, encouraging, never hype. Say what the tool does; no invented promises about getting hired.

## Evidence on Hand
- A real sample resume (`backend/app/sample_data.py`: a B.E. Information Science student, projects, skills) and a real sample job description.
- Real app output: the live preview, the PDF, the job-match analysis.
- None: no testimonials, user counts, ratings, company logos or press. Do not fabricate any (confirmed).

## Product Principles
1. Only the student's own facts. Improve how it is said, never what is claimed.
2. Show the result early: the resume itself is the proof.
3. Be honest about gaps: missing skills are shown as things to learn.
4. Fast to a finished PDF; everything editable afterwards.
5. Respect privacy: minimal data, consent-based analytics, easy export and deletion.

## Accessibility & Inclusion
WCAG 2.2 AA: 4.5:1 text contrast, visible focus ring (never removed), full keyboard use, 24px+ targets (44px on touch), reduced-motion support, no sideways scrolling on phones. Plus the owner's standing UI rules (OKLCH single-hue families, eased gradients, tinted shadows, no wrapped button text, svh units, slashed zeros, hanging quotes).
