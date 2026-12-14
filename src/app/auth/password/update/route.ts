import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { DEMO_LOCKED_MESSAGE, isDemoEmail } from "@/lib/demoAccess";
import { createClient } from "@/lib/supabase/server";

const Body = z
  .object({ password: z.string().min(8, "Use at least 8 characters for your password.").max(72) })
  .strict();

/**
 * POST /auth/password/update  { password }
 *
 * Sets a new password for the signed-in user: after a reset link, from Profile, or to add
 * email + password sign-in to a Google / GitHub account.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "unauthorized", message: "Your session expired. Request a new reset link." },
      { status: 401 },
    );
  }
  if (isDemoEmail(user.email)) {
    return NextResponse.json({ error: "demo_locked", message: DEMO_LOCKED_MESSAGE }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "Invalid request." }, { status: 400 });
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_failed", message: parsed.error.issues[0]?.message ?? "Check your password." },
      { status: 400 },
    );
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const m = error.message.toLowerCase();
    const message = m.includes("different from the old")
      ? "Choose a password different from your current one."
      : m.includes("reauthentication")
        ? "For security, sign out and use a reset link to change your password."
        : error.message;
    return NextResponse.json({ error: "update_failed", message }, { status: error.status ?? 400 });
  }
  return NextResponse.json({ status: "updated" });
}
