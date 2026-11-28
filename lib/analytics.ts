import type { PostHog } from "posthog-js";

// The one door to posthog-js in the browser. The library is about 70KB gzip,
// so no module imports it statically: it loads here, once, after first paint
// (scheduleAnalytics) or on the first event (capture, identify, reset),
// whichever comes first. Env-gated: without NEXT_PUBLIC_POSTHOG_KEY nothing
// loads and every call is a no-op, so local dev and tests send nothing and
// analytics being down never breaks a flow. NEXT_PUBLIC_POSTHOG_KEY is inlined
// at build time (fly.toml build args); a phc key is public by design.
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let instance: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;

function load(): Promise<PostHog | null> {
  if (!key || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      posthog.init(key, {
        api_host: "https://us.i.posthog.com",
        defaults: "2025-05-24",
        // No injected external scripts (remote config, recorder, surveys): we
        // use none of those features, the injection caused a React hydration
        // mismatch by inserting a script where the JSON-LD sits, and dropping
        // it keeps the CSP surface to event capture only. Revisit if
        // replay/surveys are wanted.
        disable_external_dependency_loading: true,
      });
      instance = posthog;
      return posthog;
    })
    // A blocked or failed chunk is a no-op, never an unhandled rejection.
    .catch(() => null);
  return loading;
}

// Called once from instrumentation-client.ts. Starts the load after the page
// has loaded and the browser is idle, so the library never competes with first
// paint. init() fires the first $pageview itself (defaults 2025-05-24).
export function scheduleAnalytics(): void {
  if (!key || typeof window === "undefined") return;
  const start = () => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => void load(), { timeout: 3000 });
    } else {
      window.setTimeout(() => void load(), 1);
    }
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

export function capture(
  event: string,
  properties?: Record<string, unknown>,
): void {
  if (instance) instance.capture(event, properties);
  else void load().then((ph) => ph?.capture(event, properties));
}

export function identify(userId: string, properties?: Record<string, unknown>) {
  if (instance) instance.identify(userId, properties);
  else void load().then((ph) => ph?.identify(userId, properties));
}

// Returns null when the reset ran synchronously (or analytics is off), or a
// promise that settles once the library has loaded and reset. A caller that is
// about to navigate away waits on the promise so the identity is dropped first.
export function reset(): Promise<void> | null {
  if (instance) {
    instance.reset();
    return null;
  }
  if (!key) return null;
  return load().then((ph) => ph?.reset());
}
