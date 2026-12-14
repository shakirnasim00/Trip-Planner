"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogoMark } from "../icons";
import styles from "./Auth.module.css";

type Mode = "signin" | "signup" | "forgot";

const COPY: Record<Mode, { title: string; lead: string; submit: string }> = {
  signin: { title: "Welcome back", lead: "Sign in to see your trips.", submit: "Sign in" },
  signup: { title: "Create your account", lead: "Plan trips with the people you're going with.", submit: "Create account" },
  forgot: { title: "Reset your password", lead: "We'll email you a link to choose a new one.", submit: "Send reset link" },
};

interface Props {
  next: string;
  error: string | null;
  notice: string | null;
}

export default function LoginForm({ next, error: initialError, notice }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState(initialError ? friendly(initialError) : "");
  // Set after sign-up or a reset request: "check your inbox"
  const [sent, setSent] = useState<{ to: string; kind: "confirm" | "reset" } | null>(null);

  const callback = (after: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(after)}`;

  function switchTo(m: Mode) {
    setMode(m);
    setError("");
    setPassword("");
  }

  async function google() {
    setBusy("google");
    setError("");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback(next) },
    });
    // On success the browser is already on its way to Google
    if (error) {
      setError(friendly(error.message));
      setBusy(null);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError("Enter a valid email, like name@example.com.");
    if (mode !== "forgot" && password.length < (mode === "signup" ? 8 : 1)) {
      return setError(mode === "signup" ? "Use at least 8 characters for your password." : "Enter your password.");
    }
    if (mode === "signup" && !name.trim()) return setError("Add your name so your travel mates know who you are.");

    setBusy("email");
    setError("");
    const auth = createClient().auth;

    if (mode === "signin") {
      const { error } = await auth.signInWithPassword({ email: address, password });
      if (error) {
        setBusy(null);
        return setError(friendly(error.message));
      }
      router.replace(next);
      router.refresh();
      return;
    }

    if (mode === "signup") {
      const { data, error } = await auth.signUp({
        email: address,
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: callback(next) },
      });
      setBusy(null);
      if (error) return setError(friendly(error.message));
      // Email confirmation off: signed in straight away
      if (data.session) {
        router.replace(next);
        router.refresh();
        return;
      }
      return setSent({ to: address, kind: "confirm" });
    }

    const { error } = await auth.resetPasswordForEmail(address, { redirectTo: callback("/auth/new-password") });
    setBusy(null);
    if (error) return setError(friendly(error.message));
    setSent({ to: address, kind: "reset" });
  }

  if (sent) {
    return (
      <AuthShell>
        <h1 className={styles.title}>Check your email</h1>
        <p className={styles.lead}>
          {sent.kind === "confirm" ? "We sent a link to confirm your account to " : "We sent a password reset link to "}
          <strong>{sent.to}</strong>. Open it on this device to continue.
        </p>
        <p className={styles.small}>Nothing there? Check your spam folder, or wait a minute and try again.</p>
        <button
          className={styles.linkBtn}
          onClick={() => {
            setSent(null);
            switchTo("signin");
          }}
        >
          Back to sign in
        </button>
      </AuthShell>
    );
  }

  const copy = COPY[mode];
  return (
    <AuthShell>
      <h1 className={styles.title}>{copy.title}</h1>
      <p className={styles.lead}>{copy.lead}</p>

      {notice && !error && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      {mode !== "forgot" && (
        <>
          <button className={styles.google} onClick={google} disabled={!!busy}>
            <GoogleLogo />
            {busy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <div className={styles.divider}>
            <span>or</span>
          </div>
        </>
      )}

      <form className={styles.form} onSubmit={submit} noValidate>
        {mode === "signup" && (
          <label className={styles.field}>
            <span>Your name</span>
            <input value={name} onChange={(e) => (setName(e.target.value), setError(""))} autoComplete="name" maxLength={60} />
          </label>
        )}
        <label className={styles.field}>
          <span>Email</span>
          <input
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => (setEmail(e.target.value), setError(""))}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        {mode !== "forgot" && (
          <div className={styles.field}>
            {/* The Forgot link sits beside the label, not inside it, so the label stays tied to the input */}
            <span className={styles.labelRow}>
              <label htmlFor="password">Password</label>
              {mode === "signin" && (
                <button type="button" className={styles.inlineLink} onClick={() => switchTo("forgot")}>
                  Forgot password?
                </button>
              )}
            </span>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => (setPassword(e.target.value), setError(""))}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
            {mode === "signup" && <small className={styles.hint}>At least 8 characters.</small>}
          </div>
        )}

        <p className={styles.error} role="alert">
          {error}
        </p>

        <button className={styles.submit} type="submit" disabled={!!busy}>
          {busy === "email" ? "One moment…" : copy.submit}
        </button>
      </form>

      <p className={styles.switch}>
        {mode === "signin" ? (
          <>
            New here?{" "}
            <button className={styles.linkBtn} onClick={() => switchTo("signup")}>
              Create an account
            </button>
          </>
        ) : (
          <>
            {mode === "signup" ? "Already have an account? " : "Remembered it? "}
            <button className={styles.linkBtn} onClick={() => switchTo("signin")}>
              Sign in
            </button>
          </>
        )}
      </p>
    </AuthShell>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <Link href="/" className={styles.brand} aria-label="Trip-Planner home">
        <LogoMark />
        tripplanner
      </Link>
      <section className={styles.card}>{children}</section>
    </main>
  );
}

/** Supabase's messages, reworded for people */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Try again, or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first. Check your inbox for the link we sent.";
  if (m.includes("already registered") || m.includes("already been registered")) return "There's already an account with that email. Sign in instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a minute, then try again.";
  if (m.includes("password") && (m.includes("weak") || m.includes("characters"))) return "Choose a stronger password: at least 8 characters.";
  if (m.includes("access_denied") || m.includes("denied")) return "Google sign-in was cancelled.";
  if (m.includes("fetch") || m.includes("network")) return "Couldn't reach the server. Check your connection and try again.";
  return message;
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
