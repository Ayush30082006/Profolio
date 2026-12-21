// Job description analysis: paste a JD, see matching / missing skills, keywords and suggestions.
import { BookOpen, CheckCircle, GraduationCap, Key, Lightbulb, PlusCircle, Sparkle, Stop } from "@phosphor-icons/react";
import { Ring } from "./Loaders.jsx";
import { Ic } from "./Icon.jsx";
import { hang, withMarks } from "../typography.jsx";
import { AnalysisSkeleton, Handoff } from "./Skeleton.jsx";

// Urgency is always said in words; colour only repeats it.
function matchLevel(score) {
  if (score >= 70) return { cls: "strong", label: "Strong match", note: "Ready to apply." };
  if (score >= 40) return { cls: "fair", label: "Fair match", note: "Worth tailoring before you apply." };
  return { cls: "low", label: "Low match", note: "Needs work: this role asks for many skills not on your resume." };
}

export default function JobPanel({ jd, setJd, analysis, onAnalyze, onLoadSample, onAddSkills, busy, otherBusy, onStop }) {
  const a = analysis;
  const level = a ? matchLevel(a.match_score) : null;

  return (
    <div className="forms">
      <section className="form-section">
        <div className="fs-head">
          <h3>Job description</h3>
          <button className="btn tiny" onClick={onLoadSample}>Load sample JD</button>
        </div>
        <p className="muted small">
          Paste the internship / job posting. The analyser extracts required skills, qualifications and keywords and compares
          them with <b>your</b> profile. It never adds skills you don’t have — missing ones are shown as things to learn.
        </p>
        <textarea rows={10} value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste the job description here…"
          aria-label="Job description" />
        {busy
          ? <button className="btn ai-stop" onClick={onStop}><Ring /> Analysing… Stop <Ic i={Stop} weight="fill" /></button>
          : <button className="btn glass-ai" disabled={otherBusy || jd.trim().length < 20} onClick={onAnalyze}><Ic i={Sparkle} weight="fill" /> Analyse job description</button>}
      </section>

      {(busy || a) && (
        <Handoff ready={!busy && !!a} skeleton={<AnalysisSkeleton />}>
          {a && (
        <section className="form-section analysis">
          <div className="score-row">
            <div className={`score ${level.cls}`} style={{ "--p": a.match_score }} role="img"
              aria-label={`${a.match_score}% — ${level.label}`}>
              <span>{a.match_score}%</span>
            </div>
            <div>
              <h3 className={`score-label ${level.cls}`}>{level.label}</h3>
              <p className="muted small">
                {level.note} {a.matched_skills.length} of {a.jd_skills.length} skills the job asks for are on your resume.
                <br />Engine: {a.engine}
              </p>
            </div>
          </div>

          <h4><Ic i={CheckCircle} /> You have these — the job wants them</h4>
          <div className="chips">{a.matched_skills.length ? a.matched_skills.map((s) => <span className="chip ok" key={s}>{s}</span>) : <span className="muted small">None yet</span>}</div>

          {a.in_profile_not_listed.length > 0 && (
            <>
              <h4><Ic i={PlusCircle} /> Action needed: used in your projects but missing from Skills</h4>
              <div className="chips">
                {a.in_profile_not_listed.map((s) => <span className="chip warn" key={s}>{s}</span>)}
                <button className="btn tiny" onClick={() => onAddSkills(a.in_profile_not_listed)}>Add to skills</button>
              </div>
            </>
          )}

          <h4><Ic i={BookOpen} /> Missing: requested skills not in your profile</h4>
          <p className="muted small">Don’t add these unless you have really used them. Otherwise, they’re good things to learn next.</p>
          <div className="chips">{a.missing_skills.length ? a.missing_skills.map((s) => <span className="chip miss" key={s} title="Missing from your profile">{s}</span>) : <span className="muted small">Nothing missing</span>}</div>

          {a.keywords.length > 0 && (
            <>
              <h4><Ic i={Key} /> Important keywords</h4>
              <p className="muted small">Green = already on your resume. Grey = not on your resume yet.</p>
              <div className="chips">{a.keywords.map((k) => <span className={`chip ${k.present ? "ok" : "neutral"}`} key={k.keyword} title={k.present ? "Already on your resume" : "Not on your resume"}>{k.keyword}</span>)}</div>
            </>
          )}

          {a.qualifications.length > 0 && (
            <>
              <h4><Ic i={GraduationCap} /> Qualifications mentioned</h4>
              <ul className="plain">{a.qualifications.map((q, i) => <li key={i} className={hang(q)}>{q}</li>)}</ul>
            </>
          )}

          <h4><Ic i={Lightbulb} /> Suggestions</h4>
          <ul className="plain suggestions">{a.suggestions.map((s, i) => <li key={i} className={hang(s)}>{withMarks(s)}</li>)}</ul>
        </section>
          )}
        </Handoff>
      )}
    </div>
  );
}
