import { NextResponse, type NextRequest } from "next/server";
import { getOrigin, safeNextPath } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /auth/callback?code=...&next=/path
 *
 * Google / GitHub -> Supabase -> here. Exchanges the one-time code for a session cookie,
 * then sends the user on. First-time users (onboarding not completed) are sent to
 * /onboarding so the frontend can ask the signup questions.
 */
export async function GET(request: NextRequest) {
  const origin = getOrigin(request);
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = safeNextPath(params.get("next"));

  // Provider-side errors (e.g. user pressed "Cancel") come back as ?error=...
  const providerError = params.get("error_description") ?? params.get("error");
  if (providerError || !code) {
    return NextResponse.redirect(`${origin}/?auth_error=${encodeURIComponent(providerError ?? "missing_code")}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("[auth/callback] exchangeCodeForSession failed:", error);
    return NextResponse.redirect(`${origin}/?auth_error=${encodeURIComponent(error?.message ?? "exchange_failed")}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", data.user.id)
    .maybeSingle();

  // A password-reset link must reach the new-password screen even before onboarding is done.
  const resetting = next.startsWith("/reset-password");
  const destination = !resetting && profile && !profile.onboarding_completed ? "/onboarding" : next;
  return NextResponse.redirect(`${origin}${destination}`);
}
