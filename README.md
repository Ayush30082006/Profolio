# ProFolio — AI-Powered Resume Generator for Students

Mini project, Dept. of ISE, Dr. Ambedkar Institute of Technology:
Ayush Kumar Shaw (1DA24IS013), Ansh Jaiswal (1DA24IS008).

Students type their details, the AI improves the wording and checks the resume against a job description,
and they download a one-page resume as PDF, PNG or JPG. The AI never adds skills or qualifications the student
did not give. There are no accounts: resumes are saved in the student's own browser.

## Run it on a new computer (Windows)

You need **Python 3.10 or newer** ([python.org](https://www.python.org/downloads/), tick *Add python.exe to PATH*
while installing). Node.js is not needed, because the built website is already in `frontend/dist`.

1. Download the project: on GitHub click **Code → Download ZIP** and unzip it, or run
   `git clone <this repository's URL>`.
2. Double-click **`start.bat`**.
   - The first run creates `backend\.venv` and installs the Python packages (a few minutes, needs internet).
   - It opens <http://localhost:8000> in your browser.
3. Press `Ctrl+C` in the black window to stop the server. Next time, `start.bat` starts in seconds.

### Turning on the AI (Gemma 4 through Gemini)

Without a key the app uses its built-in offline NLP engine, so everything still works.
For the AI model:

1. Get a free key from Google AI Studio.
2. Open `backend\.env` (the first run of `start.bat` creates it) and put the key after `GOOGLE_API_KEY=`.
3. Run `start.bat` again.

`backend\.env` is never uploaded to GitHub, so each computer needs its own copy. Never commit a key.

## Features

- **Landing page** with a template showcase, and a **My resumes** library saved in the browser
  (rename, delete, light and dark mode).
- **Editor** with Details, Job match and Design tabs, a live A4 preview with zoom, and light and dark mode.
- **AI tools:** write a summary, improve any text, analyse a job description, or generate the whole resume.
  Every AI job can be stopped, and a generation can be undone.
- **No invented facts:** AI output that names a technology the student never mentioned is rejected.
  Missing job skills are shown as "learn next", never added.
- **Templates:** Classic, Modern, Minimal, Sidebar, Midnight, Mocha and more, with fonts, accent colour, section order
  and show/hide sections.
- **Download** as PDF (ReportLab, text-based and ATS-friendly), PNG or JPG.
- **Privacy:** contact details are not sent to the AI, analytics only run after consent, and there are `/privacy`
  and `/terms` pages.

## Tests

Double-click `run-tests.bat`, or from the `backend` folder:

```
.venv\Scripts\python -m pytest -q
```

## Changing the code

Run the backend and frontend in two terminals:

```
cd backend
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

```
cd frontend
npm install
npm run dev
```

Then open <http://localhost:5173>. When you are done, run `rebuild-frontend.bat` (or `npm run build` in `frontend`)
so `start.bat` serves the new version, and commit `frontend/dist` too.

## Settings (`backend/.env`)

All are optional. See `backend/.env.example` for the full list with comments.

| Setting | What it does |
|---|---|
| `GOOGLE_API_KEY` | Google AI Studio key for Gemma 4 31B (through LangChain + LangGraph) |
| `AI_PROVIDER` | `auto` (default) picks the first key set; otherwise the offline engine |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | Other AI providers that can be used instead |
| `STATS_KEY` | Key for the `/stats` analytics page. Empty means it is only open on the computer running the server |
| `SITE_URL` | The public address, used by the sitemap and preview image |

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Server status and which AI engine is active |
| GET | `/api/sample` | Sample student profile and job description |
| POST | `/api/ai/process-input` | Clean the input |
| POST | `/api/ai/improve` | Improve a summary, bullet or list of bullets |
| POST | `/api/ai/summary` | Write a professional summary |
| POST | `/api/ai/analyze-jd` | Job description analysis and match score |
| POST | `/api/ai/generate` | Full pipeline (every step of the flow chart) |
| POST | `/api/pdf` | Render the resume as PDF |
| POST | `/api/image?format=png\|jpg` | Render the resume as an image |
| POST | `/api/analytics/event` | Record a page view (only after consent) |
| GET | `/api/analytics/summary` | Analytics for the `/stats` page |

Interactive API docs: <http://localhost:8000/docs>.

## Folder structure

```
backend/
  app/
    main.py            FastAPI app; also serves the built website
    config.py          settings from backend/.env
    routers/           ai_routes.py (AI, PDF, image), analytics_routes.py
    services/          llm.py (Gemma via LangChain/LangGraph), nlp.py (offline engine),
                       ai_service.py, pdf.py (ReportLab), image.py (PDF to PNG/JPG)
    fonts/             fonts embedded in the PDFs
  tests/               pytest tests
  requirements.txt
frontend/
  src/
    pages/             Landing, Dashboard (My resumes), Editor, legal and stats pages
    components/        forms, preview, design panel, download menu, theme switch, ...
    styles.css         all styles
  dist/                the built website that start.bat serves
start.bat              one-click start
run-tests.bat          run the tests
rebuild-frontend.bat   rebuild frontend/dist after changing frontend/src
```

## Design

The look is written down in `DESIGN.md`. Fonts are self-hosted, icons are Phosphor, and colours are OKLCH tokens in
`frontend/src/styles.css`. Each colour family keeps one hue, gradients use eased stops, the focus ring is never removed,
nothing scrolls sideways, and full-height layouts use `svh` units.
