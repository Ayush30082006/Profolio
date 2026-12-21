import { Check } from "@phosphor-icons/react";
import { Ic } from "./Icon.jsx";

// The project flow chart from the synopsis, shown as a live progress strip.
export const FLOW = [
  "User Input",
  "Input Processing",
  "AI & NLP Processing",
  "Job Description Analysis",
  "Resume Generation",
  "Preview & Editing",
  "PDF Generation",
];

export default function FlowChart({ active = -1, done = -1, compact = false }) {
  return (
    <ol className={`flow ${compact ? "compact" : ""}`}>
      {FLOW.map((s, i) => (
        <li key={s} className={i <= done ? "done" : i === active ? "active" : ""}>
          <span className="dot">{i <= done ? <Ic i={Check} weight="bold" /> : i + 1}</span>
          <span className="label">{s}</span>
        </li>
      ))}
    </ol>
  );
}
