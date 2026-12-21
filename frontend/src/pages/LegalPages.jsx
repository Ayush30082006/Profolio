// Privacy Policy, Terms and Conditions, and the custom 404 page.
import Footer from "../components/Footer.jsx";
import { openCookieSettings } from "../components/CookieBanner.jsx";
import { Link } from "../router.jsx";

const EFFECTIVE = "20 December 2026";
const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || "";

function Contact() {
  return CONTACT_EMAIL
    ? <>email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></>
    : <>contact the project team (Ayush Kumar Shaw and Ansh Jaiswal, Department of ISE, Dr. Ambedkar Institute of Technology, Bengaluru)</>;
}

function PublicShell({ children, title }) {
  return (
    <div className="public-page">
      <header className="topbar contained">
        <Link to="/" className="brand"><span className="logo" aria-hidden="true">P</span> ProFolio</Link>
        <div className="spacer" />
        <Link to="/" className="btn primary">Build my resume</Link>
      </header>
      <main className="legal" id="main">
        <h1>{title}</h1>
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function PrivacyPage() {
  return (
    <PublicShell title="Privacy Policy">
      <p className="muted">Effective {EFFECTIVE}</p>
      <p>
        ProFolio (“the app”, “we”) helps students write resumes. This policy explains what we collect, why, how
        long we keep it and the choices you have. There are no accounts: you don’t sign up, and we don’t keep your resume.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Your resume stays in your browser.</b> The details you type, job descriptions you paste and your design settings are saved in your own browser’s local storage, not on our server. Anyone who uses the same browser on the same device can open them, so delete them on a shared computer.</li>
        <li><b>Sent to our server only to do a job, then forgotten:</b> when you ask for an AI rewrite, a job match or a PDF, the content needed is sent to our server, processed and returned. It is not saved, logged or linked to you.</li>
        <li><b>Photo (optional):</b> the cropped square is kept with your resume in your browser. The original is not kept anywhere, and its hidden details (such as GPS location) are removed.</li>
        <li><b>Anonymous usage statistics (only if you allow analytics):</b> which page was viewed, which features were used (for example “PDF downloaded”), the website that linked to us, and whether the device is mobile or desktop. We do <b>not</b> store IP addresses.</li>
      </ul>

      <h2>Cookies and local storage</h2>
      <ul>
        <li><b>Your resumes (essential):</b> kept in your browser’s local storage so you can come back to them. We use no cookies.</li>
        <li><b>Consent choice (essential):</b> remembers whether you allowed analytics, in your browser’s local storage.</li>
        <li><b>Analytics ID (optional):</b> a random ID in local storage that lets us count unique visitors. It is created only after you allow analytics and deleted if you choose “Essential only”.</li>
      </ul>
      <p>We honour “Do Not Track” and Global Privacy Control signals. You can change your choice at any time in <button className="link-btn" onClick={openCookieSettings}>Cookie settings</button>.</p>

      <h2>How we use your data</h2>
      <ul>
        <li>To provide the app: generate text, analyse job descriptions and create PDFs.</li>
        <li>To keep the app working for everyone, by briefly counting requests from each network address and slowing down anyone who sends too many. These counts live only in memory and are never saved.</li>
        <li>To understand, in aggregate, which features are useful (only with your permission).</li>
      </ul>
      <p>We do not sell your data, show advertising or use your resumes to train AI models.</p>

      <h2>AI processing</h2>
      <p>
        By default, text is improved by an engine that runs on our own server. If the operator connects an external AI service
        (Google’s Gemini API, OpenAI or Anthropic), the resume content needed for a request is sent to that service to produce the result. Your name,
        email, phone number, location and profile links are never included in these requests. Those providers process the
        data under their own API terms.
      </p>
      <p>
        If you add a photo, you crop it yourself and that happens entirely in your browser. It is never sent to an AI service.
        It only reaches our server inside a PDF request, so it can be placed on the page, and is not kept afterwards.
      </p>

      <h2>How long we keep data</h2>
      <ul>
        <li>Resumes: in your browser until you delete them or clear your browser data. Our server keeps no copy.</li>
        <li>Anonymous usage statistics: 180 days, then automatically deleted.</li>
      </ul>

      <h2>Your rights</h2>
      <p>You can, at any time:</p>
      <ul>
        <li><b>See and correct</b> your resumes by opening them in the editor.</li>
        <li><b>Delete</b> any resume on <i>My resumes</i>, or all of them by clearing this site’s data in your browser settings. Deletion is permanent.</li>
        <li><b>Withdraw consent</b> for analytics in Cookie settings.</li>
      </ul>
      <p>These rights reflect India’s Digital Personal Data Protection Act, 2023 and similar laws such as the GDPR.</p>

      <h2>Security</h2>
      <p>
        Data is sent over HTTPS when the app is deployed, nothing you type is stored on our server, and the site uses security
        headers and limits on automated use. No system is perfectly secure, so please do not put information in a resume that you
        would not put on a real resume.
      </p>

      <h2>Children</h2>
      <p>The app is meant for students aged 16 and over. If you are younger, please use it with a parent or teacher.</p>

      <h2>Changes and contact</h2>
      <p>We will update the date at the top when this policy changes. For questions or requests, <Contact />.</p>
      <p>See also our <Link to="/terms">Terms and Conditions</Link>.</p>
    </PublicShell>
  );
}

export function TermsPage() {
  return (
    <PublicShell title="Terms and Conditions">
      <p className="muted">Effective {EFFECTIVE}</p>
      <p>By using ProFolio, you agree to these terms. If you do not agree, please do not use the app.</p>

      <h2>1. The service</h2>
      <p>
        The app helps you write a resume: it improves wording, suggests a summary, compares your profile with a job description
        and creates a PDF. It was built as a student mini project and is provided free of charge, “as is”, without any guarantee
        that it will always be available or error-free.
      </p>

      <h2>2. No account, your copy</h2>
      <ul>
        <li>You don’t need an account. Your resumes are saved in your own browser, and we keep no copy, so we cannot recover one you delete or lose.</li>
        <li>Download your PDF to keep a copy that doesn’t depend on this browser.</li>
      </ul>

      <h2>3. Your content and honesty</h2>
      <ul>
        <li>You own the resume content you enter. You give us permission to process it only to run the app for you.</li>
        <li>
          You are responsible for everything in your resume. The app is designed not to add skills or experience you did not
          provide, but AI-generated text can still contain mistakes. <b>Check every line before you send your resume</b>, and never
          claim qualifications, grades or experience you do not have.
        </li>
        <li>Do not upload content that is unlawful, belongs to someone else without permission, or contains other people’s personal data without their consent.</li>
      </ul>

      <h2>4. Acceptable use</h2>
      <p>Do not try to break, overload or gain unauthorised access to the app, scrape it, or use it to send spam.</p>

      <h2>5. No job guarantee</h2>
      <p>Match scores and suggestions are guidance only. We do not guarantee interviews, internships, placements or job offers.</p>

      <h2>6. Ending your use</h2>
      <p>
        You can stop using the app at any time and delete your resumes from your browser. We may block automated or abusive use.
      </p>

      <h2>7. Liability</h2>
      <p>
        To the extent the law allows, the project team is not liable for indirect losses, or for decisions made based on content
        generated by the app. Nothing in these terms limits rights you have under consumer law.
      </p>

      <h2>8. Changes and governing law</h2>
      <p>
        We may update these terms and will change the date at the top when we do. These terms are governed by the laws of India,
        and the courts of Bengaluru, Karnataka have jurisdiction.
      </p>

      <h2>9. Contact</h2>
      <p>Questions about these terms: <Contact />. See also our <Link to="/privacy">Privacy Policy</Link>.</p>
    </PublicShell>
  );
}

export function NotFoundPage() {
  return (
    <div className="public-page">
      <header className="topbar contained">
        <Link to="/" className="brand"><span className="logo" aria-hidden="true">P</span> ProFolio</Link>
      </header>
      <main className="not-found" id="main">
        <div className="not-found-card">
          <p className="nf-code" aria-hidden="true">404</p>
          <h1>Page not found</h1>
          <p className="muted">The page <code>{window.location.pathname}</code> doesn’t exist. It may have moved, or the link may have a typo.</p>
          <Link to="/" className="btn primary">Go to the resume builder</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
