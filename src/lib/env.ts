// Public Supabase settings (safe to expose to the browser; access is enforced by RLS).
// Read with literal `process.env.NEXT_PUBLIC_*` so Next.js inlines them into client bundles.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const hasSupabaseEnv = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * Returns the Supabase settings, or throws if they are missing.
 *
 * Checked when a client is created rather than at import time: `next build` loads every
 * route module to collect its config, so a top-level throw failed the whole build on any
 * environment without these variables (e.g. Vercel Preview).
 */
export function getSupabaseEnv(): { url: string; key: string } {
  if (!hasSupabaseEnv) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local and fill them in.",
    );
  }
  return { url: SUPABASE_URL, key: SUPABASE_PUBLISHABLE_KEY };
}
