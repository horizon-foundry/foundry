#!/usr/bin/env node
// Cross-field report invariants that JSON Schema cannot express. Run by
// `make validate` (through scripts/validate-reports.mjs) after ajv structural
// validation. These are the hard rules the production-audit SKILL.md states;
// enforcing them here means a report that breaks one fails the build
// deterministically instead of relying on the prompt gate having been honored.
//
// This script knows the current report contract only (schemaVersion 5). A v4
// report fails under the rule schema-version: the two published reports that
// predate v5 are checked by the frozen v4 pair through the router, never here.
// The script never reads the clock: every date rule compares against
// meta.date, so a committed report never changes result on a later CI run.
//
// Usage: node scripts/validate-report-invariants.mjs [--publish] <report.json> [...]
//   --publish  the file is a published report or the sample. It is accepted now
//              and reserved for the rules that bind a published report only.
// Import: check(report, raw) returns [{ rule, message }], empty when clean.

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const SCHEMA_VERSION = 5;

const PREFIX_FOR_DIMENSION = {
  security: "SEC",
  concurrency: "CON",
  reliability: "REL",
  accessibility: "A11Y",
  ui: "UI",
  infra: "INF",
  operability: "OPS",
  "testing-confidence": "TEST",
  "data-migration-safety": "DATA",
  "release-safety": "SHIP",
  "performance-capacity": "PERF",
};

export function check(report, raw = JSON.stringify(report)) {
  const out = [];
  const fail = (rule, message) => out.push({ rule, message });

  // The contract gate. Anything not on the current contract is rejected before
  // any other rule reads it, because those rules assume the v5 shape.
  const version = report?.meta?.schemaVersion;
  if (version !== SCHEMA_VERSION) {
    fail(
      "schema-version",
      `meta.schemaVersion is ${JSON.stringify(version)}; this checker knows only ${SCHEMA_VERSION}. Rerun the audit under the current skill.`,
    );
    return out;
  }

  const findings = new Map(report.findings.map((f) => [f.id, f]));

  // The verification rule: a verdict is only as trustworthy as the findings
  // it rests on, so nothing in blockingFindingIds may be unverified. And only a
  // risk (a path to harm) may drive the verdict: an improvement never caps it.
  for (const id of report.verdict.blockingFindingIds) {
    const f = findings.get(id);
    if (!f) fail("blocking-exists", `blocking finding ${id} does not exist in findings[]`);
    else {
      if (f.verification.status === "not-verified")
        fail("blocking-verified", `blocking finding ${id} is not-verified; every verdict-driving finding must survive adversarial verification`);
      if (f.kind !== "risk")
        fail("blocking-risk", `blocking finding ${id} has kind "${f.kind}"; only a risk may drive the verdict, an improvement never caps it`);
    }
  }

  // A static run may not claim a runtime-verified verdict, and vice versa.
  const expectedScope = report.meta.scope.runtimePass ? "static-plus-runtime" : "static";
  if (report.verdict.assessedScope !== expectedScope)
    fail("assessed-scope", `verdict.assessedScope is "${report.verdict.assessedScope}" but scope.runtimePass=${report.meta.scope.runtimePass} implies "${expectedScope}"`);

  // A not-met ship gate caps the verdict below safe-to-ship.
  if (report.verdict.level === "safe-to-ship") {
    for (const g of report.shipGates)
      if (g.status === "not-met")
        fail("gate-cap", `verdict is safe-to-ship while ship gate "${g.gate}" is not-met; a not-met gate caps the verdict`);
  }

  for (const f of report.findings) {
    // high-confidence means exactly one named unverified assumption.
    if (f.confidence === "high-confidence" && !f.assumption)
      fail("assumption-named", `${f.id} is high-confidence but names no assumption`);
    // Finding IDs carry their dimension prefix.
    const prefix = PREFIX_FOR_DIMENSION[f.dimension];
    if (prefix && !f.id.startsWith(`${prefix}-`))
      fail("id-prefix", `${f.id} has dimension "${f.dimension}" but not its prefix "${prefix}-"`);
  }

  // Severity stats must match the actual findings.
  const counts = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
  for (const f of report.findings) counts[f.severity]++;
  for (const [sev, n] of Object.entries(counts))
    if (report.stats.bySeverity[sev] !== n)
      fail("stats-severity", `stats.bySeverity.${sev}=${report.stats.bySeverity[sev]} but findings[] contains ${n}`);

  // Suite-wide content rules: no em dashes, no personal machine paths.
  if (raw.includes("\u2014")) fail("content", "report text contains an em dash");
  if (/~\/code\/|\/Users\/[a-z]/.test(raw)) fail("content", "report text contains a personal machine path");

  return out;
}

function main(argv) {
  // --publish is accepted and ignored for now; see the usage note above.
  const files = argv.filter((a) => !a.startsWith("--"));
  let failed = false;
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    const failures = check(JSON.parse(raw), raw);
    for (const { rule, message } of failures) console.error(`FAIL ${file} [${rule}]: ${message}`);
    if (failures.length) failed = true;
    else console.log(`ok ${file}`);
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
