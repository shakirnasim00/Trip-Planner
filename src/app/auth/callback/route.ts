import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Google sign-in, "confirm your email" links and password-reset links land.
 * Swaps the one-time code for a session cookie, then carries on to ?next.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");

  // Google (or the email link) reported a problem, e.g. the person cancelled
  const providerError = searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(providerError)}`);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  // Usually an email link opened in a different browser than the one used to sign up. Supabase has
  // still confirmed the address by this point, so signing in normally works.
  return NextResponse.redirect(`${origin}/login?notice=link`);
}
