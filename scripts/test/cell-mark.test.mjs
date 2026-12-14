// The cell mark's drawing, held as invariants and not as one instance. Craig
// approved render A on 2026-12-13 and the rows below are its specification
// (the plan's twelve rows), so a test that rebuilt the same grid from the same
// parameters would prove nothing. Each cut must be one straight 45 degree line,
// half cells must appear nowhere else, and amber must be the bar's alone, by
// every path that could draw it: the grid, and the SVG text.
//
// Run by `make validate` (node --test).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AMBER,
  BONE,
  CELL_MARK_FILES,
  buildCellMark,
  cellMarkRows,
  cellMarkSvg,
} from "../../lib/cell-mark.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// `#` whole, `/` half, `a` amber whole, `%` amber half, `.` empty.
const APPROVED = [
  "###....########/",
  "###....#######/.",
  "###....######/..",
  "###....###......",
  "###....###......",
  "######/###aaaa%.",
  "#####/.###aaa%..",
  "####/..###aa%...",
  "###....###......",
  "###....###......",
  "###....###......",
  "###....###......",
];

const grid = buildCellMark();
const cells = grid.flatMap((row, r) => row.map((cell, c) => ({ cell, r, c })));

// The three cuts, found by where a half cell sits and what it is filled with,
// not by the generator's own parameters: the arm is a body half cell right of
// the F's stem, the crossbar is a body half cell between the stems, and the bar
// is an amber half cell.
const STEM_COLS = [0, 1, 2, 7, 8, 9];
const halves = cells.filter((x) => x.cell?.shape === "half");
const cuts = {
  arm: halves.filter((x) => x.cell.fill === "body" && x.c > 9),
  crossbar: halves.filter((x) => x.cell.fill === "body" && x.c > 2 && x.c < 7),
  bar: halves.filter((x) => x.cell.fill === "bar"),
};

test("1. the grid is the approved drawing, row for row", () => {
  assert.deepEqual(cellMarkRows(grid), APPROVED);
});

test("2. each cut has one half cell per row and steps one column per row: one straight line", () => {
  for (const [name, cut] of Object.entries(cuts)) {
    assert.equal(cut.length, 3, `${name} has ${cut.length} half cells, not 3`);
    const sorted = [...cut].sort((a, b) => a.r - b.r);
    sorted.forEach((h, i) => {
      assert.equal(h.r, sorted[0].r + i, `${name} skips a row: one half cell per consecutive row`);
      assert.equal(h.c, sorted[0].c - i, `${name} row ${h.r} is not one column left of the row above`);
    });
  }
  // The three cuts are the only half cells there are (also check 3).
  assert.equal(halves.length, 9);
});

test("3. half cells appear nowhere else, and every stem cell is whole", () => {
  const inCuts = new Set(
    Object.values(cuts)
      .flat()
      .map((h) => `${h.r},${h.c}`),
  );
  for (const h of halves) assert.ok(inCuts.has(`${h.r},${h.c}`), `a half cell at ${h.r},${h.c} is in no cut`);
  for (let r = 0; r < grid.length; r++) {
    for (const c of STEM_COLS) {
      assert.deepEqual(grid[r][c], { shape: "full", fill: "body" }, `stem cell ${r},${c} is not a whole body cell`);
    }
  }
  // A half cell never sits on a stem column at all.
  for (const h of halves) assert.ok(!STEM_COLS.includes(h.c), `a half cell sits on stem column ${h.c}`);
});

test("4. amber is the bar's cells and nothing else, in the grid and in the SVG", () => {
  const bar = cells.filter((x) => x.cell?.fill === "bar");
  assert.equal(bar.length, 12, "the bar is 9 whole cells and 3 half cells");
  for (const x of bar) {
    assert.ok(x.r >= 5 && x.r <= 7 && x.c >= 10, `an amber cell sits outside the bar at ${x.r},${x.c}`);
  }
  for (const { body } of CELL_MARK_FILES) {
    const svg = cellMarkSvg({ body });
    assert.equal(svg.split(AMBER).length - 1, 1, "the amber literal appears once, on the bar's group");
    const bodyGroup = svg.match(/<g fill="#E8ECF0">(.*?)<\/g>|<g fill="#14191F">(.*?)<\/g>/)?.[0] ?? "";
    assert.ok(!bodyGroup.includes(AMBER), "the body group carries no amber");
    const amberGroup = svg.match(new RegExp(`<g fill="${AMBER}">(.*?)</g>`))?.[1] ?? "";
    assert.equal((amberGroup.match(/<(?:rect|path)\b/g) ?? []).length, 12, "the amber group is exactly the 12 bar cells");
    // Every shape in the SVG is accounted for: 12 amber, the rest body.
    const all = (svg.match(/<(?:rect|path)\b/g) ?? []).length;
    assert.equal(all, cells.filter((x) => x.cell).length);
  }
});

test("5. each committed SVG file equals the generator's output", () => {
  assert.equal(CELL_MARK_FILES.length, 2);
  for (const { path, body } of CELL_MARK_FILES) {
    assert.equal(
      readFileSync(join(ROOT, path), "utf8"),
      cellMarkSvg({ body }),
      `${path} differs from the generator: run \`node scripts/build-cell-mark.mjs\``,
    );
  }
});

test("6. the share card's lockup carries the generator's output, exactly once", () => {
  const card = readFileSync(join(ROOT, "scripts/og/card.html"), "utf8");
  const svg = cellMarkSvg({ body: BONE }).trim();
  assert.equal(card.split(svg).length - 1, 1, "scripts/og/card.html must inline the Bone cell mark once, as the generator writes it");
  // No other amber svg shape on the card besides the unit bar in the well.
  const strays = [...card.matchAll(/<(?:svg|g|path|rect)\b[^>]*fill="#D99A2E"[^>]*>/gi)].length;
  assert.equal(strays, 1 + 1, "amber on the card: the cell mark's bar group and the unit bar, nothing else");
});
