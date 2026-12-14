import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getOrigin } from "@/lib/http";
import { DEMO_EXPIRED_MESSAGE, isDemoActive, isDemoEmail } from "@/lib/demoAccess";
import { createClient } from "@/lib/supabase/server";

const Body = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("signup"),
    name: z.string().trim().max(120).optional(),
    email: z.email("Enter a valid email address.").trim().max(254),
    password: z.string().min(8, "Use at least 8 characters for your password.").max(72),
  }),
  z.object({
    mode: z.literal("login"),
    email: z.email("Enter a valid email address.").trim().max(254),
    password: z.string().min(1, "Enter your password.").max(72),
  }),
]);

function fail(status: number, message: string) {
  return NextResponse.json({ error: "auth_failed", message }, { status });
}

/** Turn Supabase auth errors into messages a person can act on. */
function friendly(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match.";
  if (m.includes("email not confirmed")) return "Confirm your email first: check your inbox for the link.";
  if (m.includes("already registered")) return "An account with this email already exists. Log in instead.";
  if (m.includes("rate limit")) return "Too many attempts. Please wait a minute and try again.";
  if (m.includes("signups not allowed") || m.includes("email logins are disabled"))
    return "Email sign-up is turned off right now. Use Google or GitHub.";
  return message;
}

/**
 * POST /auth/password  { mode: 'signup' | 'login', email, password, name? }
 *
 * Email + password auth. On success the Supabase session cookie is set on this response.
 * Returns { status: 'signed-in' } or, when the project requires email confirmation,
 * { status: 'confirm-email' } (the emailed link lands on /auth/callback).
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, "Invalid request.");
  }
  const parsed = Body.safeParse(body);
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "Check your details.");

  const input = parsed.data;
  if (isDemoEmail(input.email)) {
    // The judge account exists already: never sign it up again, and only let it in during its week.
    if (input.mode === "signup") return fail(409, "This is the judge demo account. Use Log in instead.");
    if (!isDemoActive()) return fail(403, DEMO_EXPIRED_MESSAGE);
  }

  const supabase = await createClient();

  if (input.mode === "login") {
    const { error } = await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    if (error) return fail(error.status === 400 ? 401 : (error.status ?? 400), friendly(error.message));
    return NextResponse.json({ status: "signed-in" });
  }

  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${getOrigin(request)}/auth/callback?next=/`,
      ...(input.name ? { data: { full_name: input.name } } : {}),
    },
  });
  if (error) return fail(error.status ?? 400, friendly(error.message));

  // With confirmations on, an existing address comes back as a user with no identities.
  if (data.user && data.user.identities?.length === 0) {
    return fail(409, "An account with this email already exists. Log in instead.");
  }
  return NextResponse.json({ status: data.session ? "signed-in" : "confirm-email" });
}
