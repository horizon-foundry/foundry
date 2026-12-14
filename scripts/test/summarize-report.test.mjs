// The private-audit summary must be numbers and enums only: no free text from a
// private report can reach a published summary, by any path. Each test names
// what must never happen, and feeds it the worst input it can.
//
// Run by `make validate` (node --test). Scratch files live under os.tmpdir().
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DIMENSIONS, SEVERITIES } from "../lib/summary-spec.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SUMMARIZE = path.join(ROOT, "scripts", "summarize-report.mjs");
const CHECK = path.join(ROOT, "scripts", "check-summaries.mjs");
const SAMPLE = path.join(ROOT, "schema", "examples", "sample-report.json");

const FLAGS = [
  "--project", "Example",
  "--project-slug", "example",
  "--model", "claude-opus-5-5",
  "--wall-clock", "1h 40m 52s",
  "--agents", "67",
  "--subagent-tokens", "9800000",
];

function scratch() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "summary-test-"));
}

// The sample is a real report minus two optional fields the summary requires.
function sampleReport() {
  const r = JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
  r.meta.skillVersion = "0.2.1";
  r.meta.loc = 1234;
  return r;
}

// Paths whose string values the extractor reads, and validates, as enums or
// patterns. Every other string in a report is prose and gets replaced.
const READ_PATHS = [
  /^meta\.date$/,
  /^meta\.skillVersion$/,
  /^meta\.scope\.dimensions\.\d+$/,
  /^findings\.\d+\.kind$/,
  /^findings\.\d+\.dimension$/,
  /^findings\.\d+\.severity$/,
  /^mechanicalSweeps\.\d+\.outcome$/,
  /^verdict\.level$/,
  /^shipGates\.\d+\.gate$/,
  /^shipGates\.\d+\.status$/,
];

function canaryAll(value, pathParts, counter) {
  const p = pathParts.join(".");
  if (typeof value === "string") {
    return READ_PATHS.some((re) => re.test(p)) ? value : `CANARY-${counter.n++}`;
  }
  if (Array.isArray(value)) return value.map((v, i) => canaryAll(v, [...pathParts, i], counter));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, canaryAll(v, [...pathParts, k], counter)]),
    );
  }
  return value;
}

// Gives the sample every free-text field a report can carry, including the ones
// it leaves out, so the canary walk has something to mark in each of them.
function withEveryTextField(r) {
  r.verdict.posture = "posture prose";
  r.strengths = ["a strength", "another strength"];
  r.quickWins = [{ title: "t", findingId: "CON-01", blastRadius: "b" }];
  r.remediationPlan = [
    { title: "t", findingIds: ["SEC-01"], detail: "d" },
    { title: "t2", findingIds: ["CON-01"], detail: "d2" },
  ];
  r.deeperInvestigation = [{ title: "t", detail: "d", findingIds: ["CON-01"] }];
  r.questions = [{ question: "q", why: "w", context: "c" }, "a bare question"];
  r.notAssessed = [{ check: "c", reason: "r", howToVerify: "h" }];
  r.mechanicalSweeps = [
    { name: "lint", tool: "eslint", outcome: "clean", summary: "s" },
    { name: "other", tool: "a tool", outcome: "findings", summary: "s2" },
  ];
  return r;
}

function runSummarize(report, dir, extra = FLAGS) {
  const input = path.join(dir, "report.json");
  const out = path.join(dir, "out", "summary.json");
  fs.writeFileSync(input, JSON.stringify(report));
  const res = spawnSync("node", [SUMMARIZE, input, ...extra, "--out", out], { encoding: "utf8" });
  return { res, out };
}

function validSummary() {
  const dir = scratch();
  const { res, out } = runSummarize(sampleReport(), dir);
  assert.equal(res.status, 0, res.stderr);
  return JSON.parse(fs.readFileSync(out, "utf8"));
}

function runCheck(dir) {
  return spawnSync("node", [CHECK, dir], { encoding: "utf8" });
}

