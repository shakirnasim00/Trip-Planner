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
  return (
    <LoginForm
      next={safeNext(params.next)}
      error={params.error ?? null}
      notice={params.notice ? (NOTICES[params.notice] ?? null) : null}
    />
  );
}
