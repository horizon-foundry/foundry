import { createErrorReportHandler } from "@/lib/error-report.mjs";

/*
  POST /api/error-report

  Where app/error.tsx sends the error it shows the visitor, which is what makes
  the page's sentence about a log true: one bounded line, `[client-error] {message, digest,
  path}`, in the server log. The bounds, the fixed fields and the log-injection
  rules live in lib/error-report.mjs, which scripts/test/error-report.test.mjs
  exercises. The server log (Fly stdout) is the one sink every deploy has; there
  is deliberately no analytics event here, because the CLAUDE.md event plan
  keeps the synthetic no-identity actor for the version check alone.
*/

export const POST = createErrorReportHandler({ log: console.error });