function writeSummary(dir, obj) {
  fs.writeFileSync(path.join(dir, "example-2026-07-10.json"), JSON.stringify(obj, null, 2) + "\n");
}

test("no free text from a report ever reaches the summary, by any field", () => {
  const dir = scratch();
  const report = canaryAll(withEveryTextField(sampleReport()), [], { n: 0 });
  // Sanity: the walk marked prose at every depth, including each field the
  // sample did not carry before.
  const flat = JSON.stringify(report);
  assert.ok(flat.includes("CANARY-"), "canary walk replaced nothing");
  const marked = [
    report.meta.project,
    report.verdict.justification,
    report.verdict.posture,
    report.strengths[0],
    report.strengths[1],
    report.quickWins[0].title,
    report.quickWins[0].blastRadius,
    report.remediationPlan[0].title,
    report.remediationPlan[0].detail,
    report.deeperInvestigation[0].title,
    report.deeperInvestigation[0].detail,
    report.questions[0].question,
    report.questions[0].why,
    report.questions[0].context,
    report.questions[1],
    report.notAssessed[0].check,
    report.notAssessed[0].reason,
    report.notAssessed[0].howToVerify,
    report.mechanicalSweeps[0].name,
    report.mechanicalSweeps[0].tool,
    report.mechanicalSweeps[0].summary,
    report.mechanicalSweeps[1].summary,
    report.findings[0].issue,
    report.findings[0].impact,
    report.findings[0].evidence,
    report.findings[0].recommendedFix,
    report.findings[0].location.file,
  ];
  for (const m of marked) assert.ok(typeof m === "string" && m.startsWith("CANARY-"), `not marked: ${m}`);
  // The fields the extractor does read must be intact, or the run proves nothing.
  assert.equal(report.mechanicalSweeps[0].outcome, "clean");
  assert.ok(SEVERITIES.includes(report.findings[0].severity));

  const { res, out } = runSummarize(report, dir);
  assert.equal(res.status, 0, res.stderr);
  const raw = fs.readFileSync(out, "utf8");
  assert.ok(!raw.includes("CANARY"), "a report string reached the summary");
  const s = JSON.parse(raw);
  // The name comes from the flag, never from meta.project.
  assert.equal(s.project, "Example");
  assert.equal(s.projectSlug, "example");
  // The new fields are counts of the report's arrays and nothing else.
  assert.deepEqual(s.followUps, {
    quickWins: 1,
    remediationSteps: 2,
    deeperInvestigations: 1,
    openQuestions: 2,
    notAssessed: 1,
  });
  assert.deepEqual(s.sweeps, { run: 2, clean: 1 });
  assert.equal(s.strengths, 2);
  assert.equal(runCheck(path.dirname(out)).status, 0);
});

test("a count that is not read from a list never reads the list: a list with no elements and a list of text give the same count", () => {
  const withText = withEveryTextField(sampleReport());
  const empty = withEveryTextField(sampleReport());
  for (const k of ["quickWins", "remediationPlan", "deeperInvestigation", "questions", "notAssessed"]) {
    empty[k] = empty[k].map(() => ({}));
  }
  const a = runSummarize(withText, scratch());
  const b = runSummarize(empty, scratch());
  assert.equal(a.res.status, 0, a.res.stderr);
  assert.equal(b.res.status, 0, b.res.stderr);
  assert.equal(fs.readFileSync(a.out, "utf8"), fs.readFileSync(b.out, "utf8"));
});

test("a missing follow-up or sweep list counts as zero, and a non-array throws", () => {
  const report = sampleReport();
  for (const k of ["quickWins", "remediationPlan", "deeperInvestigation", "questions", "notAssessed", "mechanicalSweeps"]) {
    delete report[k];
  }
  const { res, out } = runSummarize(report, scratch());
  assert.equal(res.status, 0, res.stderr);
  const s = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepEqual(s.followUps, { quickWins: 0, remediationSteps: 0, deeperInvestigations: 0, openQuestions: 0, notAssessed: 0 });
  assert.deepEqual(s.sweeps, { run: 0, clean: 0 });

  for (const k of ["quickWins", "remediationPlan", "deeperInvestigation", "questions", "notAssessed", "mechanicalSweeps"]) {
    const bad = sampleReport();
    bad[k] = "CANARY-not-an-array";
    const r = runSummarize(bad, scratch());
    assert.notEqual(r.res.status, 0, `${k}: a non-array was accepted`);
    assert.ok(!fs.existsSync(r.out), `${k}: a file was written`);
  }
});

