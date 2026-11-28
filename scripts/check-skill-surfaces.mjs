#!/usr/bin/env node
// Every skill must be visible on every public surface, and every count claim
// about the suite must match how many skills there actually are.
//
// This exists because prose did not hold. CLAUDE.md already said "the marketing
// site tracks every skill", and PR #11 followed it: it added skills/readout,
// wired lib/skills.ts, and added the README table row. It still shipped a
// README and a homepage both opening "Foundry is nine Claude Code skills" with
// ten skills in the tree, because the rule enumerated three surfaces and said
// nothing about the numbers in the prose. A rule that only exists as prose is a
// hope (reference/skill-authoring.md, "Honest limits").
//
// Scope is deliberate: STRUCTURAL presence and NUMERIC agreement, both fully
// deterministic. Whether a tagline still *describes* a skill after its body
// changed is a judgment call, and it belongs to the commit workflow's recorded
// answer, not to a script that would only pretend to check it.
//
// The front door is the one skill that is not counted. lib/skills.ts names it
// (`export const FRONT_DOOR = "foundry"`): it is a command that calls the
// skills, so it has no stage and the suite's count claims are the skill
// directories minus it ("ten skills and one command"). It still needs an ORDER
// entry, a SKILL_COPY entry, a README row and a PRODUCT.md mention, because
// its page and its listing render like any other skill's.
//
// Invocation is checked too. A skill flagged `disable-model-invocation: true`
// has no description in context and Claude Code blocks a call the user did not
// type (https://code.claude.com/docs/en/skills), so the README's "By name only"
// group must equal the flagged set, and neither the front door nor any skill it
// runs (FRONT_DOOR_RUNS in lib/skills.ts) may be flagged, or foundry could not
// call it. Each FRONT_DOOR_RUNS name must also appear in the front door's
// SKILL.md.
//
// Re-attach is checked too. After a compaction Claude Code keeps the first
// 5,000 tokens of each invoked skill (a 25,000-token combined budget), so the
// rules that must survive sit at the top of production-audit's SKILL.md:
// `## Hard rules` and `## Report` must both end within the first 12,500
// characters, with the five moved sentences before that offset
// (https://code.claude.com/docs/en/skills).
//
// Usage: node scripts/check-skill-surfaces.mjs [repoRoot]

import fs from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const errors = [];
const notes = [];

const read = (rel) => {
  const p = path.join(ROOT, rel);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
};

// ---------------------------------------------------------------- skill set

