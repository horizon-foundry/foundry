// The error page's report: what makes "The error was logged." true.
//
// app/error.tsx runs in the visitor's browser, so its own console.error reaches
// nobody who can act on it. It POSTs three fields here instead, and the server
// writes one bounded line to its log. That is the one place that exists in
// every deploy, with or without an analytics key (the preview app builds with
// an empty browser key), so the sentence holds everywhere the page renders.
// scripts/test/error-report.test.mjs holds the invariant: no file claims a log
// that this handler does not write.
//
// Plain ESM with no imports, like lib/readiness-map.mjs, so the route and the
// tests load the same code. The handler takes a standard Request and returns a
// standard Response, and is handed its log function, so a test can see every
// line it would write.
//
// The endpoint is public and unauthenticated by design (the visitor who hit
// the error may have no session), so it is bounded rather than trusted: a
// capped body, three fixed string fields, control characters stripped, and a
// per-minute cap on lines. It reads no cookie and no credential header, and
// it answers with no body.

export const ERROR_REPORT_PATH = "/api/error-report";
export const MAX_BODY_BYTES = 4096;
export const FIELD_LIMITS = { message: 200, digest: 40, path: 200 };
export const MAX_LINES_PER_MINUTE = 30;
const WINDOW_MS = 60_000;

// C0 and C1 controls (newline, carriage return, escape), the line and
// paragraph separators, and the bidirectional overrides: none of them may
// reach a log viewer, and one report must not be forgeable into looking like
// two lines.
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g;

export function sanitize(value, limit) {
  if (typeof value !== "string") return "";
  return value.replace(UNSAFE, " ").replace(/\s+/g, " ").trim().slice(0, limit);
}

// The path is a pathname: a query or a fragment can carry a token or an
// email (/auth/confirm?token_hash=...), so both are cut before anything else.
export function cleanPath(value) {
  return typeof value === "string"
    ? sanitize(value.split(/[?#]/)[0], FIELD_LIMITS.path)
    : "";
}

// Reads the body up to the cap and no further. A declared length over the cap
// is refused before a byte is read; an undeclared or understated one (chunked
// transfer) is cut off by the running count. Returns null when over the cap.
async function readCapped(request, max) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

const reply = (status) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

// `log` receives exactly one string per accepted report. `now` is injectable
// so a test can move the clock across the window.
export function createErrorReportHandler({ log, now = Date.now }) {
  let windowStart = 0;
  let lines = 0;

  return async function handle(request) {
    // A body that is cut off mid-read (the socket closes before the declared
    // length arrives) rejects the read. Uncaught, that rejection reaches the
    // framework, which logs four lines per request and counts none of them
    // against the cap below: a flood by another door. So it is a 400 here.
    let text;
    try {
      text = await readCapped(request, MAX_BODY_BYTES);
    } catch {
      return reply(400);
    }
    if (text === null) return reply(413);

    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return reply(400);
    }
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return reply(400);
    }

    // Deliberately silent over the cap: logging per refused request would just
    // move the flood into the log (the same choice as /api/health).
    const t = now();
    if (t - windowStart >= WINDOW_MS) {
      windowStart = t;
      lines = 0;
    }
    if (lines >= MAX_LINES_PER_MINUTE) return reply(429);
    lines += 1;

    // Fixed fields only: nothing else in the body is read, so there is no
    // object dump and no property the caller can add. JSON.stringify of the
    // cleaned strings escapes quotes, so the three values stay separable.
    const report = {
      message: sanitize(body.message, FIELD_LIMITS.message),
      digest: sanitize(body.digest, FIELD_LIMITS.digest),
      path: cleanPath(body.path),
    };
    try {
      log(`[client-error] ${JSON.stringify(report)}`);
    } catch {
      // A broken log sink must not turn an error report into a second error.
    }
    return reply(204);
  };
}

// The page's half of the report. It lives here, beside the handler, so one
// test can run the two ends together: what this sends is what the handler
// logs. app/error.tsx calls it with the error and window.location.pathname.
// A failed send is swallowed: the error page must not raise a second error.
export function sendErrorReport(error, pathname, fetchImpl = globalThis.fetch) {
  return Promise.resolve()
    .then(() =>
      fetchImpl(ERROR_REPORT_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: String(error?.message ?? "").slice(0, FIELD_LIMITS.message),
          digest: typeof error?.digest === "string" ? error.digest.slice(0, FIELD_LIMITS.digest) : "",
          // The pathname only: a query or a fragment can carry a token.
          path: String(pathname ?? "").split(/[?#]/)[0].slice(0, FIELD_LIMITS.path),
        }),
        keepalive: true,
      }),
    )
    .catch(() => {});
}
