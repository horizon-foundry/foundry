// The findings figure: one square per finding, in a 14 x 14 square.
//
// Plain ESM with no dependencies and no file-system access, so the site
// bundles it, the tests import it with no build step, and a production build
// carries the drawings (they are imported, never read from disk at runtime).
// The types are JSDoc below: the site's tsconfig has allowJs on, so a
// TypeScript file that imports this module sees them (as it sees
// lib/readiness-map.mjs).
//
// Bands of 15:
//   0-15     a thumbs up when the verdict is "safe-to-ship"; any other verdict
//            draws a plant that grows from its root, one square per finding.
//   16-120   a figure drawn by hand at the band's midpoint, thickened or
//            thinned at its edge to the exact count (at most 7 squares).
//   121+     the lows become a scattered field and the critical, high and
//            medium findings draw the figure on it, sized by their own count.
//            Above 196 the square is full; the caption carries the count.
// Up to 120 the species is picked by the seed only, never by the verdict or
// the severities, so a species means nothing. From 121 the band comes from
// the count of non-low findings, so the seed picks among that band's species.
//
// The figure is shaped by three things and nothing else: the counts per
// severity, the verdict level and the seed (the project's name). A finding's
// text, file, dimension and id never reach it: figureInput() reads severities
// and the project name, and drawFindings() sees only what figureInput() hands
// it. That is what makes the figure safe on a summary page of a private build.
import drawings from "./findings-figure-drawings.json" with { type: "json" };

/** @typedef {Exclude<import("./report-types").Severity, "informational">} FigureSeverity The four severities that get a square. */
/** @typedef {Record<FigureSeverity, number>} FigureCounts */
/** @typedef {import("./report-types").VerdictLevel} FigureVerdict */
/** @typedef {{ counts: FigureCounts, verdict: FigureVerdict, seed: string }} FigureInput The one input the figure is shaped by. */
/** @typedef {FigureSeverity | "base" | null} FigureCell One square: a severity, the thumbs up's own fill, or empty. */
/** @typedef {{ cells: FigureCell[], figure: string, total: number }} Figure 196 cells row by row; the figure's name; the findings counted (above 196 the square is full). */
/** @typedef {Record<string, { kind: "flower" | "dinosaur", sizes: Record<string, string[]> }>} Drawings Keyed by species, then by the band midpoint a drawing fits; 14 rows of 14 characters. */
/** @typedef {{ meta: { project: string }, verdict: { level: FigureVerdict }, findings: { severity: import("./report-types").Severity }[] }} ReportLike A report, as far as the figure reads it. */
/** @typedef {{ project: string, verdictLevel: FigureVerdict, bySeverity: FigureCounts }} SummaryLike An AuditSummary or a ReportSummary, as far as the figure reads it. */

export const N = 14;
/** @type {readonly FigureSeverity[]} */
export const SEVS = ["critical", "high", "medium", "low"];
/** @type {readonly FigureVerdict[]} */
export const VERDICTS = ["safe-to-ship", "ship-with-known-risks", "do-not-ship"];

export const BAND = 15;
export const TOP = 128; // the midpoint of the highest band with drawings
export const FIELD = 121; // from here the lows become the field
export const FULL = N * N; // above this the square is full

// The drawings, keyed by species, then by the midpoint of the band they fit.
/** @type {Drawings} */
export const library = /** @type {Drawings} */ (drawings);

// The midpoint of the band that holds n: 16-30 -> 23, 61-75 -> 68.
/** @param {number} n */
export const mid = (n) => Math.ceil(n / BAND) * BAND - 7;

const parse = (rows) => {
  const on = new Set();
  rows.forEach((l, y) =>
    [...l].forEach((c, x) => {
      if (c === "#" || c === "R") on.add(y * N + x);
    }),
  );
  return on;
};
const root = (rows) => {
  let r = -1;
  rows.forEach((l, y) =>
    [...l].forEach((c, x) => {
      if (c === "R") r = y * N + x;
    }),
  );
  return r;
};
const around = (p) => {
  const x = p % N;
  const y = Math.floor(p / N);
  const out = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const a = x + dx;
      const b = y + dy;
      if ((dx || dy) && a >= 0 && a < N && b >= 0 && b < N) out.push(b * N + a);
    }
  }
  return out;
};

