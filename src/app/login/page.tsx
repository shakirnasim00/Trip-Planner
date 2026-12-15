import type { Metadata } from "next";
import LoginForm from "@/components/auth/LoginForm";
import { safeNext } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in · Trip-Planner" };

const NOTICES: Record<string, string> = {
  link: "That link has been used or opened in a different browser. If you just confirmed your email, sign in below.",
  signedout: "You've been signed out.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const notice = params.notice ? (NOTICES[params.notice] ?? null) : null;
  return (
    <LoginForm
      next={next}
      error={params.error ?? null}
      notice={notice ?? (next.startsWith("/invite/") ? "Sign in or create an account to join the trip you were invited to." : null)}
    />
  );
}