test("the matrix is counted from the findings and agrees with the stats", () => {
  const { res, out } = runSummarize(sampleReport(), scratch());
  assert.equal(res.status, 0, res.stderr);
  const s = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepEqual(Object.keys(s.bySeverityDimension), DIMENSIONS);
  assert.equal(s.bySeverityDimension.security.high, 1);
  assert.equal(s.bySeverityDimension.concurrency.medium, 1);
  assert.equal(s.bySeverityDimension.accessibility.low, 1);
  for (const d of DIMENSIONS) {
    assert.deepEqual(Object.keys(s.bySeverityDimension[d]), SEVERITIES);
    assert.equal(Object.values(s.bySeverityDimension[d]).reduce((a, b) => a + b, 0), s.byDimension[d]);
  }
  for (const sev of SEVERITIES) {
    assert.equal(DIMENSIONS.reduce((a, d) => a + s.bySeverityDimension[d][sev], 0), s.bySeverity[sev]);
  }
});

test("an enum field that carries free text makes the extractor throw", () => {
  const cases = {
    "verdict.level": (r) => { r.verdict.level = "CANARY-verdict"; },
    "gate status": (r) => { r.shipGates[0].status = "CANARY-status"; },
    "gate name": (r) => { r.shipGates[0].gate = "CANARY-gate"; },
    "finding kind": (r) => { r.findings[0].kind = "CANARY-kind"; },
    "scope dimension": (r) => { r.meta.scope.dimensions[0] = "CANARY-dimension"; },
    "meta.date": (r) => { r.meta.date = "CANARY-date"; },
    "meta.skillVersion": (r) => { r.meta.skillVersion = "CANARY-version"; },
    "byDimension key": (r) => { r.stats.byDimension["CANARY-key"] = 1; },
    "a count": (r) => { r.stats.bySeverity.high = "CANARY-count"; },
    "finding dimension": (r) => { r.findings[0].dimension = "CANARY-dimension"; },
    "finding severity": (r) => { r.findings[0].severity = "CANARY-severity"; },
    "a missing finding dimension": (r) => { delete r.findings[0].dimension; },
    "a missing finding severity": (r) => { delete r.findings[0].severity; },
    "sweep outcome": (r) => { r.mechanicalSweeps[0].outcome = "CANARY-outcome"; },
    "a missing sweep outcome": (r) => { delete r.mechanicalSweeps[0].outcome; },
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const dir = scratch();
    const report = sampleReport();
    mutate(report);
    const { res, out } = runSummarize(report, dir);
    assert.notEqual(res.status, 0, `${name}: extractor did not throw`);
    assert.ok(!fs.existsSync(out), `${name}: a file was written`);
    assert.ok(!res.stdout.includes("CANARY") && !res.stderr.includes("CANARY"), `${name}: the error echoed the value`);
  }
});

test("findings that disagree with the stats make the extractor throw, so the matrix never contradicts the scorecard", () => {
  const cases = {
    // The finding moves to another dimension, stats still say the old one.
    "dimension disagrees with stats.byDimension": (r) => { r.findings[0].dimension = "infra"; },
    // The finding moves to another severity, stats still say the old one.
    "severity disagrees with stats.bySeverity": (r) => { r.findings[0].severity = "low"; },
  };
  for (const [name, mutate] of Object.entries(cases)) {
    const report = sampleReport();
    mutate(report);
    const { res, out } = runSummarize(report, scratch());
    assert.notEqual(res.status, 0, `${name}: extractor did not throw`);
    assert.ok(!fs.existsSync(out), `${name}: a file was written`);
  }
});

