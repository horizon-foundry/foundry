#!/usr/bin/env node
// Validate every private-audit summary: reports/summaries/*.json (or the
// directory given as the first argument). Zero files is a pass.
//
// A summary is numbers and enums only (shape in scripts/lib/summary-spec.mjs).
// This is the second lock behind scripts/summarize-report.mjs: whatever put the
// file there, a published summary cannot carry a key the shape does not name or
// a string outside a closed set or a strict pattern.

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
  TOP_KEYS,
  OPTIONAL_TOP_KEYS,
  RUN_KEYS,
  GATE_KEYS,
  FOLLOW_UP_KEYS,
  SWEEP_KEYS,
  isCount,
} from "./lib/summary-spec.mjs";

// Banned in this repo in any casing; assembled so this file does not carry it.
const BANNED_WORD = ["r", "i", "t", "u", "a", "l"].join("");
const EM_DASH = "\u2014";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function exactKeys(obj, keys, where, errors, optional = []) {
  if (!isObj(obj)) {
    errors.push(`${where} is not an object`);
    return false;
  }
  for (const k of Object.keys(obj)) {
    if (!keys.includes(k) && !optional.includes(k)) errors.push(`${where} has an unexpected key "${k}"`);
  }
  for (const k of keys) {
    if (!(k in obj)) errors.push(`${where} is missing "${k}"`);
  }
  return true;
}

function countMap(obj, keys, where, errors) {
  if (!exactKeys(obj, keys, where, errors)) return null;
  let total = 0;
  for (const k of keys) {
    if (!isCount(obj[k])) errors.push(`${where}.${k} is not a non-negative integer`);
    else total += obj[k];
  }
  return total;
}

function enumField(value, set, where, errors) {
  if (typeof value !== "string" || !set.includes(value)) {
    errors.push(`${where} is not one of the allowed values`);
  }
}

function patternField(value, re, where, errors) {
  if (typeof value !== "string" || !re.test(value)) {
    errors.push(`${where} does not match the required pattern`);
  }
}

