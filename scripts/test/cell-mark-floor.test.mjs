// The cell mark is never drawn under 64px of height. The floor is one pure
// function, usesCells(), and the component calls it. The repo has no way to
// render TSX under `node --test` (no loader, and no dependency may be added
// for one), so the test holds both halves: the function at the edge, and the
// component's source for the call that makes the function the only gate.
//
// Run by `make validate` (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CELL_MARK_MIN_HEIGHT, usesCells } from "../../lib/cell-mark.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

test("the floor is 64: 63 is the drawn mark, 64 is cells", () => {
  assert.equal(CELL_MARK_MIN_HEIGHT, 64);
  assert.equal(usesCells(63), false);
  assert.equal(usesCells(64), true);
  assert.equal(usesCells(63.9), false);
  for (const h of [0, 1, 26, 34, 48, 62]) assert.equal(usesCells(h), false, `${h}px drew cells`);
  for (const h of [64, 72, 96, 132, 400]) assert.equal(usesCells(h), true, `${h}px did not draw cells`);
});

test("the component decides by usesCells() and falls back to the drawn Mark", () => {
  const src = readFileSync(join(ROOT, "components/brand/CellMark.tsx"), "utf8");
  assert.match(src, /import\s*\{[^}]*\busesCells\b[^}]*\}\s*from\s*"@\/lib\/cell-mark\.mjs"/);
  // The cells branch is reachable only through the floor: no height compared by hand.
  assert.match(src, /if\s*\(\s*!usesCells\(height\)\s*\)\s*\{\s*return\s*\(\s*<Mark\b/);
  assert.ok(!/height\s*[<>]=?\s*\d/.test(src), "the component compares a height to a number itself");
});
