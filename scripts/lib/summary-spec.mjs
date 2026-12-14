// The closed shape of a private-audit summary, shared by the extractor
// (scripts/summarize-report.mjs) and the checker (scripts/check-summaries.mjs).
// A summary is numbers and enums only: every string in it is either a member of
// a closed set below, matches a strict pattern, or came from a CLI flag that is
// itself held to a pattern. Nothing here is ever copied from report prose.
//
// The sets mirror lib/report-types.ts and schema/audit-report.schema.json.
// Change them in the same commit as those.

export const DIMENSIONS = [
  "security",
  "concurrency",
  "reliability",
  "accessibility",
  "ui",
  "infra",
  "operability",
  "testing-confidence",
  "data-migration-safety",
  "release-safety",
  "performance-capacity",
];
export const SEVERITIES = ["critical", "high", "medium", "low", "informational"];
export const VERDICT_LEVELS = ["safe-to-ship", "ship-with-known-risks", "do-not-ship"];
export const KINDS = ["risk", "improvement"];
export const GATE_NAMES = ["mobile", "instrumentation"];
export const GATE_STATUSES = ["met", "at-risk", "not-met", "not-assessed", "not-applicable"];
export const SWEEP_OUTCOMES = ["clean", "findings", "skipped", "failed"];
export const VERIFICATION_KEYS = ["confirmed", "downgraded", "upgraded", "inconclusive", "refuted"];

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;
export const PROJECT_RE = /^[A-Za-z0-9][A-Za-z0-9 .&-]{0,39}$/;
export const SLUG_RE = /^[a-z0-9-]+$/;
export const MODEL_RE = /^[a-z0-9.-]+$/;
export const DURATION_RE = /^(\d+h )?(\d+m )?\d+s$/;

export const TOP_KEYS = [
  "kind",
  "project",
  "projectSlug",
  "date",
  "schemaVersion",
  "skillVersion",
  "loc",
  "verdictLevel",
  "bySeverity",
  "byDimension",
  "bySeverityDimension",
  "byKind",
  "verification",
  "strengths",
  "dimensionsAssessed",
  "runtimePass",
  "gates",
  "followUps",
  "sweeps",
  "run",
];
// Keys a summary may carry or omit. A summary written before the key existed
// is still valid; the extractor always writes it. Move a key into TOP_KEYS once
// every published summary has been regenerated.
export const OPTIONAL_TOP_KEYS = ["bySeverityKind"];
export const RUN_KEYS = ["model", "wallClock", "agents", "subagentTokens"];
export const GATE_KEYS = ["gate", "status"];
// Each is the LENGTH of a report array, never an element of it.
export const FOLLOW_UP_KEYS = [
  "quickWins",
  "remediationSteps",
  "deeperInvestigations",
  "openQuestions",
  "notAssessed",
];
export const SWEEP_KEYS = ["run", "clean"];

export const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