// Thicken or thin a drawing to exactly n squares, working at its edge: a
// square is added where it touches the most drawn squares, and taken away
// where it touches the fewest.
/**
 * @param {string[]} rows
 * @param {number} n
 * @returns {number[]}
 */
export function fit(rows, n) {
  const on = parse(rows);
  const nb = (p) => around(p).filter((a) => on.has(a)).length;
  while (on.size < n) {
    let best = -1;
    let bn = -1;
    for (let p = 0; p < N * N; p++) {
      if (!on.has(p) && nb(p) > bn) {
        bn = nb(p);
        best = p;
      }
    }
    on.add(best);
  }
  while (on.size > n) {
    let worst = -1;
    let wn = 99;
    for (const p of on) {
      if (nb(p) < wn) {
        wn = nb(p);
        worst = p;
      }
    }
    on.delete(worst);
  }
  return [...on];
}

// The first n squares of a plant, breadth first from its root.
function grow(rows, n) {
  const on = parse(rows);
  const r = root(rows);
  const seen = [r];
  const q = [r];
  const has = new Set([r]);
  while (q.length && seen.length < n) {
    for (const p of around(q.shift())) {
      if (on.has(p) && !has.has(p)) {
        has.add(p);
        seen.push(p);
        q.push(p);
      }
    }
  }
  return seen.slice(0, n);
}

