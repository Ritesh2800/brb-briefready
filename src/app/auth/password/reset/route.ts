import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getOrigin } from "@/lib/http";
import { isDemoEmail } from "@/lib/demoAccess";
import { createClient } from "@/lib/supabase/server";

const Body = z.object({ email: z.email("Enter a valid email address.").trim().max(254) }).strict();

/**
 * POST /auth/password/reset  { email }
 *
 * Emails a password-reset link. The link lands on /auth/callback, which signs the user in and
 * sends them to /reset-password to choose a new password. Always answers the same way, so the
 * response does not reveal whether an account exists for the address.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json", message: "Invalid request." }, { status: 400 });
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_failed", message: parsed.error.issues[0]?.message ?? "Enter a valid email address." },
      { status: 400 },
    );
  }

  // The shared judge account's password is fixed: answer as usual, but send nothing.
  if (isDemoEmail(parsed.data.email)) return NextResponse.json({ status: "sent" });

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getOrigin(request)}/auth/callback?next=/reset-password`,
  });
  if (error) {
    if (error.status === 429 || error.message.toLowerCase().includes("rate limit")) {
      return NextResponse.json(
        { error: "rate_limited", message: "Too many requests. Please wait a minute and try again." },
        { status: 429 },
      );
    }
    console.error("[auth/password/reset] failed:", error);
  }
  return NextResponse.json({ status: "sent" });
}
