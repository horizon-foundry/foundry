"use server";

import { headers } from "next/headers";
import { getSupabaseServer, publicOrigin } from "@/lib/supabase";
import { captureServer } from "@/lib/posthog-server";

/*
  Magic-link sign-in for /reports. The action asks Supabase to email a one-time
  sign-in link; clicking it lands on /auth/confirm which establishes the session
  cookie. Identity is proven by receiving the email, so there is no allowlist
  here: anyone can sign in, and the reports routes then show only the reports
  they own (meta.owner match; ADMIN_EMAILS sees all).

  The action returns its outcome to the form (useActionState) instead of
  redirecting: an error keeps the typed email in the form, and the email never
  enters a URL. Only the link landing (/auth/confirm) still redirects to
  /unlock?error=..., and that carries no identity.
*/

export type UnlockState =
  | { status: "idle" }
  | { status: "error"; error: string; email: string }
  | { status: "sent"; email: string };

export async function requestMagicLink(
  _prev: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const typed = String(formData.get("email") ?? "");
  const email = typed.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { status: "error", error: "invalid", email: typed };
  }

  const supabase = await getSupabaseServer();
  if (!supabase) {
    // Supabase env missing, fail closed rather than pretend a link was sent.
    return { status: "error", error: "unavailable", email: typed };
  }

  // The emailed link must return to the same public host (Fly proxies, hence
  // the x-forwarded-* headers inside publicOrigin).
  const origin = publicOrigin({ headers: await headers() });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });

  if (error) {
    return { status: "error", error: "failed", email: typed };
  }
  // Funnel B intent stage, keyed on the email; sign_in_completed aliases this
  // id to the Supabase user id so the stages join. Not awaited (see
  // lib/posthog-server.ts reliability posture).
  captureServer(email, "magic_link_requested");
  return { status: "sent", email };
}
