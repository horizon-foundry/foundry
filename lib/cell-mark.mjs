// The cell mark: the company's HF mark drawn in the same square cell as this
// site's audit pictures. It is a second rendering of the mark, never a new
// mark, and it exists only at 64px of height and above; below that the drawn
// mark (components/brand/Mark.tsx) is shown. Craig approved this drawing on
// 2026-12-13 as render A ("a first version"), so a later revision comes from
// him, not from a tidy-up here.
//
// It is built on the grid, not sampled from the drawn mark. Each of the three
// cuts (the F's arm, the H's crossbar, the amber bar) is one half cell per
// row, stepping one cell each row, so each cut is one straight 45 degree line:
//
//   ___/
//   __/
//   _/
//   /
//
// A half cell is the triangle that keeps its cell's top-left corner.
//
// Plain ESM, no dependencies, and no `node:fs`, so the site, the build script
// and the tests all read the one drawing. The committed SVG files are written
// by scripts/build-cell-mark.mjs and held to this module by
// scripts/test/cell-mark.test.mjs.

/**
 * One cell of the grid, or null for an empty one.
 * @typedef {{ shape: "full" | "half", fill: "body" | "bar" } | null} Cell
 */

/**
 * The drawing's parameters. Every count is in cells or rows.
 * @typedef {object} CellMarkSpec
 * @property {number} stem Width of each stem.
 * @property {number} cutHeight Rows in each cut (and so cells wide).
 * @property {number} gap Cells between the two stems.
 * @property {number} rows Height of the mark.
 * @property {number} crossbarRow The row, counted from 0, where the crossbar and the bar start.
 * @property {number} armWhole Whole cells past the F stem in the arm's top row.
 * @property {number} barWhole Whole cells in the bar's top row.
 */

/**
 * One shape of the drawing, in SVG units.
 * @typedef {{ kind: "rect", x: number, y: number, size: number, fill: "body" | "bar" } |
 *           { kind: "tri", d: string, fill: "body" | "bar" }} CellMarkShape
 */

/** Render A: 3-cell stems, 16 by 12 cells. @type {CellMarkSpec} */
export const CELL_MARK = {
  stem: 3,
  cutHeight: 3,
  gap: 4,
  rows: 12,
  crossbarRow: 5,
  armWhole: 5,
  barWhole: 4,
};

// A 9-unit cell on an 11-unit pitch: a gap of 2 in 11, as in the approved render.
export const CELL_SIZE = 9;
export const CELL_PITCH = 11;

// The smallest height, in px, at which the mark is drawn in cells. At 72px the
// cells read as cells and at 48px they turn to dots, so 64 is the floor.
export const CELL_MARK_MIN_HEIGHT = 64;

// The brand's literals. The bar is never recolored; the body is Bone on a dark
// ground and Ink on a light one.
export const AMBER = "#D99A2E";
export const BONE = "#E8ECF0";
export const INK = "#14191F";

// The committed SVG files and the body each one carries. Two files, because a
// README is shown on both of GitHub's themes and no single body colour reads
// on both: Bone for a dark page, Ink for a light one. Both carry the literal
// amber bar. They live under scripts/og/ because that folder is the one the
// brand-asset set check does not own and the build does not read.
export const CELL_MARK_FILES = [
  { path: "scripts/og/cell-mark-on-dark.svg", body: BONE },
  { path: "scripts/og/cell-mark-on-light.svg", body: INK },
];

/**
 * Whether a mark of this height (px) is drawn in cells. The one place the
 * floor is decided; the component calls it.
 * @param {number} height
 * @returns {boolean}
 */
export function usesCells(height) {
  return height >= CELL_MARK_MIN_HEIGHT;
}

/**
 * The grid: `rows` rows of cells, each cell null or `{ shape, fill }`.
 * @param {CellMarkSpec} [spec]
 * @returns {Cell[][]}
 */
