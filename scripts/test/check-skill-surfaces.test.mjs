// The skill-surfaces gate must count the front door out. A gate that is only
// ever run against the real tree proves nothing about its failure paths, so
// each case builds a small fixture repo and runs the script against it: the
// count claim "two Claude Code skills and one command" passes, a wrong count
// fails, and a front door that is missing, staged, or absent from a surface
// fails. The invocation checks (S7) are covered the same way: the README's
// "By name only" group must equal the flagged skills, and neither the front
// door nor a skill it runs may be flagged. The re-attach limit (S9) is covered
// by adding a production-audit skill to the fixture: its Hard rules and Report
// sections must end inside the first 12,500 characters.
//
// Run by `make validate` (node --test). The fixture is two counted skills,
// alpha and beta, and one front door, gate.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "check-skill-surfaces.mjs",
);

const SKILL_NAMES = ["alpha", "beta", "gate"];

const LIB = `export const FRONT_DOOR = "gate";

export const FRONT_DOOR_RUNS = ["alpha"];

const SKILL_STAGE: Record<string, Stage> = {
  alpha: "distill",
  beta: "forge",
};

const ORDER = ["alpha", "beta", "gate"];

const SKILL_COPY: Record<string, SkillCopy> = {
  alpha: {
    "tagline": "a",
  },
  beta: {
    "tagline": "b",
  },
  gate: {
    "tagline": "g",
  },
};
`;

const README = `# Fixture

Fixture is two Claude Code skills and one command.

## The command

| Command | What it does |
| --- | --- |
| \`gate\` | The front door. |

## The skills

| Skill | What it does |
| --- | --- |
| \`alpha\` | First. |
| \`beta\` | Second. |
`;

const FLAG = "disable-model-invocation: true";

const PRODUCT = `# Product

## The suite

The suite is one command and two skills. **gate** is the command. **alpha** and **beta** are the skills.

## Next
`;

// Builds the fixture, lets a case change it, runs the script, and returns its
// exit status and output.
function run(change = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "skill-surfaces-"));
  try {
    for (const name of SKILL_NAMES) {
      fs.mkdirSync(path.join(dir, "skills", name), { recursive: true });
      // The front door's SKILL.md names the skill it runs.
      const body = name === "gate" ? "It runs alpha.\n" : "";
      fs.writeFileSync(
        path.join(dir, "skills", name, "SKILL.md"),
        `---\nname: ${name}\n---\n${body}`,
      );
    }
    fs.mkdirSync(path.join(dir, "lib"), { recursive: true });
    const files = {
      "lib/skills.ts": LIB,
      "README.md": README,
      "PRODUCT.md": PRODUCT,
      ...change,
    };
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), text);
    }
    const r = spawnSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" });
    return { status: r.status, out: `${r.stdout}${r.stderr}` };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("two Claude Code skills and one command passes", () => {
  const r = run();
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /all 2 counted skills/);
});

test("three skills fails: the front door is not counted", () => {
  const r = run({ "README.md": README.replace("two Claude Code skills", "three Claude Code skills") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /three Claude Code skills/);
});

test("a deleted FRONT_DOOR fails", () => {
  const r = run({ "lib/skills.ts": LIB.replace('export const FRONT_DOOR = "gate";\n', "") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /FRONT_DOOR/);
});

test("the front door in SKILL_STAGE fails", () => {
  const r = run({ "lib/skills.ts": LIB.replace('  beta: "forge",\n', '  beta: "forge",\n  gate: "deliver",\n') });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /SKILL_STAGE lists the front door/);
});

test("a front door with no README row fails", () => {
  const r = run({ "README.md": README.replace("| `gate` | The front door. |\n", "") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /no skills-table row for `gate`/);
});

// A flagged skill and its README group, as a coherent pair.
const flagged = (name) => `---\nname: ${name}\n${FLAG}\n---\n`;
const GROUP = `**By name only (you type it; Claude does not start it)**

| Skill | What it does |
| --- | --- |
| \`beta\` | Second. |

`;
const README_GROUPED = README.replace("| `beta` | Second. |\n", "").replace(
  "## The skills\n\n",
  `## The skills\n\n${GROUP}**By name, or started by Claude when the work fits:**\n\n`,
);

test("a flagged skill listed under By name only passes", () => {
  const r = run({ "skills/beta/SKILL.md": flagged("beta"), "README.md": README_GROUPED });
  assert.equal(r.status, 0, r.out);
});

test("a flagged skill with no By name only group fails", () => {
  const r = run({ "skills/beta/SKILL.md": flagged("beta") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /does not list `beta` under "By name only"/);
});

test("a By name only group that lists an unflagged skill fails", () => {
  const r = run({ "README.md": README_GROUPED });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /lists `beta` under "By name only"/);
});

test("a flagged FRONT_DOOR_RUNS member fails", () => {
  const r = run({ "skills/alpha/SKILL.md": flagged("alpha") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /front door runs it/);
});

test("a flagged front door fails", () => {
  const r = run({ "skills/gate/SKILL.md": `${flagged("gate")}It runs alpha.\n` });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /front door has to stay model-invocable/);
});

test("a FRONT_DOOR_RUNS name the front door never mentions fails", () => {
  const r = run({ "skills/gate/SKILL.md": "---\nname: gate\n---\nIt runs nothing.\n" });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /never mentions `alpha`/);
});

test("a deleted FRONT_DOOR_RUNS fails", () => {
  const r = run({ "lib/skills.ts": LIB.replace('export const FRONT_DOOR_RUNS = ["alpha"];\n', "") });
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /FRONT_DOOR_RUNS/);
});