test("a finding with no kind counts as a risk, and the kinds add up to the findings", () => {
  const report = sampleReport();
  assert.ok(report.findings.length > 0, "the sample has no findings");
  delete report.findings[0].kind;
  const dir = scratch();
  const { res, out } = runSummarize(report, dir);
  assert.equal(res.status, 0, res.stderr);
  const s = JSON.parse(fs.readFileSync(out, "utf8"));
  const risks = report.findings.filter((f) => (f.kind ?? "risk") === "risk").length;
  assert.equal(s.byKind.risk, risks);
  assert.equal(s.byKind.improvement, report.findings.length - risks);
  assert.equal(s.byKind.risk + s.byKind.improvement, Object.values(s.bySeverity).reduce((a, b) => a + b, 0));
});

test("the kind split adds up to byKind by row and to bySeverity by column", () => {
  const report = sampleReport();
  delete report.findings[0].kind;
  const dir = scratch();
  const { res, out } = runSummarize(report, dir);
  assert.equal(res.status, 0, res.stderr);
  const s = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.deepEqual(Object.keys(s.bySeverityKind), ["risk", "improvement"]);
  for (const kind of ["risk", "improvement"]) {
    assert.deepEqual(Object.keys(s.bySeverityKind[kind]), SEVERITIES);
    assert.equal(Object.values(s.bySeverityKind[kind]).reduce((a, b) => a + b, 0), s.byKind[kind]);
  }
  for (const sev of SEVERITIES) {
    assert.equal(s.bySeverityKind.risk[sev] + s.bySeverityKind.improvement[sev], s.bySeverity[sev]);
  }
});

test("check-summaries accepts a summary without bySeverityKind and rejects an inconsistent one", () => {
  const without = validSummary();
  delete without.bySeverityKind;
  let dir = scratch();
  writeSummary(dir, without);
  assert.equal(runCheck(dir).status, 0, "a summary written before bySeverityKind was rejected");

  const row = validSummary();
  row.bySeverityKind.risk.high += 1;
  dir = scratch();
  writeSummary(dir, row);
  assert.notEqual(runCheck(dir).status, 0, "a kind row that disagrees with byKind passed");

  const moved = validSummary();
  const from = SEVERITIES.find((k) => moved.bySeverityKind.risk[k] > 0);
  const to = SEVERITIES.find((k) => k !== from);
  moved.bySeverityKind.risk[from] -= 1;
  moved.bySeverityKind.risk[to] += 1;
  dir = scratch();
  writeSummary(dir, moved);
  assert.notEqual(runCheck(dir).status, 0, "kind columns that disagree with bySeverity passed");

  const extraKey = validSummary();
  extraKey.bySeverityKind.note = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
  dir = scratch();
  writeSummary(dir, extraKey);
  assert.notEqual(runCheck(dir).status, 0, "an extra kind key passed");
});

test("a flag that carries free text makes the extractor throw", () => {
  const bad = [
    ["--project", "Trace\nsecret finding text, in prose"],
    ["--project-slug", "Has Spaces"],
    ["--model", "CANARY MODEL"],
    ["--wall-clock", "about an hour"],
  ];
  for (const [flag, value] of bad) {
    const dir = scratch();
    const args = [...FLAGS];
    args[args.indexOf(flag) + 1] = value;
    const { res, out } = runSummarize(sampleReport(), dir, args);
    assert.notEqual(res.status, 0, `${flag} accepted`);
    assert.ok(!fs.existsSync(out), `${flag}: a file was written`);
  }
});