export function buildCellMark(spec = CELL_MARK) {
  const { stem, cutHeight, gap, rows, crossbarRow, armWhole, barWhole } = spec;
  const fStem = stem + gap; // the column where the F's stem starts
  const cols = fStem + stem + armWhole + 1;
  /** @type {Cell[][]} */
  const grid = Array.from({ length: rows }, () => Array(cols).fill(null));
  /** @type {(r: number, c: number, shape: "full" | "half", fill: "body" | "bar") => void} */
  const put = (r, c, shape, fill) => {
    grid[r][c] = { shape, fill };
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < stem; c++) {
      put(r, c, "full", "body");
      put(r, fStem + c, "full", "body");
    }
  }
  for (let i = 0; i < cutHeight; i++) {
    // The F's arm.
    for (let c = 0; c < armWhole - i; c++) put(i, fStem + stem + c, "full", "body");
    put(i, fStem + stem + armWhole - i, "half", "body");
    // The H's crossbar.
    const r = crossbarRow + i;
    for (let c = 0; c < gap - 1 - i; c++) put(r, stem + c, "full", "body");
    put(r, stem + gap - 1 - i, "half", "body");
    // The amber bar.
    for (let c = 0; c < barWhole - i; c++) put(r, fStem + stem + c, "full", "bar");
    put(r, fStem + stem + barWhole - i, "half", "bar");
  }
  return grid;
}

/**
 * The grid as text, one string per row: `#` a whole cell, `/` a half cell, `a`
 * an amber whole cell, `%` an amber half cell, `.` empty.
 * @param {Cell[][]} grid
 * @returns {string[]}
 */
export function cellMarkRows(grid) {
  return grid.map((row) =>
    row
      .map((cell) => {
        if (!cell) return ".";
        if (cell.shape === "full") return cell.fill === "bar" ? "a" : "#";
        return cell.fill === "bar" ? "%" : "/";
      })
      .join(""),
  );
}

/**
 * The drawing's size in SVG units. The last cell has no gap after it.
 * @param {Cell[][]} grid
 * @returns {{ width: number, height: number }}
 */
export function cellMarkSize(grid) {
  return {
    width: grid[0].length * CELL_PITCH - (CELL_PITCH - CELL_SIZE),
    height: grid.length * CELL_PITCH - (CELL_PITCH - CELL_SIZE),
  };
}

/**
 * Every shape of the drawing in SVG units, in reading order: a whole cell is a
 * square, a half cell is the triangle that keeps its cell's top-left corner.
 * @param {Cell[][]} grid
 * @returns {CellMarkShape[]}
 */
export function cellMarkShapes(grid) {
  /** @type {CellMarkShape[]} */
  const shapes = [];
  grid.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (!cell) return;
      const x = c * CELL_PITCH;
      const y = r * CELL_PITCH;
      if (cell.shape === "full") {
        shapes.push({ kind: "rect", x, y, size: CELL_SIZE, fill: cell.fill });
      } else {
        shapes.push({
          kind: "tri",
          d: `M${x} ${y}H${x + CELL_SIZE}L${x} ${y + CELL_SIZE}Z`,
          fill: cell.fill,
        });
      }
    }),
  );
  return shapes;
}

/**
 * The mark as SVG text. The mark only: the word FOUNDRY is set by the page in
 * the real face, never drawn here. The body is a hex colour; the bar is the
 * literal amber.
 * @param {{ body: string }} options
 * @returns {string}
 */
export function cellMarkSvg({ body }) {
  const grid = buildCellMark();
  const { width, height } = cellMarkSize(grid);
  const shapes = cellMarkShapes(grid);
  /** @type {(fill: "body" | "bar") => string} */
  const group = (fill) =>
    shapes
      .filter((s) => s.fill === fill)
      .map((s) =>
        s.kind === "rect"
          ? `<rect x="${s.x}" y="${s.y}" width="${s.size}" height="${s.size}"/>`
          : `<path d="${s.d}"/>`,
      )
      .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">` +
    `<g fill="${body}">${group("body")}</g>` +
    `<g fill="${AMBER}">${group("bar")}</g>` +
    `</svg>\n`
  );
}