// ---- the re-attach limit: production-audit's rules sit in the first 12,500
// characters, because Claude Code re-attaches only the first 5,000 tokens of an
// invoked skill after a compaction (https://code.claude.com/docs/en/skills).
const MOVED = [
  "The verification floor is the `kind` line: **every finding classified as a risk gets verified**.",
  "Hard rule: the final verdict may not ship while any finding in `blockingFindingIds` has no check.",
  "Every report emits a `shipGates` entry per gate. A `not-met` required gate caps the verdict below safe-to-ship. Never assert a gate you could not verify; never assert a gate you could not verify.",
];
const audit = ({ pad = 0, moved = MOVED } = {}) =>
  `---\nname: production-audit\n---\n\n# Production Audit\n\n## Hard rules\n\n- Read-only.\n${moved
    .map((m) => `- ${m}\n`)
    .join("")}${"x".repeat(pad)}\n\n## Report\n\nA report.\n\n## Phases\n\nPhases.\n`;
const withAudit = (skill) => ({
  "skills/production-audit/SKILL.md": skill,
  "lib/skills.ts": LIB.replace('  beta: "forge",\n', '  beta: "forge",\n  "production-audit": "deliver",\n')
    .replace('"beta", "gate"]', '"beta", "production-audit", "gate"]')
    .replace('  gate: {\n    "tagline": "g",', '  "production-audit": {\n    "tagline": "p",\n  },\n  gate: {\n    "tagline": "g",'),
  "README.md": README.replace("| `beta` | Second. |\n", "| `beta` | Second. |\n| `production-audit` | Audit. |\n").replace(
    "two Claude Code skills",
    "three Claude Code skills",
  ),
  "PRODUCT.md": PRODUCT.replace("one command and two skills", "one command and three skills").replace(
    "**alpha** and **beta**",
    "**alpha**, **beta** and **production-audit**",
  ),
});

test("production-audit with its rules inside the re-attach limit passes", () => {
  const r = run(withAudit(audit()));
  assert.equal(r.status, 0, r.out);
});

test("Hard rules ending past 12,500 characters fails", () => {
  const r = run(withAudit(audit({ pad: 13000 })));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /"## Hard rules" ends at character \d+, past 12500/);
  assert.match(r.out, /code\.claude\.com\/docs\/en\/skills/);
});

test("a moved sentence missing from production-audit fails", () => {
  const r = run(withAudit(audit({ moved: MOVED.slice(0, 2) })));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /"A `not-met` required gate caps the verdict below safe-to-ship\." is missing/);
});

test("a moved sentence past 12,500 characters fails", () => {
  const src = audit({ moved: MOVED.slice(0, 2) }).replace(
    "## Phases\n\nPhases.\n",
    `## Phases\n\n${"x".repeat(13000)}\n\n${MOVED[2]}\n`,
  );
  const r = run(withAudit(src));
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, /sits at character \d+, past 12500/);
});