const skillsDir = path.join(ROOT, "skills");
if (!fs.existsSync(skillsDir)) {
  console.error(`ERROR: no skills/ directory under ${ROOT}`);
  process.exit(1);
}
const skills = fs
  .readdirSync(skillsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .filter((n) => fs.existsSync(path.join(skillsDir, n, "SKILL.md")))
  .sort();

if (skills.length === 0) {
  console.error("ERROR: skills/ contains no directory with a SKILL.md");
  process.exit(1);
}

// The skills whose frontmatter carries `disable-model-invocation: true`.
const frontmatter = (name) => {
  const src = read(`skills/${name}/SKILL.md`) ?? "";
  return src.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
};
const flagged = new Set(
  skills.filter((n) => /^disable-model-invocation:\s*true\s*$/m.test(frontmatter(n))),
);

// ------------------------------------------------------- lib/skills.ts wiring

const libSrc = read("lib/skills.ts");
let frontDoor = null;
if (libSrc === null) {
  errors.push("lib/skills.ts is missing; the /skills pages render from it");
} else {
  frontDoor = libSrc.match(/export const FRONT_DOOR = ["']([a-z0-9-]+)["']/)?.[1] ?? null;
  if (frontDoor === null) {
    errors.push(
      "lib/skills.ts has no `export const FRONT_DOOR = \"<skill>\"`; the count claims exclude the front door, and it has to be named",
    );
  } else if (!skills.includes(frontDoor)) {
    errors.push(`lib/skills.ts FRONT_DOOR names "${frontDoor}", which is not a skill directory`);
  }

  const runsSrc = libSrc.match(/export const FRONT_DOOR_RUNS\s*=\s*\[([^\]]*)\]/)?.[1];
  if (runsSrc === undefined) {
    errors.push(
      "lib/skills.ts has no `export const FRONT_DOOR_RUNS = [...]`; the skills the front door invokes have to be named so the gate can check them",
    );
  } else {
    const runs = [...runsSrc.matchAll(/["']([a-z0-9-]+)["']/g)].map((m) => m[1]);
    const doorSrc = frontDoor === null ? "" : (read(`skills/${frontDoor}/SKILL.md`) ?? "");
    for (const name of runs) {
      if (!skills.includes(name)) {
        errors.push(`lib/skills.ts FRONT_DOOR_RUNS lists "${name}", which is not a skill directory`);
      } else if (flagged.has(name)) {
        errors.push(
          `skills/${name}/SKILL.md carries disable-model-invocation, but the front door runs it; a flagged skill cannot be called by another skill (https://code.claude.com/docs/en/skills)`,
        );
      }
      if (frontDoor !== null && !new RegExp(`\\b${name}\\b`).test(doorSrc)) {
        errors.push(`skills/${frontDoor}/SKILL.md never mentions \`${name}\`, which FRONT_DOOR_RUNS says it runs`);
      }
    }
  }
  if (frontDoor !== null && flagged.has(frontDoor)) {
    errors.push(
      `skills/${frontDoor}/SKILL.md carries disable-model-invocation; the front door has to stay model-invocable, or it never fires on "is this ready to ship?"`,
    );
  }

  const block = (name) => {
    // Matches `const NAME = new Set([...])`, `const NAME = [...]`, and
    // `const NAME: Record<string, X> = {...}` by brace/bracket balance.
    const start = libSrc.indexOf(`const ${name}`);
    if (start === -1) return null;
    const open = libSrc.slice(start).search(/[[{]/);
    if (open === -1) return null;
    const from = start + open;
    const openCh = libSrc[from];
    const closeCh = openCh === "[" ? "]" : "}";
    let depth = 0;
    for (let i = from; i < libSrc.length; i += 1) {
      if (libSrc[i] === openCh) depth += 1;
      else if (libSrc[i] === closeCh) {
        depth -= 1;
        if (depth === 0) return libSrc.slice(from, i + 1);
      }
    }
    return null;
  };

  const named = (src) =>
    src === null
      ? null
      : new Set([...src.matchAll(/["']([a-z0-9][a-z0-9-]*)["']/g)].map((m) => m[1]));

  const order = named(block("ORDER"));
  const stageBlock = block("SKILL_STAGE");
  // SKILL_STAGE maps each skill to its stage: `name: "forge"`.
  const stageEntries = stageBlock
    ? [...stageBlock.matchAll(/(?:^|\n)\s{2}(?:["']([a-z0-9-]+)["']|([a-z0-9-]+)):\s*["']([a-z]+)["']/g)].map(
        (m) => [m[1] || m[2], m[3]],
      )
    : null;
  const stageKeys = stageEntries ? new Set(stageEntries.map(([k]) => k)) : null;
  const copyBlock = block("SKILL_COPY");
  // SKILL_COPY keys are the object's top-level keys: `name:` or `"name":`.
  const copyKeys = copyBlock
    ? new Set(
        [...copyBlock.matchAll(/(?:^|\n)\s{2}(?:["']([a-z0-9-]+)["']|([a-z0-9-]+)):\s*\{/g)].map(
          (m) => m[1] || m[2],
        ),
      )
    : null;

  for (const [label, set] of [
    ["ORDER", order],
    ["SKILL_STAGE", stageKeys],
    ["SKILL_COPY", copyKeys],
  ]) {
    if (set === null) {
      errors.push(`lib/skills.ts: could not parse ${label}`);
      continue;
    }
    for (const s of skills) {
      // The front door is a command, not a stage member.
      if (label === "SKILL_STAGE" && s === frontDoor) continue;
      if (!set.has(s)) {
        errors.push(
          `lib/skills.ts ${label} has no entry for skills/${s}; it will ${
            label === "ORDER"
              ? "sort last on /skills"
              : label === "SKILL_STAGE"
                ? "appear in no stage on / and /skills"
                : "fall back to raw agent-facing prose on /skills"
          }`,
        );
      }
    }
    for (const entry of set) {
      if (!skills.includes(entry)) {
        errors.push(`lib/skills.ts ${label} lists "${entry}", which is not a skill directory`);
      }
    }
  }
  if (frontDoor !== null && stageKeys?.has(frontDoor)) {
    errors.push(
      `lib/skills.ts SKILL_STAGE lists the front door "${frontDoor}"; it is a command, not a member of a stage, and a stage entry would count it among the skills`,
    );
  }
  for (const [skill, stage] of stageEntries ?? []) {
    if (!["distill", "forge", "deliver"].includes(stage)) {
      errors.push(`lib/skills.ts SKILL_STAGE gives ${skill} the stage "${stage}", which is not distill, forge or deliver`);
    }
  }
}

// ----------------------------------------- production-audit re-attach limit

// Claude Code "re-attaches the most recent invocation of each skill after the
// summary, keeping the first 5,000 tokens of each", inside a 25,000-token
// combined budget (https://code.claude.com/docs/en/skills). 12,500 characters
// is the margin at 2.5 characters per token.
const REATTACH_LIMIT = 12500;
const REATTACH_SKILL = "production-audit";
const REATTACH_MOVED = [
  "every finding classified as a risk gets verified",
  "the final verdict may not ship while any finding in `blockingFindingIds`",
  "Every report emits a `shipGates` entry per gate",
  "A `not-met` required gate caps the verdict below safe-to-ship.",
  "never assert a gate you could not verify",
];
const auditSrc = read(`skills/${REATTACH_SKILL}/SKILL.md`);
if (auditSrc !== null) {
  const docs = "https://code.claude.com/docs/en/skills";
  const sectionEnd = (heading) => {
    const i = auditSrc.indexOf(`\n${heading}\n`);
    if (i === -1) return null;
    const j = auditSrc.indexOf("\n## ", i + heading.length + 1);
    return j === -1 ? auditSrc.length : j;
  };
  for (const heading of ["## Hard rules", "## Report"]) {
    const end = sectionEnd(heading);
    if (end === null) {
      errors.push(`skills/${REATTACH_SKILL}/SKILL.md has no "${heading}" section`);
    } else if (end > REATTACH_LIMIT) {
      errors.push(
        `skills/${REATTACH_SKILL}/SKILL.md: "${heading}" ends at character ${end}, past ${REATTACH_LIMIT}. After a compaction Claude Code re-attaches only the first 5,000 tokens of an invoked skill, so a rule past that point is dropped (${docs}). Move whole blocks above the limit.`,
      );
    }
  }
  for (const sentence of REATTACH_MOVED) {
    const at = auditSrc.indexOf(sentence);
    if (at === -1 || at >= REATTACH_LIMIT) {
      errors.push(
        `skills/${REATTACH_SKILL}/SKILL.md: "${sentence}" ${at === -1 ? "is missing" : `sits at character ${at}, past ${REATTACH_LIMIT}`}; it has to survive a compaction's re-attach (${docs}).`,
      );
    }
  }
}

// ----------------------------------------------------------- README.md table

const readme = read("README.md");
if (readme === null) {
  errors.push("README.md is missing");
} else {
  const rows = new Set(
    [...readme.matchAll(/^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|/gm)].map((m) => m[1]),
  );
  for (const s of skills) {
    if (!rows.has(s)) {
      errors.push(`README.md has no skills-table row for \`${s}\``);
    }
  }
  for (const row of rows) {
    if (!skills.includes(row)) {
      notes.push(`README.md has a table row for \`${row}\`, which is not a skill directory`);
    }
  }

  // The "By name only" group lists exactly the flagged skills, and is omitted
  // when none is flagged. The group runs from its bold heading line to the next
  // bold heading or the next `##` heading.
  const lines = readme.split("\n");
  const start = lines.findIndex((l) => /^\*\*By name only\b/.test(l));
  const listed = new Set();
  if (start !== -1) {
    for (let i = start + 1; i < lines.length; i += 1) {
      if (/^\*\*/.test(lines[i]) || /^##\s/.test(lines[i])) break;
      const m = lines[i].match(/^\|\s*`([a-z0-9][a-z0-9-]*)`\s*\|/);
      if (m) listed.add(m[1]);
    }
  }
  for (const n of listed) {
    if (!flagged.has(n)) {
      errors.push(`README.md lists \`${n}\` under "By name only", but skills/${n}/SKILL.md has no disable-model-invocation: true`);
    }
  }
  for (const n of flagged) {
    if (!listed.has(n)) {
      errors.push(`skills/${n}/SKILL.md carries disable-model-invocation, but README.md does not list \`${n}\` under "By name only"`);
    }
  }
}

// ------------------------------------------------- PRODUCT.md suite listing

// The forever spec enumerates the suite in prose, and it is the present-tense
// record of what the suite is. PR #11 added a skill, updated the README table
// and lib/skills.ts, and left this list at nine: a count check alone would not
// have caught it, because the omission is a missing bullet, not a wrong number.
const product = read("PRODUCT.md");
if (product === null) {
  errors.push("PRODUCT.md is missing");
} else {
  const m = product.match(/^##\s+The suite\s*$([\s\S]*?)(?=^##\s|\Z)/m);
  if (!m) {
    notes.push(
      "PRODUCT.md has no '## The suite' section; skipping its per-skill check. Restore the section or update this script.",
    );
  } else {
    const section = m[1];
    for (const s of skills) {
      if (!section.includes(`\`${s}\``) && !new RegExp(`\\b${s}\\b`).test(section)) {
        errors.push(`PRODUCT.md '## The suite' does not mention \`${s}\`; the forever spec lists every skill`);
      }
    }
  }
}

// --------------------------------------------------------- count agreement

const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
// The front door is a command, not one of the counted skills.
const expected = skills.length - 1;
const expectedWord = WORDS[expected] ?? String(expected);

// Present-tense surfaces that state how many skills the suite has. A line may
// opt out with `skills-count-exempt` when the number is deliberately historical
// ("the build grew to nine skills"), which keeps the exemption visible in the
// text rather than hidden in this script.
// Deliberately excludes the dated-narrative docs (CHANGELOG, TODOS, NOTES,
// PROMPTS): their counts are historical by nature and scanning them would be
// noise. Everything here is present-tense and reader-facing.
const COUNT_FILES = [
  "README.md",
  "PRODUCT.md",
  "CLAUDE.md",
  "lib/site.ts",
  "app/page.tsx",
  "app/skills/page.tsx",
  "lib/skills.ts",
  "lib/readiness-copy.ts",
  "components/AuditMethod.tsx",
  "components/InstallBlock.tsx",
];

const CLAIM = new RegExp(
  `\\b(${WORDS.join("|")}|\\d{1,2})\\b((?:\\s|\\{"?\\s*)*(?:Claude Code\\s+)?skills)\\b`,
  "gi",
);

for (const rel of COUNT_FILES) {
  const src = read(rel);
  if (src === null) continue;
  src.split("\n").forEach((line, i) => {
    if (line.includes("skills-count-exempt")) return;
    for (const m of line.matchAll(CLAIM)) {
      const raw = m[1].toLowerCase();
      const n = WORDS.indexOf(raw) === -1 ? Number(raw) : WORDS.indexOf(raw);
      if (!Number.isFinite(n)) continue;
      if (n !== expected) {
        errors.push(
          `${rel}:${i + 1} claims "${m[1]}${m[2]}" but there ${
            expected === 1 ? "is 1 counted skill" : `are ${expected} counted skills`
          } (the skill directories minus the front door; expected "${expectedWord}"). If the number is deliberately historical, add a skills-count-exempt marker to the line.`,
        );
      }
    }
  });
}

// ------------------------------------------------------------------- report

if (notes.length) {
  for (const n of notes) console.log(`note: ${n}`);
}
if (errors.length) {
  console.error(
    `\nERROR: ${errors.length} public-surface problem${errors.length === 1 ? "" : "s"} across ${expected} counted skills.\n`,
  );
  for (const e of errors) console.error(`  - ${e}`);
  console.error(
    "\nEvery skill must appear on every public surface, and every count claim must match.\n" +
      "See CLAUDE.md, 'The public surfaces track every skill'.\n",
  );
  process.exit(1);
}
console.log(
  `Public surfaces track all ${expected} counted skills (directories minus the front door); count claims agree.`,
);
