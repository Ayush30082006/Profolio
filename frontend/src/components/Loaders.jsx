// Loaders from the loading-ui registry (loading-ui.com/r/ring.json and /r/twin-orbit.json), ported to plain JSX.
// The originals inject a <style> tag and use Tailwind; our CSP only allows our own stylesheet, so the
// keyframes and classes live in styles.css (".lui-ring", ".lui-twin").

export function Ring({ className = "", ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={`lui-ring ${className}`} aria-hidden="true" {...props}>
      <path
        d="M21 12.0004C20.9999 13.901 20.3981 15.7528 19.2809 17.2904C18.1637 18.8279 16.5885 19.9723 14.7809 20.5596C12.9733 21.1469 11.0262 21.1468 9.21864 20.5594C7.41109 19.9721 5.83588 18.8276 4.71876 17.29C3.60165 15.7523 2.99999 13.9005 3 11.9999C3.00001 10.0993 3.60171 8.24755 4.71884 6.70994C5.83598 5.17233 7.4112 4.02785 9.21877 3.44052C11.0263 2.85319 12.9734 2.85316 14.781 3.44044"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

// A dot with two dots orbiting it, half a turn apart.
export function TwinOrbit({ className = "", label = "Loading" }) {
  return (
    <span role="status" className={`lui-twin ${className}`}>
      <span aria-hidden="true" className="lui-twin-dot" />
      <span aria-hidden="true" className="lui-twin-dot late" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

// Covers a text box while the AI writes into it: the twin orbit and a short line saying what is happening.
export function AiWorking({ text }) {
  return (
    <span className="ai-working" aria-live="polite">
      <TwinOrbit label={text} />
      <span aria-hidden="true">{text}</span>
    </span>
  );
}
