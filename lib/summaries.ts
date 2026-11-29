import fs from "node:fs";
import path from "node:path";
import type { AuditSummary } from "./report-types";

// Reads private-audit summaries from reports/summaries/*.json: numbers and
// enums only, never finding text (see scripts/summarize-report.mjs). The slug is
// the filename without extension.
//
// This is deliberately not part of lib/reports.ts. Summaries live in a
// subdirectory, and listReports() reads only the top level of reports/ (it
// filters on .json file names, and a directory is not one), so a summary can
// never surface as a full report. The Makefile's ajv glob reports/*.json does
// not descend into it either; scripts/check-summaries.mjs owns its validation.

// A listed summary carries its slug (the filename without extension), which is
// its /example/<slug> URL segment. The file itself never states it.
export type ListedSummary = AuditSummary & { slug: string };

const SUMMARIES_DIR = path.join(process.cwd(), "reports", "summaries");

// Read one summary defensively, as readReport does: a malformed file is logged
// and skipped, never thrown, so one bad file cannot 500 a page. The shape is
// enforced at build time by check-summaries; this is the runtime backstop.
function readSummary(file: string): AuditSummary | null {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as AuditSummary;
    if (
      parsed?.kind !== "private-summary" ||
      !parsed.project ||
      !parsed.verdictLevel ||
      !parsed.bySeverity ||
      !parsed.bySeverityDimension ||
      !parsed.followUps ||
      !parsed.sweeps ||
      !parsed.run
    ) {
      console.error(`Skipping malformed summary ${file}: missing required fields`);
      return null;
    }
    return parsed;
  } catch (err) {
    console.error(`Skipping unreadable summary ${file}:`, err);
    return null;
  }
}

export function listSummaries(): ListedSummary[] {
  if (!fs.existsSync(SUMMARIES_DIR)) return [];
  return fs
    .readdirSync(SUMMARIES_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => ({ f, s: readSummary(path.join(SUMMARIES_DIR, f)) }))
    .filter((x): x is { f: string; s: AuditSummary } => x.s !== null)
    .map(({ f, s }) => ({ ...s, slug: f.replace(/\.json$/, "") }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getSummary(slug: string): AuditSummary | null {
  // Only a bare filename is allowed: no path traversal.
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return null;
  const p = path.join(SUMMARIES_DIR, `${slug}.json`);
  if (!p.startsWith(SUMMARIES_DIR) || !fs.existsSync(p)) return null;
  return readSummary(p);
}
