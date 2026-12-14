"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth/LoginForm";
import styles from "@/components/auth/Auth.module.css";
import { createClient } from "@/lib/supabase/client";

/** Reached from the password-reset email (via /auth/callback, which signs them in first) */
export default function NewPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      return setError(
        error.message.toLowerCase().includes("session")
          ? "This reset link has expired. Request a new one from the sign-in page."
          : error.message,
      );
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <AuthShell>
      <h1 className={styles.title}>Choose a new password</h1>
      <p className={styles.lead}>You&apos;ll use it to sign in from now on.</p>
      <form className={styles.form} onSubmit={submit} noValidate>
        <label className={styles.field}>
          <span>New password</span>
          <input type="password" autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          <small className={styles.hint}>At least 8 characters.</small>
        </label>
        <p className={styles.error} role="alert">
          {error}
        </p>
        <button className={styles.submit} type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </button>
      </form>
    </AuthShell>
  );
}
