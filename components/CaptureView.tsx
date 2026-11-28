"use client";

import { useEffect } from "react";
import { capture } from "@/lib/analytics";

// Fires one analytics event when the page actually renders in the browser.
// Client-side on purpose: a server-component capture would also fire on link
// prefetch and inflate the funnel. No-ops when analytics is off (no key).
export function CaptureView({
  event,
  properties,
}: {
  event: string;
  properties?: Record<string, unknown>;
}) {
  useEffect(() => {
    capture(event, properties);
    // Intentionally fire-once per mount; properties are stable per page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
