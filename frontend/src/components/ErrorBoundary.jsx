// If any page throws while rendering, show a way out instead of a blank white screen.
// Saved resumes stay in this browser, so going back to "My resumes" is always safe.
import { Component } from "react";

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("ProFolio crashed while rendering:", error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="public-page crash" id="main">
        <div className="crash-card" role="alert">
          <h1 className="page-title">Something went wrong on this page</h1>
          <p className="muted">Your resumes are still saved in this browser. Reload to try again, or go back to your list.</p>
          <div className="row">
            <button className="btn primary" onClick={() => location.reload()}>Reload the page</button>
            <a className="btn ghost" href="/build">Go to My resumes</a>
          </div>
        </div>
      </main>
    );
  }
}
