import { NextResponse, type NextRequest } from "next/server";
import { getOrigin } from "@/lib/http";
import { createClient } from "@/lib/supabase/server";

/**
 * POST /auth/signout  -> clears the session cookie, redirects to "/".
 * POST only, so a third-party page can't log users out with an <img> tag.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${getOrigin(request)}/`, { status: 303 });
}
