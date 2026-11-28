"use client";

import { useEffect } from "react";
import { identify } from "@/lib/analytics";

// Stitches the browser to the authenticated identity: the Supabase user id is
// THE distinct id (CLAUDE.md Instrumentation). Rendered by the /reports layout
// only when a visitor is signed in. No-ops when analytics is off (no key).
export function PostHogIdentify({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  useEffect(() => {
    identify(userId, { email });
  }, [userId, email]);

  return null;
}
