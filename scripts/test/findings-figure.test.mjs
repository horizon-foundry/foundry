// Tests for lib/findings-figure.mjs. The figure draws one square per finding,
// and it must be shaped by the counts, the verdict and the project's name
// only (never by a finding's text), so most of this file proves an invariant
// across every entry point, not one instance.
//
// Run: node --test scripts/test/findings-figure.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  BAND,
  FIELD,
  FULL,
  N,
  SEVS,
  THUMB,
  TOP,
  VERDICTS,
  drawFindings,
  figureInput,
  fit,
  undrawnCount,
  library,
  mid,
} from "../../lib/findings-figure.mjs";

const ROOT = new URL("../../", import.meta.url);
const perch = JSON.parse(readFileSync(new URL("reports/perch-2026-08-14.json", ROOT), "utf8"));

const squares = (rows) => rows.join("").replaceAll(".", "").length;
const lit = (d) => d.cells.filter((x) => x && x !== "base");

// Severity counts of n findings, split by the weights of the first three
// severities (the rest are low).
function mix(n, w) {
  const c = {
    critical: Math.floor(n * w[0]),
    high: Math.floor(n * w[1]),
    medium: Math.floor(n * w[2]),
    low: 0,
  };
  c.low = n - c.critical - c.high - c.medium;
  return c;
}

const SEEDS = Array.from({ length: 40 }, (_, i) => `build-${i}`).concat(["Foundry", "Perch", "Trace"]);
const COUNTS = [...Array(FULL + 1).keys(), FULL + 1, 250];
const MIXES = [
  [0.02, 0.09, 0.34],
  [0, 0, 0.5],
  [0.5, 0.5, 0],
];

test("the figure carries one square per finding, picks its species by seed alone, and draws the thumbs up only for a safe build of 15 or fewer", () => {
  let checks = 0;
  for (const seed of SEEDS) {
    for (const n of COUNTS) {
      let species;
      for (const verdict of VERDICTS) {
        for (const w of MIXES) {
          const counts = mix(n, w);
          const d = drawFindings({ counts, verdict, seed });
          const again = drawFindings({ counts, verdict, seed });
          const where = `${seed} n=${n} ${verdict} ${w}`;
          checks++;
          assert.equal(d.cells.length, N * N, where);
          assert.equal(lit(d).length, Math.min(n, FULL), `${where}: coloured squares`);
          assert.equal(d.total, n, `${where}: total`);
          assert.deepEqual(d, again, `${where}: a second call differs`);
          if (n <= FULL) {
            for (const s of SEVS) {
              assert.equal(lit(d).filter((x) => x === s).length, counts[s], `${where}: ${s}`);
            }
          }
          // Check 3: the thumbs up appears only for "safe to ship" with 15 findings or fewer.
          const thumb = d.figure === "thumbs up";
          assert.equal(thumb, verdict === "safe-to-ship" && n <= BAND, `${where}: thumbs up`);
          if (n <= BAND && !thumb) assert.match(d.figure, /^(sprout|plant)$/, where);
          const base = d.cells.filter((x) => x === "base").length;
          assert.equal(base, thumb ? squares(THUMB) - n : 0, `${where}: only the thumbs up has a base fill`);
          // Check 2: up to 120 the species never changes with the verdict or the mix.
          if (n > BAND && n < FIELD) {
            species ??= d.figure;
            assert.equal(d.figure, species, `${where}: the species changed`);
          }
        }
      }
    }
  }
  assert.ok(checks > 70000, `only ${checks} draws were checked`);
});

test("a missing or unknown verdict throws, and so do malformed counts", () => {
  const counts = { critical: 0, high: 1, medium: 2, low: 3 };
  for (const verdict of [undefined, null, "", "safe", "Safe to ship", "SAFE-TO-SHIP", 0]) {
    assert.throws(() => drawFindings({ counts, verdict, seed: "Perch" }), /verdict/, String(verdict));
  }
  assert.throws(() => drawFindings({ counts, seed: "Perch" }), /verdict/);
  for (const bad of [{ ...counts, low: -1 }, { ...counts, low: 1.5 }, { ...counts, low: undefined }, { critical: 1 }]) {
    assert.throws(() => drawFindings({ counts: bad, verdict: "do-not-ship", seed: "Perch" }), /counts/);
  }
});

