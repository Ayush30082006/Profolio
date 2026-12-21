import { Link } from "../router.jsx";
import { openCookieSettings } from "./CookieBanner.jsx";

export default function Footer() {
  return (
    <footer className="site-footer">
      <span>© {new Date().getFullYear()} ProFolio · Mini project, Dept. of ISE, Dr. Ambedkar Institute of Technology</span>
      <nav aria-label="Legal">
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms and Conditions</Link>
        <button className="link-btn" onClick={openCookieSettings}>Cookie settings</button>
      </nav>
    </footer>
  );
}
