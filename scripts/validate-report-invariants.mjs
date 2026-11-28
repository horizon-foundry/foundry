#!/usr/bin/env node
// Cross-field report invariants that JSON Schema cannot express. The audit runs
// it as a numbered step after ajv structural validation, and the suite repo's
// gate runs it too (through scripts/validate-reports.mjs). These are the hard
// rules the production-audit SKILL.md states; enforcing them here means a
// report that breaks one fails deterministically instead of relying on the
// prompt gate having been honored.
//
// This script knows the current report contract only (schemaVersion 5). A v4
// report fails under the rule schema-version: the two published reports that
// predate v5 are checked by the frozen v4 pair through the router, never here.
// The script never reads the clock: every date rule compares against
// meta.date, so a committed report never changes result on a later CI run.
// The verdict is computed, not chosen: expectedLevel(report) is the level the
// evidence earns, and verdict.level must equal it (skills/production-audit/
// verdict-rules.md states the same rules in prose for the audit run).
//
// This file ships inside the skill (skills/production-audit/validate-report-
// invariants.mjs is a byte copy, made by `make sync-bundled`), so it imports
// only node: builtins and needs no install.
//
// Usage: node validate-report-invariants.mjs [--publish] <report.json> [...]
//   default    the contract rules, plus em dashes in the fields the run writes
//              (not in evidence, reproduction or location, which quote the code).
//   --publish  the file is a published report or the sample: adds the whole-file
//              em dash and personal-path checks, quoted fields included.
// Exit codes: 0 every file passed (prints "ok <file>"); 1 a rule failed (each
//             failure is printed with its rule ID); 2 usage error (no file
//             argument, an unknown flag, or a file that cannot be read).
// Import: check(report, { publish }) returns [{ rule, message }], empty when clean.
//         expectedLevel(report) returns the level the evidence earns.

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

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

const DIMENSIONS = Object.keys(PREFIX_FOR_DIMENSION);
const CORE_DIMENSIONS = ["security", "concurrency", "reliability", "infra"];
const QUICK_DIMENSIONS = ["security", "reliability"];
const GATES = ["mobile", "instrumentation"];
const SETTLED = new Set(["confirmed", "upgraded", "downgraded"]);
const WEIGHING_SEVERITIES = new Set(["critical", "high", "medium"]);
const RISK_ONLY = new Set(["critical", "high"]);
const IMPROVEMENT_ONLY = new Set(["low", "informational"]);
const ANCHORED = new Set(["code-traced", "runtime-reproduced", "high-confidence"]);

// Dates are YYYY-MM-DD strings (the schema pattern), so string order is date
// order. Every comparison below is against meta.date, never the clock.

const isSettled = (f) => SETTLED.has(f.verification?.status);
// A weighing finding is a risk of critical, high or medium severity. A finding
// filed as an improvement never weighs, whatever its severity: only the
// severity-kind binding catches that mis-filing.
const isWeighing = (f) => f.kind === "risk" && WEIGHING_SEVERITIES.has(f.severity);

// A valid acceptance is legal only on a settled High risk, and only while
// date <= meta.date <= revisit. A lapsed or invalid one counts as none.
function hasValidAcceptance(f, metaDate) {
  const a = f.acceptance;
  return Boolean(
    a &&
      f.kind === "risk" &&
      f.severity === "high" &&
      isSettled(f) &&
      a.acceptedBy?.trim() &&
      a.record?.trim() &&
      a.date <= metaDate &&
      a.revisit >= metaDate,
  );
}

// The gate as the verdict reads it, whatever the report claims. A gate missing
// from shipGates reads as not-assessed and counts as required. A met gate with
// no current record reads as at-risk, and an at-risk gate that cites nothing
// that ran reads as not-assessed, so relabeling a status buys nothing.
// Under a proposed policy every gate is required; a waiver whose revisit is
// before meta.date no longer waives.
function effectiveGate(report, name) {
  const metaDate = report.meta.date;
  const entry = (report.shipGates ?? []).find((g) => g.gate === name);
  if (!entry) return { entry: null, disposition: "required", status: "not-assessed" };

  let disposition = entry.disposition;
  if (report.meta.releasePolicy?.source === "proposed") disposition = "required";
  else if (disposition === "waived" && !(entry.waiver && entry.waiver.revisit >= metaDate)) disposition = "required";

  let status = entry.status;
  if (status === "met" && !(entry.record?.ref && entry.record.date <= metaDate)) status = "at-risk";
  if (status === "at-risk") {
    const ranSomething =
      (report.findings ?? []).some((f) => f.gate === name) || (report.strengths ?? []).some((s) => s.gate === name);
    if (!ranSomething) status = "not-assessed";
  }
  return { entry, disposition, status };
}