/** @param {string} seed @returns {() => number} */
export function seeded(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
function shuffle(list, r) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const SPROUT = `
..............
..............
..............
..............
..............
..............
..............
..............
.....##.......
......#.##....
......##......
......#.......
......R.......
..............`
  .trim()
  .split("\n");
const PLANT = `
..............
..............
..............
.....###......
....##.##.....
.....###......
......#.......
......#.##....
..##..#.#.....
...##.##......
.....##.......
......#.......
......R.......
..............`
  .trim()
  .split("\n");
export const THUMB = `
..............
......##......
.....###......
.....###......
....####......
...########...
.###########..
.##.#######...
.##.########..
.##.#######...
.##.########..
.##.#######...
.###.#####....
..............`
  .trim()
  .split("\n");

// Draw the figure. `counts` holds the four severities and nothing else (a
// finding's severity is the only thing about it that the figure reads);
// `verdict` is one of the three levels and is required; `seed` is the
// project's name. Returns { cells, figure, total }: 196 cells, each a severity,
// "base" (the thumbs up's own fill) or null. Throws when `verdict` is not one
// of the three levels.
/**
 * @param {FigureInput} input
 * @returns {Figure}
 */
export function drawFindings({ counts, verdict, seed }) {
  if (!VERDICTS.includes(verdict)) {
    throw new Error(`findings figure: unknown verdict ${JSON.stringify(verdict)}`);
  }
  if (typeof seed !== "string") throw new Error("findings figure: the seed must be a string");
  for (const s of SEVS) {
    if (!Number.isInteger(counts?.[s]) || counts[s] < 0) {
      throw new Error(`findings figure: counts.${s} must be a whole number, 0 or more`);
    }
  }

  const list = SEVS.flatMap((s) => Array.from({ length: counts[s] }, () => s));
  const n = list.length;
  const r = seeded(seed);
  const pick = r(); // first draw from the seed: the species, nothing else
  shuffle(list, r);
  const cells = Array.from({ length: N * N }, () => null);

  if (n <= BAND) {
    if (verdict === "safe-to-ship") {
      // The one figure that is not one square per finding: a fixed thumb
      // whose other squares take the base fill.
      const thumb = shuffle([...parse(THUMB)], seeded(seed + "#thumb"));
      thumb.forEach((p, k) => (cells[p] = k < n ? list[k] : "base"));
      return { cells, figure: "thumbs up", total: n };
    }
    const sprout = n <= parse(SPROUT).size;
    const at = sprout ? grow(SPROUT, n) : grow(PLANT, n);
    at.forEach((p, k) => (cells[p] = list[k]));
    return { cells, figure: sprout ? "sprout" : "plant", total: n };
  }

  // A figure of exactly m squares: a plant up to 15, else the seed's species
  // at m's band (a figure above the top band fills out the top drawing).
  const shape = (m) => {
    if (m <= BAND) {
      const sprout = m <= parse(SPROUT).size;
      return { name: sprout ? "sprout" : "plant", at: sprout ? grow(SPROUT, m) : grow(PLANT, m) };
    }
    const target = Math.min(mid(m), TOP);
    const names = Object.keys(library)
      .filter((k) => library[k].sizes[target])
      .sort();
    const name = names[Math.floor(pick * names.length)];
    return { name, at: fit(library[name].sizes[target], m) };
  };

  if (n <= FIELD - 1) {
    const { name, at } = shape(n);
    at.forEach((p, k) => (cells[p] = list[k]));
    return { cells, figure: name, total: n };
  }

  // Above the top band a figure of every finding fills the square and loses
  // its shape. So the lows become the field, scattered over the square, and
  // the critical, high and medium findings draw the figure on it. Still one
  // square per finding. Above 196 the square is full, and the caption carries
  // the count.
  const warm = list.filter((s) => s !== "low");
  const lows = list.length - warm.length;
  const { name, at } = shape(Math.min(warm.length, FULL));
  at.forEach((p, k) => (cells[p] = warm[k]));
  const rest = shuffle(
    [...Array(N * N).keys()].filter((p) => cells[p] === null),
    r,
  );
  rest.slice(0, lows).forEach((p) => (cells[p] = "low"));
  return { cells, figure: `${name} on a field of lows`, total: n };
}

const isObject = (x) => typeof x === "object" && x !== null;

function projectName(x) {
  if (typeof x !== "string" || x.length === 0) {
    throw new Error("findings figure: the input has no project name to seed from");
  }
  return x;
}

// Turn any of the three shapes the site holds into the one input that
// drawFindings() takes, exactly { counts, verdict, seed }:
//   a report          { meta: { project }, verdict: { level }, findings: [{ severity }] }
//   an AuditSummary   { project, verdictLevel, bySeverity }
//   a ReportSummary   { project, verdictLevel, bySeverity }   (a /reports card)
// The last two are the same shape for this purpose. A report is told apart
// from them by its `meta` object and its `findings` array, which a summary
// never carries; a summary is told apart by its `bySeverity` object. Anything
// else throws. Informational findings get no square, so they are dropped. The
// seed is the project's name and no other field: the schema requires
// meta.project, while projectSlug is optional.
/**
 * @param {ReportLike | SummaryLike} input
 * @returns {FigureInput}
 */
export function figureInput(input) {
  if (!isObject(input)) throw new Error("findings figure: the input is not an object");

  const counts = Object.fromEntries(SEVS.map((s) => [s, 0]));
  let verdict;
  let seed;

  if (isObject(input.meta) && Array.isArray(input.findings)) {
    for (const f of input.findings) {
      const s = f?.severity;
      if (s === "informational") continue;
      if (!SEVS.includes(s)) throw new Error(`findings figure: unknown severity ${JSON.stringify(s)}`);
      counts[s]++;
    }
    verdict = input.verdict?.level;
    seed = projectName(input.meta.project);
  } else if (isObject(input.bySeverity)) {
    for (const s of SEVS) counts[s] = input.bySeverity[s];
    verdict = input.verdictLevel;
    seed = projectName(input.project);
  } else {
    throw new Error("findings figure: the input is neither a report nor a summary");
  }

  if (!VERDICTS.includes(verdict)) {
    throw new Error(`findings figure: unknown verdict ${JSON.stringify(verdict)}`);
  }
  return { counts, verdict, seed };
}

// The informational findings the figure leaves out, from the same three
// shapes, so the figure can say why its count is below the report's. It is
// kept out of figureInput() on purpose: it never shapes the drawing.
/**
 * @param {ReportLike | { bySeverity: Partial<Record<import("./report-types").Severity, number>> }} input
 * @returns {number}
 */
export function undrawnCount(input) {
  if (isObject(input?.meta) && Array.isArray(input.findings)) {
    return input.findings.filter((f) => f?.severity === "informational").length;
  }
  const n = input?.bySeverity?.informational;
  return Number.isInteger(n) && n > 0 ? n : 0;
}
