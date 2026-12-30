// Single source of truth for outward-facing product facts: the public repo,
// version, and the marquee example. Everything that shows a repo URL, clone
// command, GitHub link, star button, or version reads from here, so the repo
// rename (production-audit -> foundry) and version bumps are one-line changes.

// NOTE: the repo lives under the Horizon Foundry GitHub org (horizon-foundry/foundry);
// the private archive with pre-launch history stays at cjmartin2/foundry-archive.
export const REPO_OWNER = "horizon-foundry";
export const REPO_NAME = "foundry";
export const REPO_SLUG = `${REPO_OWNER}/${REPO_NAME}`;
export const REPO_URL = `https://github.com/${REPO_SLUG}`;
export const REPO_ISSUES_URL = `${REPO_URL}/issues`;
export const REPO_LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
export const REPO_CHANGELOG_URL = `${REPO_URL}/blob/main/CHANGELOG.md`;
export const REPO_CONTRIBUTING_URL = `${REPO_URL}/blob/main/CONTRIBUTING.md`;

// The canonical skill slugs, single line on purpose: make validate greps this
// declaration and fails if it disagrees with the skills/ directory in either
// direction. /api/version captures analytics only for these names, so a skill
// missing here silently vanishes from usage counts; that is why the check
// exists.
// prettier-ignore
export const SKILL_SLUGS = ["brand-voice", "document", "feature-design", "foundry", "frame", "instrumentation", "mobile", "phase-plan", "production-audit", "readout", "scaffold"];

// The reports hub. Public: signed-out visitors see the public examples (the
// self-audit, the illustrative sample and a summary of a real audit whose
// report stays private; lib/reports.ts exampleKind) and a sign-in prompt;
// signed-in visitors also see the reports they own. Nav and CTAs link here so
// there is one consistent destination for both states. Individual public
// reports and summaries still render ungated at /example/<slug>.
export const REPORTS_HREF = "/reports";

// Craig's LinkedIn, its own row in the homepage's "Who built this" record. The
// same address the company site uses for him (Horizon Foundry data/site.ts).
export const LINKEDIN_URL = "https://www.linkedin.com/in/craigjmartin/";

// A count as the word a sentence wants. Counts come from a directory or a
// map; this only spells them.
const NUMBER_WORD = [
  "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
  "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen",
  "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty",
];
export const spellCount = (n: number): string => NUMBER_WORD[n] ?? String(n);
