#!/usr/bin/env node
// Reduce a private audit report to a public summary: numbers and enums only.
//
// Usage:
//   node scripts/summarize-report.mjs <report.json> --project <Name> \
//     --project-slug <slug> --model <id> --wall-clock "<1h 40m 52s>" \
//     --agents <n> --subagent-tokens <n> --out <path>
//
// The invariant: no free text from the report can reach the output. The only
// report fields read are listed in `summarize` below; each string among them is
// validated against a closed set or a strict pattern and throws on a miss, never
// falls back to copying. `project`, `projectSlug` and `run.*` come from the
// command line only, and are held to patterns too. The report's prose
// (meta.project, finding text, strengths text, notAssessed, verdict.justification
// and posture) is never read.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DIMENSIONS,
  SEVERITIES,
  KINDS,
  VERDICT_LEVELS,
  GATE_NAMES,
  GATE_STATUSES,
  VERIFICATION_KEYS,
  DATE_RE,
  SEMVER_RE,
  PROJECT_RE,
  SLUG_RE,
  MODEL_RE,
  DURATION_RE,
  isCount,
} from "./lib/summary-spec.mjs";

function oneOf(value, set, what) {
  if (typeof value !== "string" || !set.includes(value)) {
    throw new Error(`${what} is not one of the allowed values`);
  }
  return value;
}

function matching(value, re, what) {
  if (typeof value !== "string" || !re.test(value)) {
    throw new Error(`${what} does not match the required pattern`);
  }
  return value;
}

function count(value, what) {
  if (!isCount(value)) throw new Error(`${what} is not a non-negative integer`);
  return value;
}

// A count map over a closed key set. An unknown key throws (it would be a way
// to smuggle a string in as a key); a missing key is 0 only when `optional`
// lists it.
function countMap(obj, keys, what, optional = []) {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error(`${what} is not an object`);
  }
  for (const k of Object.keys(obj)) {
    if (!keys.includes(k)) throw new Error(`${what} has a key outside the allowed set`);
  }
  const out = {};
  for (const k of keys) {
    if (obj[k] === undefined && optional.includes(k)) out[k] = 0;
    else out[k] = count(obj[k], `${what}.${k}`);
  }
  return out;
}

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export function summarize(report, flags) {
  const meta = report?.meta;
  const scope = meta?.scope;

  const bySeverity = countMap(report?.stats?.bySeverity, SEVERITIES, "stats.bySeverity");
  const byDimension = countMap(report?.stats?.byDimension, DIMENSIONS, "stats.byDimension", DIMENSIONS);
  const verification = countMap(
    report?.stats?.verification,
    VERIFICATION_KEYS,
    "stats.verification",
    ["upgraded", "inconclusive"],
  );
  if (sum(bySeverity) !== sum(byDimension)) {
    throw new Error("stats.bySeverity and stats.byDimension totals disagree");
  }

  // Only each finding's `kind` is read, never any other field of a finding. A
  // missing kind is a risk, as the site's ReportView reads it, so an older
  // report never hides a finding under the softer heading.
  if (!Array.isArray(report?.findings)) throw new Error("findings is not an array");
  const byKind = { risk: 0, improvement: 0 };
  for (const f of report.findings) {
    byKind[oneOf(f?.kind ?? "risk", KINDS, "findings[].kind")] += 1;
  }
  if (sum(byKind) !== sum(bySeverity)) {
    throw new Error("the findings and stats.bySeverity totals disagree");
  }

  if (!Array.isArray(scope?.dimensions)) throw new Error("meta.scope.dimensions is not an array");
  for (const d of scope.dimensions) oneOf(d, DIMENSIONS, "meta.scope.dimensions entry");
  if (typeof scope.runtimePass !== "boolean") throw new Error("meta.scope.runtimePass is not a boolean");

  if (!Array.isArray(report?.shipGates)) throw new Error("shipGates is not an array");
  const gates = report.shipGates.map((g) => ({
    gate: oneOf(g?.gate, GATE_NAMES, "shipGates[].gate"),
    status: oneOf(g?.status, GATE_STATUSES, "shipGates[].status"),
  }));

  // Only the length of strengths is read, never an element.
  const strengthsRaw = report.strengths;
  if (strengthsRaw !== undefined && !Array.isArray(strengthsRaw)) throw new Error("strengths is not an array");

  return {
    kind: "private-summary",
    project: matching(flags.project, PROJECT_RE, "--project"),
    projectSlug: matching(flags.projectSlug, SLUG_RE, "--project-slug"),
    date: matching(meta?.date, DATE_RE, "meta.date"),
    schemaVersion: count(meta?.schemaVersion, "meta.schemaVersion"),
    skillVersion: matching(meta?.skillVersion, SEMVER_RE, "meta.skillVersion"),
    loc: count(meta?.loc, "meta.loc"),
    verdictLevel: oneOf(report?.verdict?.level, VERDICT_LEVELS, "verdict.level"),
    bySeverity,
    byDimension,
    byKind,
    verification,
    strengths: strengthsRaw === undefined ? 0 : strengthsRaw.length,
    dimensionsAssessed: scope.dimensions.length,
    runtimePass: scope.runtimePass,
    gates,
    run: {
      model: matching(flags.model, MODEL_RE, "--model"),
      wallClock: matching(flags.wallClock, DURATION_RE, "--wall-clock"),
      agents: count(flags.agents, "--agents"),
      subagentTokens: count(flags.subagentTokens, "--subagent-tokens"),
    },
  };
}

const FLAG_NAMES = {
  "--project": "project",
  "--project-slug": "projectSlug",
  "--model": "model",
  "--wall-clock": "wallClock",
  "--agents": "agents",
  "--subagent-tokens": "subagentTokens",
  "--out": "out",
};
const NUMERIC = new Set(["agents", "subagentTokens"]);

function parseArgs(argv) {
  const flags = {};
  let input;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a in FLAG_NAMES) {
      const name = FLAG_NAMES[a];
      const v = argv[++i];
      if (v === undefined) throw new Error(`${a} needs a value`);
      if (NUMERIC.has(name)) {
        if (!/^\d+$/.test(v)) throw new Error(`${a} must be a non-negative integer`);
        flags[name] = Number(v);
      } else flags[name] = v;
    } else if (a.startsWith("--")) {
      throw new Error(`unknown flag ${a}`);
    } else if (input === undefined) input = a;
    else throw new Error("more than one input file");
  }
  if (!input) throw new Error("usage: summarize-report.mjs <report.json> --project ... --out <path>");
  if (!flags.out) throw new Error("--out is required");
  return { input, flags };
}

function main() {
  const { input, flags } = parseArgs(process.argv.slice(2));
  const report = JSON.parse(fs.readFileSync(input, "utf8"));
  const summary = summarize(report, flags);
  // Built fully in memory and validated first, so a throw writes no file.
  fs.mkdirSync(path.dirname(flags.out), { recursive: true });
  fs.writeFileSync(flags.out, JSON.stringify(summary, null, 2) + "\n");
  console.log(`Wrote ${flags.out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`summarize-report: ${err.message}`);
    process.exit(1);
  }
}