test("the library: every drawing is 14 x 14 and near its band, and every band keeps two species", () => {
  for (const [species, { kind, sizes }] of Object.entries(library)) {
    assert.ok(kind === "flower" || kind === "dinosaur", `${species}: kind`);
    for (const [key, rows] of Object.entries(sizes)) {
      const where = `${species} ${key}`;
      assert.equal(rows.length, N, `${where}: rows`);
      for (const row of rows) assert.match(row, /^[.#]{14}$/, `${where}: row "${row}"`);
      const middle = Number(key);
      assert.equal(mid(middle), middle, `${where}: the key is not a band midpoint`);
      assert.ok(Math.abs(squares(rows) - middle) <= 7, `${where}: ${squares(rows)} squares, more than 7 from ${middle}`);
    }
  }
  // The sunflower's 16 to 30 drawing read as a lollipop, so that band keeps the tulip and the daisy.
  assert.equal(library.sunflower.sizes["23"], undefined);

  const species = (target) => Object.keys(library).filter((k) => library[k].sizes[target]);
  for (let n = BAND + 1; n <= FULL; n++) {
    const target = Math.min(mid(n), TOP);
    assert.ok(species(target).length >= 2, `the band of ${n} (${target}) has ${species(target).length} species`);
  }
});

// Drawings whose own square count sits away from their band's midpoint, so
// that fit() moves them by more than 7 squares for these figure sizes. This is
// measured debt in the approved drawings, not a design: the list must only
// shrink. A size not listed here that moves by more than 7 fails the test, and
// so does a listed size that no longer does (remove it from the list).
// Keyed "species midpoint" -> figure sizes.
const OVER_7 = {
  "sunflower 53": [46],
  "trex 68": [61, 62],
  "trex 83": [76, 77],
  "velociraptor 83": [89, 90],
  "trex 98": [91, 92, 93, 94, 95, 96],
  "trex 113": [106, 107, 108, 109, 110, 111],
  "trex 128": [121, 122],
};

test("fit moves a drawing by at most 7 squares from 16 to 135, and the far end is recorded", (t) => {
  const moved = (rows, m) => {
    const before = new Set();
    rows.forEach((l, y) => [...l].forEach((c, x) => c === "#" && before.add(y * N + x)));
    const after = new Set(fit(rows, m));
    assert.equal(after.size, m, "fit returns exactly m squares");
    return [...after].filter((p) => !before.has(p)).length + [...before].filter((p) => !after.has(p)).length;
  };

  const over = {};
  for (let m = BAND + 1; m <= 135; m++) {
    const target = Math.min(mid(m), TOP);
    for (const [species, { sizes }] of Object.entries(library)) {
      if (!sizes[target]) continue;
      if (moved(sizes[target], m) > 7) (over[`${species} ${target}`] ??= []).push(m);
    }
  }
  assert.deepEqual(over, OVER_7, "the sizes where fit moves a drawing by more than 7 squares changed");
  t.diagnostic(
    `fit moves more than 7 squares for: ${Object.entries(over)
      .map(([k, v]) => `${k} at ${v.join(",")}`)
      .join("; ")}`,
  );

  // Above 135 the top drawing fills out by more than 7. Craig saw this end as
  // "nearly full", so the distance is recorded and not asserted.
  const rows = [];
  for (let m = 136; m <= FULL; m += 4) {
    const per = Object.entries(library)
      .filter(([, { sizes }]) => sizes[TOP])
      .map(([species, { sizes }]) => `${species} ${moved(sizes[TOP], m)}`);
    rows.push(`${m}: ${per.join(", ")}`);
  }
  t.diagnostic(`fit distance above 135 (squares moved from the ${TOP} drawing):\n${rows.join("\n")}`);
});

// --- The leak invariant ------------------------------------------------------

const TEXT_FIELDS = ["id", "category", "dimension", "location", "issue", "impact", "evidence", "recommendedFix"];
const DIMENSIONS = [...new Set(perch.findings.map((f) => f.dimension))];

// A report built from the Perch example with n synthetic findings of the
// given severities. `salt` changes every piece of finding text, the file
// (location), the dimension and the id, and the order of findings[], and
// nothing that the figure is allowed to read. Never read a private report for
// a fixture: Perch's own findings are the only source.
function reportOf(counts, { verdict = "do-not-ship", project = "Perch", salt = 0, informational = 0 } = {}) {
  const severities = [
    ...SEVS.flatMap((s) => Array.from({ length: counts[s] }, () => s)),
    ...Array.from({ length: informational }, () => "informational"),
  ];
  const findings = severities.map((severity, i) => ({
    ...structuredClone(perch.findings[0]),
    id: `X-${salt}-${i}`,
    severity,
    dimension: DIMENSIONS[(i + salt) % DIMENSIONS.length],
    location: `src/synthetic-${salt}/file-${i * 7 + salt}.ts:${i + 1}`,
    issue: `synthetic issue ${salt}:${i} ${"x".repeat((i * 3 + salt) % 17)}`,
    impact: `impact ${salt * 31 + i}`,
    evidence: `evidence ${salt}/${i}`,
    recommendedFix: `fix ${i}-${salt}`,
    category: `category-${(i + salt) % 5}`,
  }));
  // A deterministic permutation that differs with the salt.
  const permuted = findings.map((f, i) => [f, ((i + 1) * (2 * salt + 3) * 2654435761) % 4294967291]);
  permuted.sort((a, b) => a[1] - b[1]);
  const report = structuredClone(perch);
  report.meta.project = project;
  report.verdict.level = verdict;
  report.findings = permuted.map(([f]) => f);
  return report;
}

const summaryOf = (counts, { verdict = "do-not-ship", project = "Perch", informational = 0 } = {}) => ({
  kind: "private-summary",
  slug: "x",
  project,
  projectSlug: `${project.toLowerCase()}-other-slug`,
  date: "2026-01-01",
  verdictLevel: verdict,
  bySeverity: { ...counts, informational },
});

test("figureInput returns exactly counts, verdict and seed, for each of the three shapes", () => {
  const counts = { critical: 1, high: 2, medium: 3, low: 4 };
  const shapes = {
    report: reportOf(counts, { informational: 5 }),
    summary: summaryOf(counts, { informational: 5 }),
    card: { slug: "perch-2026-08-14", project: "Perch", date: "2026-08-14", verdictLevel: "do-not-ship", bySeverity: { ...counts, informational: 5 } },
  };
  for (const [name, input] of Object.entries(shapes)) {
    const out = figureInput(input);
    assert.deepEqual(Object.keys(out).sort(), ["counts", "seed", "verdict"], name);
    assert.deepEqual(Object.keys(out.counts).sort(), [...SEVS].sort(), `${name}: counts has the four severities and no informational`);
    assert.deepEqual(out, { counts, verdict: "do-not-ship", seed: "Perch" }, name);
  }
  assert.throws(() => figureInput({}), /neither a report nor a summary/);
  assert.throws(() => figureInput(null), /not an object/);
  assert.throws(() => figureInput({ ...shapes.summary, project: "" }), /project name/);
  assert.throws(() => figureInput({ ...shapes.summary, verdictLevel: undefined }), /verdict/);
  assert.throws(() => figureInput({ ...shapes.report, verdict: {} }), /verdict/);
  const odd = reportOf(counts);
  odd.findings[0].severity = "urgent";
  assert.throws(() => figureInput(odd), /severity/);
});

test("the figure's squares plus its undrawn count equal the report's total, for each of the three shapes", () => {
  for (const informational of [0, 1, 12]) {
    const counts = { critical: 0, high: 2, medium: 10, low: 61 };
    const shapes = {
      report: reportOf(counts, { informational }),
      summary: summaryOf(counts, { informational }),
      card: { slug: "p-2026-08-14", project: "Perch", date: "2026-08-14", verdictLevel: "safe-to-ship", bySeverity: { ...counts, informational } },
    };
    for (const [name, input] of Object.entries(shapes)) {
      const drawn = drawFindings(figureInput(input)).total;
      const total = SEVS.reduce((n, s) => n + counts[s], 0) + informational;
      assert.equal(drawn + undrawnCount(input), total, `${name}, ${informational} informational`);
    }
  }
  // A summary with no informational key, or a bad value, reads as none undrawn.
  assert.equal(undrawnCount({ bySeverity: { critical: 0, high: 0, medium: 0, low: 1 } }), 0);
  assert.equal(undrawnCount({ bySeverity: { informational: -3 } }), 0);
});

test("the leak invariant: only the counts, the verdict and the project name shape the figure", () => {
  const sizes = [0, 1, 7, 14, 15, 16, 22, 23, 40, 61, 75, 90, 106, 120, 121, 122, 150, 196, 197, 250];
  let compared = 0;
  for (const n of sizes) {
    for (const w of MIXES) {
      for (const verdict of VERDICTS) {
        for (const project of ["Perch", "Foundry", "Trace", "build-7"]) {
          const counts = mix(n, w);
          const a = reportOf(counts, { verdict, project, salt: 1, informational: 2 });
          const b = reportOf(counts, { verdict, project, salt: 2, informational: 0 });
          // Every finding's text, file, dimension and id differ, and findings[] is permuted.
          assert.notDeepEqual(a.findings.map((f) => f.id), b.findings.map((f) => f.id));
          if (n > 1) assert.notDeepEqual(a.findings.map((f) => f.issue), b.findings.map((f) => f.issue));
          const fa = drawFindings(figureInput(a));
          const fb = drawFindings(figureInput(b));
          const where = `n=${n} ${verdict} ${project} ${w}`;
          assert.deepEqual(fa, fb, `${where}: two reports with the same counts, verdict and project`);
          // A report and a summary with the same counts, verdict and project.
          assert.deepEqual(drawFindings(figureInput(summaryOf(counts, { verdict, project, informational: 9 }))), fa, `${where}: report vs summary`);
          compared++;
        }
      }
    }
  }
  assert.ok(compared > 700);

  // The project's name is the one seed: another name must be able to draw
  // another species, or the test above could not see a seed taken from text.
  const counts = mix(60, MIXES[0]);
  const species = new Set(SEEDS.map((seed) => drawFindings({ counts, verdict: "do-not-ship", seed }).figure));
  assert.ok(species.size >= 2, "the seed picks among species");
});
