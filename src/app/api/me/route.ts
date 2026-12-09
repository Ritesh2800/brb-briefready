import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /api/me -> the signed-in user and their profile, or 401.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data: profile, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (error) {
    console.error("[api/me] profile lookup failed:", error);
    return NextResponse.json({ error: "profile_lookup_failed" }, { status: 500 });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      provider: user.app_metadata.provider,
      providers: user.app_metadata.providers,
      created_at: user.created_at,
    },
    profile,
  });
}