// An in-scope dimension that no finding and no strengths entry names reads as
// not-assessed: the run cannot claim it looked.
function unevidencedDimensions(report) {
  const named = new Set([
    ...(report.findings ?? []).map((f) => f.dimension),
    ...(report.strengths ?? []).map((s) => s.dimension),
  ]);
  return report.meta.scope.dimensions.filter((d) => !named.has(d));
}

// The level the evidence earns. Total over every ajv-valid v5 report.
// The burden of proof sits on yes: a no needs a settled finding or a failed
// required gate, and a yes needs every dimension and gate evidenced.
export function expectedLevel(report) {
  const metaDate = report.meta.date;
  const risks = (report.findings ?? []).filter(isWeighing);
  const settledCritical = risks.some((f) => f.severity === "critical" && isSettled(f));
  const unacceptedHigh = risks.some((f) => f.severity === "high" && isSettled(f) && !hasValidAcceptance(f, metaDate));
  const invocation = report.meta.scope.invocation;

  // A quick run runs no skeptic, so it settles nothing and always computes
  // cannot-certify. A dimension run can say no from settled evidence and never yes.
  if (invocation === "quick") return "cannot-certify";
  if (invocation !== "full") return settledCritical || unacceptedHigh ? "do-not-ship" : "cannot-certify";

  const gates = GATES.map((name) => effectiveGate(report, name));
  const required = gates.filter((g) => g.disposition === "required");

  // 1. do-not-ship: a settled Critical, an unaccepted settled High, or a failed required gate.
  if (settledCritical || unacceptedHigh || required.some((g) => g.status === "not-met")) return "do-not-ship";

  // 2. cannot-certify: something that decides the verdict is unsettled or unlooked-at.
  const unsettledCriticalOrHigh = risks.some((f) => f.severity !== "medium" && !isSettled(f));
  const excludedNotAssessed = (report.meta.scope.excludedDimensions ?? []).some((e) => e.status === "not-assessed");
  if (
    unsettledCriticalOrHigh ||
    required.some((g) => g.status === "not-assessed") ||
    excludedNotAssessed ||
    unevidencedDimensions(report).length > 0
  )
    return "cannot-certify";

  // 3. ship-with-known-risks: a Medium risk whatever its status, an accepted High, or an at-risk required gate.
  const acceptedHigh = risks.some((f) => f.severity === "high");
  if (risks.some((f) => f.severity === "medium") || acceptedHigh || required.some((g) => g.status === "at-risk"))
    return "ship-with-known-risks";

  // 4. nothing weighs and everything is evidenced.
  return "safe-to-ship";
}

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// The fields the checks below read. A report missing one is malformed, and
// that is reported under the rule shape, never as a stack trace.
function shapeProblems(report) {
  const problems = [];
  const need = (ok, what) => {
    if (!ok) problems.push(what);
  };
  const m = report.meta;
  need(isObject(m) && isObject(m.scope), "meta.scope");
  need(typeof m?.date === "string", "meta.date");
  need(Array.isArray(m?.scope?.dimensions), "meta.scope.dimensions");
  need(typeof m?.scope?.invocation === "string", "meta.scope.invocation");
  need(isObject(m?.releasePolicy), "meta.releasePolicy");
  need(Array.isArray(report.findings) && report.findings.every((f) => isObject(f) && isObject(f.verification) && typeof f.id === "string"), "findings[] (each with id and verification)");
  need(Array.isArray(report.shipGates) && report.shipGates.every(isObject), "shipGates[]");
  need(isObject(report.verdict) && Array.isArray(report.verdict.blockingFindingIds), "verdict.blockingFindingIds");
  need(isObject(report.stats) && isObject(report.stats.bySeverity) && isObject(report.stats.byDimension) && isObject(report.stats.verification), "stats.bySeverity, stats.byDimension and stats.verification");
  for (const key of ["strengths", "notAssessed"])
    need(report[key] === undefined || (Array.isArray(report[key]) && report[key].every(isObject)), `${key}[]`);
  need(m?.scope?.excludedDimensions === undefined || Array.isArray(m.scope.excludedDimensions), "meta.scope.excludedDimensions");
  return problems;
}

