import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/**
 * PATCH /api/profile -> update the signed-in user's profile / onboarding answers.
 *
 * `onboarding` is a free-form object for now; tighten this schema once the
 * onboarding questions are final.
 */
const ProfileUpdate = z
  .object({
    full_name: z.string().trim().min(1).max(120).optional(),
    avatar_url: z.url().max(2048).optional(),
    onboarding: z.record(z.string(), z.unknown()).optional(),
    onboarding_completed: z.boolean().optional(),
    /** Light / Dark preference, so it follows the freelancer across devices. */
    theme: z.enum(["light", "dark"]).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = ProfileUpdate.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .update(parsed.data)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("[api/profile] update failed:", error);
    return NextResponse.json({ error: "update_failed" }, { status: 500 });
  }

  return NextResponse.json({ profile });
}
