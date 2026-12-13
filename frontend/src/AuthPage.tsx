import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { supabase, supabaseConfigurationError } from "./auth/supabase";

const DEMO_EMAIL = (import.meta.env.VITE_DEMO_EMAIL || "").trim();
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || "";

function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { configured, loading, user, error: sessionError } = useAuth();
  const isSignup = location.pathname === "/signup";
  const requestedPath = searchParams.get("next") || "";
  const redirectPath = requestedPath === "/dashboard" || requestedPath.startsWith("/dashboard/")
    ? requestedPath
    : "/dashboard";
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to={redirectPath} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");

    if (!supabase) {
      setFormError(supabaseConfigurationError || "Supabase authentication is not configured.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const name = String(formData.get("name") || "").trim();
    if (isSignup && password !== formData.get("confirmPassword")) {
      setFormError("Those passwords don’t match. Please check and try again.");
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name },
            emailRedirectTo: new URL(redirectPath, window.location.origin).toString(),
          },
        });
        if (error) throw error;
        if (data.session) {
          navigate(redirectPath, { replace: true });
        } else {
          setNotice("Email confirmation is enabled in Supabase. Turn off Confirm email in the Email provider settings for immediate sign-in, then create the account again.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (!data.session) throw new Error("Supabase did not return a sign-in session. Please try again.");
        navigate(redirectPath, { replace: true });
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoSignIn() {
    setFormError("");
    setNotice("");
    if (!supabase) {
      setFormError(supabaseConfigurationError || "Supabase authentication is not configured.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
      });
      if (error) throw error;
      if (!data.session) throw new Error("Supabase did not return a demo sign-in session. Please try again.");
      navigate(redirectPath, { replace: true });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not sign in to the demo account.");
    } finally {
      setSubmitting(false);
    }
  }

  const alternatePath = isSignup ? "/login" : "/signup";

  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link className="auth-brand" to="/" aria-label="BriefReady home">
          <span className="landing-brand-mark">✦</span>
          <span>Brief<span>Ready</span></span>
        </Link>
        <div className="auth-story-content">
          <span className="section-kicker">A CLEARER WAY TO WORK</span>
          <h1>Better projects<br />begin with <em>clarity.</em></h1>
          <p>Bring every client conversation into focus with thoughtful, evidence-led project briefs.</p>
          <div className="auth-story-card"><span>✦</span><blockquote>“The best project plans start with the right questions.”</blockquote><small>THE BRIEFREADY PRINCIPLE</small></div>
        </div>
        <span className="auth-story-foot">Thoughtfully built for better client conversations.</span>
      </section>

      <section className="auth-form-side">
        <div className="auth-top-link"><span>{isSignup ? "Already have an account?" : "New to BriefReady?"}</span><Link to={`${alternatePath}${location.search}`}>{isSignup ? "Sign in" : "Create an account"}</Link></div>
        <div className="auth-form-wrap">
          <span className="auth-form-eyebrow">{isSignup ? "START WITH A CLEARER BRIEF" : "WELCOME BACK"}</span>
          <h2>{isSignup ? "Create your account" : "Sign in to BriefReady"}</h2>
          <p className="auth-form-intro">{isSignup ? "Set up your workspace to keep every project moving with clarity." : "Pick up where you left off and keep your projects moving."}</p>
          {configured && sessionError && <p className="auth-form-error" role="alert">{sessionError}</p>}
          {!configured && <div className="auth-config-notice" role="alert"><strong>Connect Supabase to enable accounts.</strong><p>{supabaseConfigurationError || "Add your Supabase project URL and publishable key to frontend/.env, then restart Vite."}</p><small>Get these values from Supabase Project Settings → API. Never put a service-role key in frontend settings.</small></div>}
          {loading && <p className="auth-form-notice" role="status">Restoring your secure session…</p>}
          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignup && <label htmlFor="full-name">Your name<input id="full-name" name="name" type="text" autoComplete="name" placeholder="Jordan Lee" required disabled={submitting || loading} /></label>}
            <label htmlFor="email">Email address<input id="email" name="email" type="email" autoComplete="email" placeholder="you@company.com" required disabled={submitting || loading} /></label>
            <label htmlFor="password">Password<input id="password" name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} placeholder="At least 8 characters" minLength={8} required disabled={submitting || loading} /></label>
            {isSignup && <label htmlFor="confirm-password">Confirm password<input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" placeholder="Enter your password again" minLength={8} required disabled={submitting || loading} /></label>}
            {configured && formError && <p className="auth-form-error" role="alert">{formError}</p>}
            {notice && <p className="auth-form-notice" role="status">{notice}</p>}
            <button className="button-primary auth-submit" type="submit" disabled={!configured || submitting || loading}>{submitting ? "Please wait…" : isSignup ? "Create account" : "Sign in"} <span>→</span></button>
          </form>
          {!isSignup && DEMO_EMAIL && DEMO_PASSWORD && (
            <button
              className="button-secondary auth-demo-button"
              type="button"
              onClick={() => void handleDemoSignIn()}
              disabled={!configured || submitting || loading}
            >
              {submitting ? "Signing in to demo…" : "Try the demo account"}
            </button>
          )}
          <p className="auth-disclaimer">Your password is sent directly to Supabase Auth. BriefReady does not store passwords.</p>
          <div className="auth-divider"><span /> <span>OR</span> <span /></div>
          <Link className="auth-workspace-link" to="/">Back to BriefReady <span>→</span></Link>
          <p className="auth-terms">Keep client information private and verify AI-generated analysis before sharing.</p>
        </div>
        <Link className="auth-home-link" to="/">← Back to BriefReady</Link>
      </section>
    </main>
  );
}

export default AuthPage;
