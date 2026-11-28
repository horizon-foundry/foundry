// The skill-surfaces gate must count the front door out. A gate that is only
// ever run against the real tree proves nothing about its failure paths, so
// each case builds a small fixture repo and runs the script against it: the
// count claim "two Claude Code skills and one command" passes, a wrong count
// fails, and a front door that is missing, staged, or absent from a surface
// fails.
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
      fs.writeFileSync(path.join(dir, "skills", name, "SKILL.md"), `---\nname: ${name}\n---\n`);
    }
    fs.mkdirSync(path.join(dir, "lib"), { recursive: true });
    const files = {
      "lib/skills.ts": LIB,
      "README.md": README,
      "PRODUCT.md": PRODUCT,
      ...change,
    };
    for (const [rel, text] of Object.entries(files)) {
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
