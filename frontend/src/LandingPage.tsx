import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

function LandingPage() {
  const [demoOpen, setDemoOpen] = useState(false);

  useEffect(() => {
    if (!demoOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setDemoOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [demoOpen]);

  return (
    <div className="landing-page">
      <header className="landing-nav-wrap">
        <nav className="landing-nav" aria-label="Main navigation">
          <Link className="landing-brand" to="/" aria-label="BriefReady home">
            <span className="landing-brand-mark">✦</span>
            <span>Brief<span>Ready</span></span>
          </Link>
          <div className="landing-links">
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#about">About</a>
          </div>
          <div className="landing-account-links"><Link to="/login">Log in</Link><Link className="nav-cta" to="/signup">Sign up <span>↗</span></Link></div>
        </nav>
      </header>

      <main>
        <section className="landing-hero" id="home">
          <div className="hero-orbit hero-orbit-left" aria-hidden="true">⌁</div>
          <div className="hero-orbit hero-orbit-right" aria-hidden="true">⌁</div>
          <div className="hero-pill"><span>✦</span> AI-POWERED PROJECT ANALYSIS</div>
          <h1>Turn Client Requests<br />into <em>Clear Projects</em></h1>
          <p>Get instant AI analysis, identify missing details, and create a perfect project brief — in seconds.</p>
          <div className="hero-actions">
            <Link className="button-primary" to="/dashboard">Analyse Your Request <span>→</span></Link>
            <button className="button-secondary" type="button" onClick={() => setDemoOpen(true)}>View Demo <span>▷</span></button>
          </div>
          <div className="hero-proof"><span className="proof-stars">★★★★★</span> Clearer briefs, better client conversations</div>

          <div className="preview-frame" aria-label="Static preview of the BriefReady analysis workspace">
            <div className="preview-browser-bar"><span /><span /><span /><div>app.briefready.ai / analysis</div><b>•••</b></div>
            <img src="/dashboard-preview.svg" alt="BriefReady dashboard preview showing an AI project analysis, prioritised questions, editable brief, and deliverables checklist" />
          </div>
          <div className="preview-caption"><span className="caption-dot" /> A clearer brief, before the work begins</div>
        </section>

        <section className="landing-section features-section" id="features">
          <div className="section-intro">
            <span className="section-kicker">LESS GUESSWORK. MORE GOOD WORK.</span>
            <h2>Every detail, <em>in its place.</em></h2>
            <p>Turn unstructured client notes into a reliable starting point for your next project.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card feature-lilac"><span className="feature-icon">✳</span><h3>See what’s confirmed</h3><p>Keep explicitly stated requirements grounded in the client’s original words.</p><span className="feature-number">01</span></article>
            <article className="feature-card feature-mint"><span className="feature-icon">⌕</span><h3>Find the fuzzy bits</h3><p>Spot ambiguous scope, missing details, and decisions to resolve before work begins.</p><span className="feature-number">02</span></article>
            <article className="feature-card feature-blue"><span className="feature-icon">↗</span><h3>Ask better questions</h3><p>Get prioritised follow-ups that help move the conversation toward a clear plan.</p><span className="feature-number">03</span></article>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-section-copy">
            <span className="section-kicker">A SIMPLE WAY TO GET ALIGNED</span>
            <h2>Clarity before<br /><em>commitment.</em></h2>
            <p>Bring the raw request. Leave with a thoughtful brief you can edit, share, and use to guide your next client conversation.</p>
            <Link className="button-primary" to="/dashboard">Start an analysis <span>→</span></Link>
          </div>
          <div className="steps-list">
            <article className="landing-step"><span>01</span><div><h3>Paste the request</h3><p>Drop in the client’s message, rough notes, or project idea.</p></div></article>
            <article className="landing-step"><span>02</span><div><h3>Let AI organise the details</h3><p>BriefReady separates confirmed facts from unclear and missing information.</p></div></article>
            <article className="landing-step"><span>03</span><div><h3>Make the brief your own</h3><p>Edit the brief, complete the checklist, and copy questions for your client.</p></div></article>
          </div>
        </section>

        <section className="about-section" id="about">
          <div className="about-story">
            <span className="section-kicker">WHY BRIEFREADY EXISTS</span>
            <h2>Good work starts<br />with <em>being understood.</em></h2>
            <p>Client requests often arrive as scattered notes, quick messages, and big ideas. BriefReady helps independent teams and creative professionals turn those first conversations into a clearer, more confident place to begin.</p>
            <p>We believe AI should help organise the conversation—not invent decisions on your behalf. Every analysis separates what was said from what still needs to be agreed.</p>
            <Link className="about-link" to="/dashboard">See how it works <span>→</span></Link>
          </div>
          <div className="about-principles">
            <div className="about-principles-top"><span className="about-principle-mark">✦</span><span>THE BRIEFREADY PROMISE</span></div>
            <h3>Useful clarity.<br />Never made-up certainty.</h3>
            <div className="about-principle-row"><span>01</span><div><strong>Evidence before assumptions</strong><p>Keep requirements tied to the client’s actual words.</p></div></div>
            <div className="about-principle-row"><span>02</span><div><strong>Questions before commitments</strong><p>Make open decisions visible while there’s still time.</p></div></div>
            <div className="about-principle-row"><span>03</span><div><strong>People stay in control</strong><p>Review, edit, and confirm every brief with your client.</p></div></div>
          </div>
        </section>

        <section className="landing-cta" id="get-started">
          <div className="cta-sparkle" aria-hidden="true">✦</div>
          <span className="section-kicker">YOUR NEXT PROJECT STARTS HERE</span>
          <h2>Make the brief clear<br />before making the commitment.</h2>
          <Link className="button-primary" to="/dashboard">Analyse your request <span>→</span></Link>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="landing-brand" to="/"><span className="landing-brand-mark">✦</span><span>Brief<span>Ready</span></span></Link>
        <p>Make the brief clear before making the commitment.</p>
        <span>Thoughtfully built for better projects.</span>
      </footer>

      {demoOpen && (
        <div className="demo-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDemoOpen(false);
        }}>
          <section className="demo-dialog" role="dialog" aria-modal="true" aria-labelledby="demo-title">
            <button className="demo-close" type="button" aria-label="Close demo" onClick={() => setDemoOpen(false)}>×</button>
            <span className="section-kicker">A QUICK PRODUCT TOUR</span>
            <h2 id="demo-title">From client note to clear next steps.</h2>
            <p className="demo-description">BriefReady analyses a request with the AI backend, then groups the result into evidence-backed requirements, open questions, and a brief you can edit.</p>
            <img src="/dashboard-preview.svg" alt="Static product tour preview of a BriefReady project analysis" />
            <div className="demo-highlights"><span>01 <b>Understand</b></span><span>02 <b>Clarify</b></span><span>03 <b>Plan</b></span></div>
            <Link className="button-primary" to="/dashboard" onClick={() => setDemoOpen(false)}>Try it with your request <span>→</span></Link>
          </section>
        </div>
      )}
    </div>
  );
}

export default LandingPage;