// Returns a list of error strings for one parsed summary and its raw text.
export function checkSummary(s, raw) {
  const errors = [];

  if (raw.includes(EM_DASH)) errors.push("contains an em dash");
  if (raw.includes("/Users/")) errors.push('contains a "/Users/" path');
  if (raw.toLowerCase().includes(BANNED_WORD)) errors.push("contains a banned word");

  if (!exactKeys(s, TOP_KEYS, "summary", errors, OPTIONAL_TOP_KEYS)) return errors;

  if (s.kind !== "private-summary") errors.push('kind is not "private-summary"');
  patternField(s.project, PROJECT_RE, "project", errors);
  patternField(s.projectSlug, SLUG_RE, "projectSlug", errors);
  patternField(s.date, DATE_RE, "date", errors);
  patternField(s.skillVersion, SEMVER_RE, "skillVersion", errors);
  for (const k of ["schemaVersion", "loc", "strengths", "dimensionsAssessed"]) {
    if (!isCount(s[k])) errors.push(`${k} is not a non-negative integer`);
  }
  enumField(s.verdictLevel, VERDICT_LEVELS, "verdictLevel", errors);
  if (typeof s.runtimePass !== "boolean") errors.push("runtimePass is not a boolean");

  const sevTotal = countMap(s.bySeverity, SEVERITIES, "bySeverity", errors);
  const dimTotal = countMap(s.byDimension, DIMENSIONS, "byDimension", errors);
  const kindTotal = countMap(s.byKind, KINDS, "byKind", errors);
  countMap(s.verification, VERIFICATION_KEYS, "verification", errors);
  if (sevTotal !== null && dimTotal !== null && sevTotal !== dimTotal) {
    errors.push(`bySeverity total (${sevTotal}) does not equal byDimension total (${dimTotal})`);
  }
  if (sevTotal !== null && kindTotal !== null && sevTotal !== kindTotal) {
    errors.push(`bySeverity total (${sevTotal}) does not equal byKind total (${kindTotal})`);
  }

  // The matrix: exact keys at both levels, and its rows and columns must add up
  // to byDimension and bySeverity.
  if (exactKeys(s.bySeverityDimension, DIMENSIONS, "bySeverityDimension", errors)) {
    const colTotals = Object.fromEntries(SEVERITIES.map((k) => [k, 0]));
    let wellFormed = true;
    for (const d of DIMENSIONS) {
      const rowTotal = countMap(s.bySeverityDimension[d], SEVERITIES, `bySeverityDimension.${d}`, errors);
      if (rowTotal === null || !SEVERITIES.every((k) => isCount(s.bySeverityDimension[d][k]))) {
        wellFormed = false;
        continue;
      }
      if (isObj(s.byDimension) && isCount(s.byDimension[d]) && rowTotal !== s.byDimension[d]) {
        errors.push(`bySeverityDimension.${d} total (${rowTotal}) does not equal byDimension.${d} (${s.byDimension[d]})`);
      }
      for (const k of SEVERITIES) colTotals[k] += s.bySeverityDimension[d][k];
    }
    if (wellFormed && isObj(s.bySeverity)) {
      for (const k of SEVERITIES) {
        if (isCount(s.bySeverity[k]) && colTotals[k] !== s.bySeverity[k]) {
          errors.push(`bySeverityDimension ${k} total (${colTotals[k]}) does not equal bySeverity.${k} (${s.bySeverity[k]})`);
        }
      }
    }
  }

  // The kind split is optional (a summary written before it existed has none),
  // but when present its rows must add up to byKind and its columns to
  // bySeverity.
  if ("bySeverityKind" in s && exactKeys(s.bySeverityKind, KINDS, "bySeverityKind", errors)) {
    const colTotals = Object.fromEntries(SEVERITIES.map((k) => [k, 0]));
    let wellFormed = true;
    for (const kind of KINDS) {
      const rowTotal = countMap(s.bySeverityKind[kind], SEVERITIES, `bySeverityKind.${kind}`, errors);
      if (rowTotal === null || !SEVERITIES.every((k) => isCount(s.bySeverityKind[kind][k]))) {
        wellFormed = false;
        continue;
      }
      if (isObj(s.byKind) && isCount(s.byKind[kind]) && rowTotal !== s.byKind[kind]) {
        errors.push(`bySeverityKind.${kind} total (${rowTotal}) does not equal byKind.${kind} (${s.byKind[kind]})`);
      }
      for (const k of SEVERITIES) colTotals[k] += s.bySeverityKind[kind][k];
    }
    if (wellFormed && isObj(s.bySeverity)) {
      for (const k of SEVERITIES) {
        if (isCount(s.bySeverity[k]) && colTotals[k] !== s.bySeverity[k]) {
          errors.push(`bySeverityKind ${k} total (${colTotals[k]}) does not equal bySeverity.${k} (${s.bySeverity[k]})`);
        }
      }
    }
  }

  countMap(s.followUps, FOLLOW_UP_KEYS, "followUps", errors);
  if (countMap(s.sweeps, SWEEP_KEYS, "sweeps", errors) !== null && isCount(s.sweeps.run) && isCount(s.sweeps.clean)) {
    if (s.sweeps.clean > s.sweeps.run) errors.push("sweeps.clean is more than sweeps.run");
  }

  if (!Array.isArray(s.gates)) errors.push("gates is not an array");
  else {
    s.gates.forEach((g, i) => {
      if (!exactKeys(g, GATE_KEYS, `gates[${i}]`, errors)) return;
      enumField(g.gate, GATE_NAMES, `gates[${i}].gate`, errors);
      enumField(g.status, GATE_STATUSES, `gates[${i}].status`, errors);
    });
  }

  if (exactKeys(s.run, RUN_KEYS, "run", errors)) {
    patternField(s.run.model, MODEL_RE, "run.model", errors);
    patternField(s.run.wallClock, DURATION_RE, "run.wallClock", errors);
    for (const k of ["agents", "subagentTokens"]) {
      if (!isCount(s.run[k])) errors.push(`run.${k} is not a non-negative integer`);
    }
  }
  return errors;
}

export function checkDir(dir) {
  const failures = [];
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    : [];
  for (const f of files) {
    const file = path.join(dir, f);
    const raw = fs.readFileSync(file, "utf8");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      failures.push(`${file}: not valid JSON (${err.message})`);
      continue;
    }
    for (const e of checkSummary(parsed, raw)) failures.push(`${file}: ${e}`);
  }
  return { files, failures };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? path.join(process.cwd(), "reports", "summaries");
  const { files, failures } = checkDir(dir);
  if (failures.length) {
    for (const f of failures) console.error(`check-summaries: ${f}`);
    process.exit(1);
  }
  console.log(`check-summaries: ${files.length} summary file(s) valid.`);
}