// Every string a run writes, minus the fields that quote the audited code.
// Evidence, reproduction and location carry the repo's own text, em dashes and
// paths included, and the audit never edits a quote.
const QUOTED_FIELDS = new Set(["evidence", "reproduction", "location"]);
function authoredText(value, key = "") {
  if (QUOTED_FIELDS.has(key)) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((v) => authoredText(v)).join("\n");
  if (isObject(value)) return Object.entries(value).map(([k, v]) => authoredText(v, k)).join("\n");
  return "";
}

export function check(report, { publish = false } = {}) {
  const out = [];
  const fail = (rule, message) => out.push({ rule, message });
  try {
    return checkReport(report, publish, out, fail);
  } catch (e) {
    out.push({ rule: "shape", message: `the report is malformed and a rule could not read it (${e.message})` });
    return out;
  }
}

function checkReport(report, publish, out, fail) {
  if (!isObject(report)) {
    fail("schema-version", "the report is not a JSON object");
    return out;
  }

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

  const problems = shapeProblems(report);
  if (problems.length) {
    fail("shape", `the report is missing or malforms ${problems.join("; ")}; run the schema check first`);
    return out;
  }

  const findings = new Map(report.findings.map((f) => [f.id, f]));
  const metaDate = report.meta.date;
  const scope = report.meta.scope;
  const strengths = report.strengths ?? [];
  const notAssessed = report.notAssessed ?? [];
  const excluded = scope.excludedDimensions ?? [];
  const invocation = scope.invocation;

  // Every id the verdict cites must exist. How well verified a finding is, is
  // the verification floor's business, not this check's: the blocking set
  // below must list an unverified Critical, so it cannot also forbid one.
  for (const id of report.verdict.blockingFindingIds)
    if (!findings.has(id)) fail("blocking-exists", `blocking finding ${id} does not exist in findings[]`);

  // The blocking set is exactly the union of every weighing risk (whatever its
  // status, so an unverified Critical is listed) and the findings tagged to
  // each required gate that is not-met. It is derived, never chosen.
  {
    const want = new Set(report.findings.filter(isWeighing).map((f) => f.id));
    for (const name of GATES) {
      const g = effectiveGate(report, name);
      if (g.disposition === "required" && g.status === "not-met")
        for (const f of report.findings) if (f.gate === name) want.add(f.id);
    }
    const have = new Set(report.verdict.blockingFindingIds);
    const missing = [...want].filter((id) => !have.has(id));
    const extra = [...have].filter((id) => !want.has(id) && findings.has(id));
    const repeated = report.verdict.blockingFindingIds.length !== have.size;
    if (missing.length || extra.length || repeated)
      fail(
        "blocking-set",
        `verdict.blockingFindingIds must be exactly every weighing risk plus the findings of each required not-met gate` +
          (missing.length ? `; missing ${missing.join(", ")}` : "") +
          (extra.length ? `; unexpected ${extra.join(", ")}` : "") +
          (repeated ? "; an id is listed twice" : ""),
      );
  }

  // A static run may not claim a runtime-verified verdict, and vice versa.
  const expectedScope = scope.runtimePass ? "static-plus-runtime" : "static";
  if (report.verdict.assessedScope !== expectedScope)
    fail("assessed-scope", `verdict.assessedScope is "${report.verdict.assessedScope}" but scope.runtimePass=${scope.runtimePass} implies "${expectedScope}"`);

  // The verdict is computed from the evidence. A full run's mismatch is
  // verdict-level and a scoped run's is scoped-level; only one ever fires.
  {
    const want = expectedLevel(report);
    if (report.verdict.level !== want)
      fail(
        invocation === "full" ? "verdict-level" : "scoped-level",
        `verdict.level is "${report.verdict.level}" but the evidence computes "${want}"` +
          (invocation === "full"
            ? ""
            : invocation === "quick"
              ? "; a quick run settles nothing and always computes cannot-certify"
              : "; a dimension run can say do-not-ship from settled evidence and never says yes"),
      );
  }

  // Every one of the eleven dimensions is accounted for exactly once.
  {
    const named = [...scope.dimensions, ...excluded.map((e) => e.dimension)];
    const counts = new Map();
    for (const d of named) counts.set(d, (counts.get(d) ?? 0) + 1);
    const missing = DIMENSIONS.filter((d) => !counts.has(d));
    const repeated = [...counts].filter(([, n]) => n > 1).map(([d]) => d);
    if (missing.length || repeated.length)
      fail(
        "dimensions-accounted",
        `scope.dimensions plus excludedDimensions must name all eleven dimensions exactly once` +
          (missing.length ? `; missing ${missing.join(", ")}` : "") +
          (repeated.length ? `; listed more than once: ${repeated.join(", ")}` : ""),
      );
  }

  // The invocation binds the scope: a scoped run leaves everything else
  // not-in-scope and assesses no gate; a full run never uses not-in-scope.
  {
    const inScope = [...scope.dimensions].sort().join(",");
    if (invocation === "dimension" && scope.dimensions.length !== 1)
      fail("invocation-scope", `a dimension run has exactly one dimension in scope, not ${scope.dimensions.length}`);
    if (invocation === "quick" && inScope !== [...QUICK_DIMENSIONS].sort().join(","))
      fail("invocation-scope", `a quick run has exactly ${QUICK_DIMENSIONS.join(" and ")} in scope, not ${scope.dimensions.join(", ")}`);
    if (invocation === "full" && excluded.some((e) => e.status === "not-in-scope"))
      fail("invocation-scope", "a full run never uses not-in-scope");
    if (invocation !== "full") {
      for (const e of excluded)
        if (e.status !== "not-in-scope")
          fail("invocation-scope", `a ${invocation} run leaves ${e.dimension} not-in-scope, not ${e.status}`);
      for (const g of report.shipGates) {
        if (g.status !== "not-assessed")
          fail("invocation-scope", `a ${invocation} run assesses no gate, but ${g.gate} is ${g.status}`);
        if (!notAssessed.some((n) => n.gate === g.gate))
          fail("invocation-scope", `a ${invocation} run cites a notAssessed entry tagged gate=${g.gate} for the gate it did not assess`);
      }
    }
  }

  // The four core dimensions apply to essentially any system: a full run
  // never excludes one as not-applicable.
  if (invocation === "full")
    for (const e of excluded)
      if (CORE_DIMENSIONS.includes(e.dimension) && e.status === "not-applicable")
        fail("core-applies", `${e.dimension} is excluded as not-applicable on a full run; the core dimensions apply to essentially any system`);

  // An in-scope dimension is evidenced by at least one finding or strengths entry.
  for (const d of unevidencedDimensions(report))
    fail("dimension-evidence", `${d} is in scope but no finding or strengths entry names it`);

  // Every gate is reported, once.
  for (const name of GATES) {
    const n = report.shipGates.filter((g) => g.gate === name).length;
    if (n !== 1) fail("gate-coverage", `shipGates carries ${n} entries for the ${name} gate; it must carry exactly one`);
  }

  // A proposed policy only tightens: no gate is optional or waived.
  if (report.meta.releasePolicy.source === "proposed")
    for (const g of report.shipGates)
      if (g.disposition !== "required")
        fail("gate-policy", `the policy is proposed, so ${g.gate} must be required, not ${g.disposition}`);

  // A gate status carries the evidence its definition names.
  for (const g of report.shipGates) {
    const ofGate = (list) => list.filter((x) => x.gate === g.gate);
    const ranSomething = ofGate(report.findings).length + ofGate(strengths).length > 0;
    if (g.status === "met" && !(g.record?.ref && g.record.date <= metaDate))
      fail("gate-evidence", `${g.gate} is met but cites no record dated on or before meta.date`);
    if (g.status === "at-risk" && !(ofGate(notAssessed).length > 0 && ranSomething))
      fail("gate-evidence", `${g.gate} is at-risk but does not cite both a notAssessed entry for what did not run and a finding or strengths entry for what did (tag them gate=${g.gate})`);
    if (g.status === "not-met" && ofGate(report.findings).length === 0)
      fail("gate-evidence", `${g.gate} is not-met but no finding is tagged gate=${g.gate}`);
    if (g.status === "not-assessed" && ofGate(notAssessed).length === 0)
      fail("gate-evidence", `${g.gate} is not-assessed but no notAssessed entry is tagged gate=${g.gate}`);
  }

  // An acceptance is legal only on a settled High risk, and never post-dated.
  // A lapsed one (revisit before meta.date) is tolerated here and counts as no
  // acceptance when the level is computed.
  for (const f of report.findings) {
    if (!f.acceptance) continue;
    if (f.kind !== "risk" || f.severity !== "high")
      fail("acceptance-valid", `${f.id} carries an acceptance but is a ${f.severity} ${f.kind}; only a High risk can be accepted, and a Critical never can`);
    else if (!isSettled(f))
      fail("acceptance-valid", `${f.id} carries an acceptance but is ${f.verification.status}; only a settled High risk can be accepted`);
    if (f.acceptance.date > metaDate)
      fail("acceptance-valid", `${f.id} is accepted on ${f.acceptance.date}, after meta.date ${metaDate}`);
  }

  const runtimePass = scope.runtimePass === true;
  for (const f of report.findings) {
    // high-confidence means exactly one named unverified assumption.
    if (f.confidence === "high-confidence" && !f.assumption)
      fail("assumption-named", `${f.id} is high-confidence but names no assumption`);
    // Finding IDs carry their dimension prefix.
    const prefix = PREFIX_FOR_DIMENSION[f.dimension];
    if (prefix && !f.id.startsWith(`${prefix}-`))
      fail("id-prefix", `${f.id} has dimension "${f.dimension}" but not its prefix "${prefix}-"`);

    // Severity binds kind. Critical and High are always risks, Low and
    // Informational always improvements; Medium is the one band where kind is
    // a judgment (is a harm path reachable in the release this verdict authorizes?).
    if (RISK_ONLY.has(f.severity) && f.kind !== "risk")
      fail("severity-kind", `${f.id} is ${f.severity} but filed as ${f.kind}; a ${f.severity} finding is always a risk`);
    if (IMPROVEMENT_ONLY.has(f.severity) && f.kind !== "improvement")
      fail("severity-kind", `${f.id} is ${f.severity} but filed as ${f.kind}; a ${f.severity} finding is always an improvement`);

    const status = f.verification.status;
    const mediumImprovement = f.severity === "medium" && f.kind === "improvement";

    // The verification floor: no skeptic, no weight. Every risk, every
    // Critical or High, and every Medium improvement (whose kind call is the
    // thing a skeptic must settle) is verified. A quick run settles nothing,
    // so the floor does not bind it.
    if (invocation !== "quick" && status === "not-verified" && (f.kind === "risk" || RISK_ONLY.has(f.severity) || mediumImprovement))
      fail("verification-floor", `${f.id} is a ${f.severity} ${f.kind} that is not-verified; every risk, every Critical or High and every Medium improvement must go to a skeptic`);

    // A Medium improvement says why it is not a risk, and the skeptic settled it.
    // If the skeptic could not decide, the run records the finding as a risk.
    if (mediumImprovement) {
      if (!f.kindBasis?.trim()) fail("kind-basis", `${f.id} is a Medium improvement and carries no kindBasis`);
      if (invocation !== "quick" && !SETTLED.has(status))
        fail("kind-settled", `${f.id} is a Medium improvement that is ${status}; an unsettled Medium kind call is recorded as a risk`);
    }

    // The skeptic's reasoning is on the record whenever it moved or failed to settle the finding.
    if (["downgraded", "upgraded", "inconclusive"].includes(status) && !f.verification.refutationNotes?.trim())
      fail("verification-notes", `${f.id} is ${status} but carries no verification.refutationNotes`);

    // A static run cannot claim to have watched the behavior.
    if (!runtimePass && f.confidence === "runtime-reproduced")
      fail("evidence-scope", `${f.id} is runtime-reproduced but scope.runtimePass is false`);
    if (!runtimePass && f.reproduction !== undefined)
      fail("evidence-scope", `${f.id} carries a reproduction but scope.runtimePass is false`);

    // A traced or reproduced claim is anchored: a line, and evidence that names the file.
    if (ANCHORED.has(f.confidence)) {
      if (!Number.isInteger(f.location?.line))
        fail("evidence-anchored", `${f.id} is ${f.confidence} but location carries no line`);
      if (!f.evidence.includes(f.location.file))
        fail("evidence-anchored", `${f.id} is ${f.confidence} but its evidence never names ${f.location.file}`);
    }
  }

  // The stats reconcile with findings[]. Refuted findings are not in findings[],
  // so refuted is the one count this check cannot reconcile.
  {
    const sev = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
    const dim = Object.fromEntries(DIMENSIONS.map((d) => [d, 0]));
    const ver = { confirmed: 0, downgraded: 0, upgraded: 0, inconclusive: 0 };
    for (const f of report.findings) {
      sev[f.severity]++;
      dim[f.dimension]++;
      if (f.verification.status in ver) ver[f.verification.status]++;
    }
    for (const [key, want, have] of [
      ...Object.entries(sev).map(([k, n]) => [`bySeverity.${k}`, n, report.stats.bySeverity[k]]),
      ...Object.entries(dim).map(([k, n]) => [`byDimension.${k}`, n, report.stats.byDimension[k] ?? 0]),
      ...Object.entries(ver).map(([k, n]) => [`verification.${k}`, n, report.stats.verification[k]]),
    ])
      if (have !== want) fail("stats", `stats.${key}=${have} but findings[] contains ${want}`);
  }

  // Suite-wide content rules. By default an em dash fails only in the fields
  // the run writes. A published report or the sample is checked whole, quoted
  // fields included, and for personal machine paths. Both read the parsed
  // report, so a JSON-escaped character cannot slip past a raw-text scan.
  if (publish) {
    const whole = JSON.stringify(report);
    if (whole.includes("\u2014")) fail("content", "report text contains an em dash");
    if (/~\/code\/|\/Users\/[a-z]/.test(whole)) fail("content", "report text contains a personal machine path");
  } else if (authoredText(report).includes("\u2014")) {
    fail("content", "report text contains an em dash outside evidence, reproduction and location");
  }

  return out;
}

