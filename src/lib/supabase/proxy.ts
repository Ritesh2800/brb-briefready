import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isDemoActive, isDemoEmail } from "@/lib/demoAccess";
import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/env";

/**
 * Refreshes the Supabase session cookie on every request so Server Components and
 * Route Handlers always see a valid session. Does not redirect; route protection is
 * done per-route (API routes return 401).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Without Supabase configured there is no session to refresh; let the request through
  // so pages that don't need auth (e.g. the home-page demo) still work.
  if (!hasSupabaseEnv) return response;

  const { url, key } = getSupabaseEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Must run before anything else: triggers token refresh if needed.
  const { data } = await supabase.auth.getClaims();

  // The judge demo account only works for its week: end any session still open after that.
  if (isDemoEmail(data?.claims?.email as string | undefined) && !isDemoActive()) {
    await supabase.auth.signOut();
  }

  return response;
}
