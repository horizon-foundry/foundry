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

test("no free text from a report reaches the summary", () => {
  const dir = scratch();
  const report = canaryAll(sampleReport(), [], { n: 0 });
  // Sanity: the walk really did replace prose at every depth.
  const flat = JSON.stringify(report);
  assert.ok(flat.includes("CANARY-"), "canary walk replaced nothing");
  assert.ok(report.meta.project.startsWith("CANARY-"), "meta.project was not replaced");
  assert.ok(report.verdict.justification.startsWith("CANARY-"));

  const { res, out } = runSummarize(report, dir);
  assert.equal(res.status, 0, res.stderr);
  const raw = fs.readFileSync(out, "utf8");
  assert.ok(!raw.includes("CANARY"), "a report string reached the summary");
  const s = JSON.parse(raw);
  // The name comes from the flag, never from meta.project.
  assert.equal(s.project, "Example");
  assert.equal(s.projectSlug, "example");
  assert.equal(runCheck(path.dirname(out)).status, 0);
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
