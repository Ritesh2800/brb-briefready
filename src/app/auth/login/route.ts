import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getOrigin, safeNextPath } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

const Provider = z.enum(["google", "github"]);

/**
 * GET /auth/login?provider=google|github&next=/some/path
 *
 * Starts the OAuth (PKCE) flow server-side and redirects the browser to Google / GitHub.
 * The frontend just links a button to this URL.
 */
export async function GET(request: NextRequest) {
  const origin = getOrigin(request);
  const params = request.nextUrl.searchParams;

  const provider = Provider.safeParse(params.get("provider"));
  if (!provider.success) {
    return NextResponse.json(
      { error: "invalid_provider", message: "provider must be 'google' or 'github'" },
      { status: 400 },
    );
  }

  const next = safeNextPath(params.get("next"));
  const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.data,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      // Ask Google to always show the account chooser (handy when testing several accounts).
      queryParams: provider.data === "google" ? { prompt: "select_account" } : undefined,
    },
  });

  if (error || !data.url) {
    console.error("[auth/login] signInWithOAuth failed:", error);
    return NextResponse.redirect(`${origin}/?auth_error=${encodeURIComponent(error?.message ?? "oauth_start_failed")}`);
  }

  // The PKCE code verifier cookie set by the client above is attached to this response.
  return NextResponse.redirect(data.url);
}
