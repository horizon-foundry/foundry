import { scheduleAnalytics } from "@/lib/analytics";

// Client-side bootstrap (Next runs this file once in the browser before the
// app hydrates). It only schedules the analytics load; posthog-js itself stays
// out of the first-load bundle (lib/analytics.ts owns the env gate, the init
// options and the lazy import).
scheduleAnalytics();