test("check-summaries rejects an extra key and a free-text value", () => {
  const extra = validSummary();
  extra.note = "an extra key carrying prose";
  let dir = scratch();
  writeSummary(dir, extra);
  assert.notEqual(runCheck(dir).status, 0, "an extra top-level key passed");

  const nested = validSummary();
  nested.run.note = "an extra nested key";
  dir = scratch();
  writeSummary(dir, nested);
  assert.notEqual(runCheck(dir).status, 0, "an extra nested key passed");

  const kinds = validSummary();
  kinds.byKind.risk += 1;
  dir = scratch();
  writeSummary(dir, kinds);
  assert.notEqual(runCheck(dir).status, 0, "inconsistent byKind total passed");

  const gate = validSummary();
  gate.gates[0].status = "looks fine to me";
  dir = scratch();
  writeSummary(dir, gate);
  assert.notEqual(runCheck(dir).status, 0, "an unknown gate status passed");

  const inconsistent = validSummary();
  inconsistent.bySeverity.high += 1;
  dir = scratch();
  writeSummary(dir, inconsistent);
  assert.notEqual(runCheck(dir).status, 0, "inconsistent totals passed");

  const rowKey = validSummary();
  rowKey.bySeverityDimension.security.note = 1;
  dir = scratch();
  writeSummary(dir, rowKey);
  assert.notEqual(runCheck(dir).status, 0, "an extra key inside a matrix row passed");

  const rowMissing = validSummary();
  delete rowMissing.bySeverityDimension.ui.high;
  dir = scratch();
  writeSummary(dir, rowMissing);
  assert.notEqual(runCheck(dir).status, 0, "a matrix row with a missing severity passed");

  const matrixKey = validSummary();
  matrixKey.bySeverityDimension.note = { critical: 0, high: 0, medium: 0, low: 0, informational: 0 };
  dir = scratch();
  writeSummary(dir, matrixKey);
  assert.notEqual(runCheck(dir).status, 0, "an extra dimension in the matrix passed");

  const rowSum = validSummary();
  rowSum.bySeverityDimension.security.high += 1;
  dir = scratch();
  writeSummary(dir, rowSum);
  assert.notEqual(runCheck(dir).status, 0, "a matrix whose sums disagree passed");

  // Same row total, same column totals broken: a count moved to another column.
  const moved = validSummary();
  moved.bySeverityDimension.security.high -= 1;
  moved.bySeverityDimension.security.low += 1;
  dir = scratch();
  writeSummary(dir, moved);
  assert.notEqual(runCheck(dir).status, 0, "a matrix whose columns disagree with bySeverity passed");

  const followKey = validSummary();
  followKey.followUps.note = 1;
  dir = scratch();
  writeSummary(dir, followKey);
  assert.notEqual(runCheck(dir).status, 0, "an extra key inside followUps passed");

  const followText = validSummary();
  followText.followUps.quickWins = "three";
  dir = scratch();
  writeSummary(dir, followText);
  assert.notEqual(runCheck(dir).status, 0, "a non-count in followUps passed");

  const sweepKey = validSummary();
  sweepKey.sweeps.name = "lint";
  dir = scratch();
  writeSummary(dir, sweepKey);
  assert.notEqual(runCheck(dir).status, 0, "an extra key inside sweeps passed");

  const sweepMore = validSummary();
  sweepMore.sweeps.clean = sweepMore.sweeps.run + 1;
  dir = scratch();
  writeSummary(dir, sweepMore);
  assert.notEqual(runCheck(dir).status, 0, "more clean sweeps than sweeps run passed");

  const banned = validSummary();
  banned.project = ["Ri", "tual"].join("");
  dir = scratch();
  writeSummary(dir, banned);
  assert.notEqual(runCheck(dir).status, 0, "the banned word passed");

  const dash = validSummary();
  dash.run.wallClock = "1h \u2014 40s";
  dir = scratch();
  writeSummary(dir, dash);
  assert.notEqual(runCheck(dir).status, 0, "an em dash passed");

  const path_ = validSummary();
  path_.project = "/Users/someone";
  dir = scratch();
  writeSummary(dir, path_);
  assert.notEqual(runCheck(dir).status, 0, "a personal path passed");
});

test("a valid summary passes the checker, and an empty directory passes", () => {
  const dir = scratch();
  writeSummary(dir, validSummary());
  const res = runCheck(dir);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(runCheck(scratch()).status, 0);
});