function main(argv) {
  const flags = argv.filter((a) => a.startsWith("--"));
  const files = argv.filter((a) => !a.startsWith("--"));
  const unknown = flags.filter((f) => f !== "--publish");
  if (unknown.length || files.length === 0) {
    console.error(
      (unknown.length ? `unknown option ${unknown.join(", ")}\n` : "") +
        "usage: node validate-report-invariants.mjs [--publish] <report.json> [...]",
    );
    process.exit(2);
  }
  const publish = flags.includes("--publish");
  let failed = false;
  for (const file of files) {
    let raw;
    try {
      raw = readFileSync(file, "utf8");
    } catch (e) {
      console.error(`cannot read ${file}: ${e.code ?? e.message}`);
      process.exit(2);
    }
    let failures;
    try {
      failures = check(JSON.parse(raw), { publish });
    } catch (e) {
      failures = [{ rule: "shape", message: `not valid JSON (${e.message})` }];
    }
    for (const { rule, message } of failures) console.error(`FAIL ${file} [${rule}]: ${message}`);
    if (failures.length) failed = true;
    else console.log(`ok ${file}`);
  }
  process.exit(failed ? 1 : 0);
}

// The main guard resolves symlinks on the argument, so running the script
// through a link (an installed skill is one) still runs the CLI, and importing
// it never does.
function isMain() {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}
if (isMain()) main(process.argv.slice(2));
