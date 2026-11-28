#!/usr/bin/env node
// Repo-only router for report validation (an adopter's install never carries it).
// It reads each file's meta.schemaVersion and sends the file to the contract it
// was written under:
//
//   5      the current schema plus the invariant checker, both read from the
//          bundled copies in skills/production-audit/ (what an install ships;
//          `make validate` cmp-checks them against the canonical originals).
//          A file under reports/ or the sample also gets --publish.
//   4      the frozen pair (schema/v4/, scripts/legacy/), and only for the two
//          published reports named in ALLOWLIST, matched by path AND sha256.
//          Any other v4 file fails, so a new report cannot slip onto the old,
//          weaker rules by keeping the old version number.
//   other  the current pair, which rejects it.
//
// ALLOWLIST never grows. Unit 5b removes the Foundry entry when it replaces
// that report with a v5 one. A byte changed in either file breaks its sha256,
// so the frozen rules cannot be used to wave through an edited report.
//
// Usage: node scripts/validate-reports.mjs [<report.json> ...]
// With no files it checks the sample and every reports/*.json.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SAMPLE = "schema/examples/sample-report.json";

const ALLOWLIST = [
  {
    path: "reports/foundry-2026-10-16.json",
    sha256: "2d891b442025ed101a9b27bb65e7a1a78197394c3e3684beb5c6071b6a634938",
  },
  {
    path: "reports/perch-2026-08-14.json",
    sha256: "60496a64c0e0fc8f721736258762ff91364b3938bf87c058585cf9bcaea24056",
  },
];

const CURRENT = {
  schema: "skills/production-audit/audit-report.schema.json",
  script: "skills/production-audit/validate-report-invariants.mjs",
};
const FROZEN_V4 = { schema: "schema/v4/audit-report.schema.json", script: "scripts/legacy/validate-report-invariants-v4.mjs" };

const allowlistNames = () => ALLOWLIST.map((e) => e.path).join(", ");

function ajv(schema, file) {
  // The same pinned version the skill tells an adopter to run.
  execFileSync("npx", ["--yes", "ajv-cli@5.0.0", "validate", "--spec=draft2020", "-s", join(ROOT, schema), "-d", file], {
    cwd: ROOT,
    stdio: "inherit",
  });
}

function script(path, args) {
  execFileSync("node", [join(ROOT, path), ...args], { cwd: ROOT, stdio: "inherit" });
}

// Returns an error string, or null when the file passes.
function route(file) {
  const abs = resolve(file);
  if (!existsSync(abs)) return `${file}: no such file`;
  const raw = readFileSync(abs);
  let version;
  try {
    version = JSON.parse(raw.toString("utf8"))?.meta?.schemaVersion;
  } catch (e) {
    return `${file}: not valid JSON (${e.message})`;
  }
  const rel = relative(ROOT, abs).split("\\").join("/");

  let pair = CURRENT;
  let publishFlag = [];
  if (version === 4) {
    const sha = createHash("sha256").update(raw).digest("hex");
    const entry = ALLOWLIST.find((e) => e.path === rel);
    if (!entry)
      return `${file}: schemaVersion 4 is valid only for the two published reports (${allowlistNames()}), matched by path and sha256. Rerun the audit under the current skill for a v5 report.`;
    if (entry.sha256 !== sha)
      return `${file}: schemaVersion 4 file at an allowlisted path does not match its recorded sha256 (${sha}); the frozen v4 rules apply only to the report as published. The allowlist (${allowlistNames()}) never grows.`;
    pair = FROZEN_V4;
  } else if (rel === SAMPLE || rel.startsWith("reports/")) {
    publishFlag = ["--publish"];
  }

  try {
    ajv(pair.schema, abs);
    script(pair.script, [...publishFlag, abs]);
  } catch {
    return `${file}: failed ${pair === FROZEN_V4 ? "the frozen v4" : "the current v5"} checks (output above)`;
  }
  return null;
}

let files = process.argv.slice(2);
if (files.length === 0) {
  const reports = existsSync(join(ROOT, "reports"))
    ? readdirSync(join(ROOT, "reports")).filter((f) => f.endsWith(".json")).sort().map((f) => `reports/${f}`)
    : [];
  files = [SAMPLE, ...reports];
}

let failed = false;
for (const file of files) {
  const err = route(file);
  if (err) {
    console.error(`FAIL ${err}`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
