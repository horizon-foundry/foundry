// The brand gates must FAIL on the identity this site retired and pass on the
// one it ships. A gate that is only ever run against a clean tree proves
// nothing about that, so each rule is fed the old identity here, by every
// path it could take, and then the new one.
//
// Run by `make validate` (node --test). No fixture file: the old identity is
// written inline, and the retired marks' geometry is imported from the one
// module allowed to carry it.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RETIRED_MARKS,
  retiredMarkHits,
  archivoHits,
  amberMisuseInCss,
  amberMisuseInMarkup,
  amberFills,
  strayAmberFills,
} from "../lib/brand-rules.mjs";
import { buildCellMark, cellMarkShapes, AMBER } from "../../lib/cell-mark.mjs";

const MARK_BAR = "M81 40H116L99.5 62H81Z";
const MARK_BODY = "M0 0H24V40H58V0H128L111.5 22H82V100H58V40L41.5 62H24V100H0Z";
const UNIT_BAR = "M0 0H34L17.5 22H0Z";

test("every retired mark is caught by its path and by its viewBox alone", () => {
  assert.equal(RETIRED_MARKS.length, 3);
  for (const mark of RETIRED_MARKS) {
    for (const literal of mark.literals) {
      assert.deepEqual(
        retiredMarkHits(`<svg viewBox="x"><path d="${literal} L1 1 Z"/></svg>`),
        [mark.name],
        `${mark.name} got past as ${literal}`,
      );
    }
  }
});

test("the HF mark, the unit bar and the favicon are not a retired mark", () => {
  const page = `<svg viewBox="0 0 128 100"><path d="${MARK_BAR}" fill="#D99A2E"></path><path d="${MARK_BODY}" fill="var(--color-bone)"></path></svg><svg viewBox="0 0 34 22"><path d="${UNIT_BAR}"/></svg>`;
  assert.deepEqual(retiredMarkHits(page), []);
});

test("the retired display face is caught in a stylesheet, a font file name and a page", () => {
  for (const text of [
    "@font-face{font-family:Archivo Black;src:url(x.woff2)}",
    ".archivo_black_abc123-module__variable{--font-archivo:'Archivo Black'}",
    "media/archivo-black-latin-400.woff2",
    "<p>ARCHIVO BLACK</p>",
  ]) {
    assert.deepEqual(archivoHits(text), ["Archivo"], text);
  }
  assert.deepEqual(archivoHits("@font-face{font-family:zalando;src:url(x.woff2)}"), []);
});

test("amber as anything but a fill fails in a stylesheet, by every route", () => {
  const routes = {
    "type, by the old token": ".text-command{color:var(--color-command)}",
    "type, by the parent's token": ".x{color:var(--color-amber)}",
    "type, by the hex": ".x{color:#D99A2E}",
    "type, behind a variant": ".hover\\:text-command:hover{color:var(--color-command)}",
    "type, mixed toward white": "a:hover .text-command{color:color-mix(in srgb,var(--color-command) 82%,white)}",
    "a border": ".border-command{border-color:var(--color-command)}",
    "one side of a border": ".tab{border-bottom-color:var(--color-command)}",
    "a border shorthand": ".x{border:1px solid #d99a2e}",
    "an outline": ":focus-visible{outline:2px solid var(--color-command)}",
    "an outline color": ".x{outline-color:var(--color-command)}",
    "a text decoration": ".x{text-decoration-color:var(--color-amber)}",
    "a caret": "input{caret-color:#d99a2e}",
    "a stroke": "path{stroke:var(--color-amber)}",
    "a glow": ".x{box-shadow:0 0 14px #d99a2e}",
    "a text shadow": ".x{text-shadow:0 0 14px var(--color-command)}",
    "a wash": ".x{background-color:color-mix(in oklab,var(--color-command) 12%,transparent)}",
    "a gradient stop": ".x{background:linear-gradient(#d99a2e,transparent)}",
    "an alias": ".x{--hue:var(--color-amber)}",
    "a Tailwind ring alias": ".ring-command{--tw-ring-color:var(--color-command)}",
    "inside a media query": "@media (width>=40rem){.sm\\:text-command{color:var(--color-command)}}",
  };
  for (const [name, css] of Object.entries(routes)) {
    assert.equal(amberMisuseInCss(css).length, 1, `amber as ${name} got past: ${css}`);
  }
});

test("a stylesheet's failure names the selector", () => {
  assert.deepEqual(amberMisuseInCss(".a{color:red}.skill-cmd{color:var(--color-command)}"), [
    ".skill-cmd { color: var(--color-command) }",
  ]);
});

test("amber as a fill, the two token definitions and comments pass in a stylesheet", () => {
  const css = `
    @theme { --color-command: #d99a2e; --color-amber: #d99a2e; }
    /* amber is never text: color: var(--color-command) */
    .bar { background: var(--color-amber); }
    .bar-2 { background-color: #D99A2E !important; }
    svg .unit { fill: var(--color-amber); }
    .tab:hover { color: var(--fg); }
  `;
  assert.deepEqual(amberMisuseInCss(css), []);
});

test("amber as anything but a fill fails in markup and script, by every route", () => {
  const routes = {
    "the old command utility": '<code class="font-mono text-command">/production-audit</code>',
    "the utility under the parent's name": '<p class="text-amber">x</p>',
    "behind a hover variant": 'className:"border-line hover:border-command"',
    "one border side": '<div class="border-b-command">',
    "a decoration": '<a class="underline decoration-amber">',
    "a ring": '<button class="ring-command">',
    "a gradient stop": '<div class="from-amber to-transparent">',
    "an inline style": '<span style="color:#d99a2e">x</span>',
    "a style object": 'style:{borderColor:"#D99A2E"}',
    "a console style string": 'const label="color:#d99a2e;font-weight:600"',
    "an inline variable": '<span style="outline-color:var(--color-command)">',
    "an svg stroke": '<path d="M0 0" stroke="#D99A2E"/>',
  };
  for (const [name, text] of Object.entries(routes)) {
    assert.ok(amberMisuseInMarkup(text).length > 0, `amber as ${name} got past: ${text}`);
  }
});

test("the shipped markup passes: an amber fill, a filled bar, Bone commands", () => {
  const ok = [
    `<path d="${MARK_BAR}" fill="#D99A2E"></path>`,
    'const FILL={slate:"var(--color-slate)",amber:"#D99A2E"}',
    '<span class="cmd">/production-audit</span>',
    '<span class="bg-amber"></span>',
    '<div style="background-color:#D99A2E"></div>',
    "Amber only ever fills a bar. Never text, a border or a wash.",
    'UnitBar fill="amber" className="cmd-field-bar"',
  ];
  for (const text of ok) assert.deepEqual(amberMisuseInMarkup(text), [], text);
});

test("an amber fill is listed with the path it fills, so the caller can hold it to a bar", () => {
  const html = `<svg><path d="${MARK_BAR}" fill="#D99A2E"></path><path d="${MARK_BODY}" fill="var(--color-bone)"></path></svg><svg><path d="${UNIT_BAR}" fill="#D99A2E"></path></svg><rect width="9" fill="#d99a2e"></rect><path fill="#D99A2E" d="M0 0H9V9Z"></path>`;
  assert.deepEqual(amberFills(html), [MARK_BAR, UNIT_BAR, "", "M0 0H9V9Z"]);
});

// The cell mark (lib/cell-mark.mjs) is the one place amber fills more than the
// mark's bar and the unit bar: 12 shapes, 9 whole cells and 3 half cells. The
// invariant is that amber is accepted nowhere except the mark's bar, the unit
// bar and those generated shapes, whole. Amber can reach the site by four
// paths, and each is held below or named as held elsewhere:
//
//   * built HTML (scripts/check-built-mark.mjs, `strayAmberFills`): the tests
//     here. The fixture's form was checked against a real build: a CellMark on
//     /readiness passed the gate, and the same page failed it before the rule
//     was widened;
//   * source markup (scripts/check-brand-assets.mjs, `amberMisuseInMarkup`):
//     the cell mark does not widen it, tested below;
//   * CSS (both gates, `amberMisuseInCss`): the cell mark does not widen it,
//     tested below;
//   * an SVG file under scripts/og/: scripts/test/cell-mark.test.mjs holds the
//     two committed files byte for byte to the generator. NO brand gate reads
//     amber fills in a scripts/og/ SVG, so a new SVG there with stray amber is
//     not caught by anything.
const BARS = new Set([MARK_BAR, UNIT_BAR]);
const BODY = "var(--color-bone)";
const CELLS = cellMarkShapes(buildCellMark());
const BAR_CELLS = CELLS.filter((s) => s.fill === "bar");

// The mark as components/brand/CellMark.tsx emits it, from the generator.
function cellMarkHtml({ body = BODY, shapes = CELLS, viewBox = "0 0 174 130", svgAttrs = "" } = {}) {
  const inner = shapes
    .map((s) => {
      const fill = s.fill === "bar" ? AMBER : body;
      return s.kind === "rect"
        ? `<rect x="${s.x}" y="${s.y}" width="${s.size}" height="${s.size}" fill="${fill}"></rect>`
        : `<path d="${s.d}" fill="${fill}"></path>`;
    })
    .join("");
  return `<svg viewBox="${viewBox}"${svgAttrs} style="width:128px;height:96px" aria-hidden="true" focusable="false">${inner}</svg>`;
}
const stray = (html) => strayAmberFills(html, BARS);

test("the cell mark has 12 amber shapes: 9 whole cells and 3 half cells", () => {
  assert.equal(BAR_CELLS.length, 12);
  assert.equal(BAR_CELLS.filter((s) => s.kind === "rect").length, 9);
  assert.equal(BAR_CELLS.filter((s) => s.kind === "tri").length, 3);
});

test("the cell mark as generated passes, on a dark ground and on a light one", () => {
  assert.deepEqual(stray(cellMarkHtml()), []);
  assert.deepEqual(stray(cellMarkHtml({ body: "var(--color-ink)" })), []);
});

test("the cell mark passes beside the drawn mark and the unit bar, and they still pass", () => {
  const page = `<svg><path d="${MARK_BAR}" fill="#D99A2E"></path></svg>${cellMarkHtml()}<svg><path d="${UNIT_BAR}" fill="#D99A2E"></path></svg>${cellMarkHtml({ body: "var(--color-ink)" })}`;
  assert.deepEqual(stray(page), []);
});

test("the rule is only widened for the cell mark: every other amber fill still fails", () => {
  const routes = {
    "a lone amber square": '<rect width="9" height="9" fill="#D99A2E"></rect>',
    "an amber path that is not a bar": '<path d="M0 0H9V9Z" fill="#D99A2E"></path>',
    "a div": '<div fill="#D99A2E"></div>',
    "an amber mark body": `<path d="${MARK_BODY}" fill="#D99A2E"></path>`,
  };
  for (const [name, html] of Object.entries(routes)) {
    assert.equal(stray(html).length, 1, `amber as ${name} got past: ${html}`);
  }
});

test("one extra amber cell outside the bar fails, beside the mark and inside it", () => {
  const extra = '<rect x="0" y="0" width="9" height="9" fill="#D99A2E"></rect>';
  assert.deepEqual(stray(cellMarkHtml() + extra), [""], "beside the mark");
  const inside = cellMarkHtml().replace("</svg>", `${extra}</svg>`);
  assert.equal(stray(inside).length, 13, "inside the mark's own svg: all 12 bar shapes and the extra are strays");
});

test("an amber cell-sized square at a position that is not one of the 12 fails", () => {
  for (const [x, y] of [[0, 55], [154, 55], [110, 44], [111, 55], [165, 66]]) {
    const html = cellMarkHtml().replace(
      '<rect x="110" y="55" width="9" height="9" fill="#D99A2E"></rect>',
      `<rect x="${x}" y="${y}" width="9" height="9" fill="#D99A2E"></rect>`,
    );
    assert.notEqual(html, cellMarkHtml(), "the fixture should have moved one bar cell");
    assert.ok(stray(html).length > 0, `a bar cell moved to ${x},${y} got past`);
  }
  assert.ok(
    stray('<rect x="110" y="55" width="9" height="9" fill="#D99A2E"></rect>').length > 0,
    "a lone square at a bar position, in no cell mark",
  );
});

test("an amber half cell facing the wrong way fails", () => {
  const good = BAR_CELLS.find((s) => s.kind === "tri");
  const [, x, y] = good.d.match(/^M(\d+) (\d+)H/).map(Number);
  assert.equal(good.d, `M${x} ${y}H${x + 9}L${x} ${y + 9}Z`, "a half cell keeps its top-left corner");
  const flips = [
    `M${x} ${y}H${x + 9}L${x + 9} ${y + 9}Z`, // keeps the top-right corner
    `M${x + 9} ${y}L${x} ${y + 9}H${x + 9}Z`, // keeps the bottom-right corner
    `M${x} ${y}L${x} ${y + 9}H${x + 9}Z`, // keeps the bottom-left corner
    `M${x} ${y}H${x + 9}L${x} ${y + 9}`, // the right triangle, left open
  ];
  for (const d of flips) {
    const html = cellMarkHtml().replace(`d="${good.d}"`, `d="${d}"`);
    assert.notEqual(html, cellMarkHtml());
    assert.ok(stray(html).length > 0, `a half cell drawn as ${d} got past`);
  }
});

test("a bar cell copied into another svg, or the bar cropped out of the mark, fails", () => {
  assert.equal(stray(cellMarkHtml({ shapes: BAR_CELLS })).length, 12, "the bar alone, in the mark's own viewBox");
  assert.equal(stray(cellMarkHtml({ viewBox: "0 0 128 100" })).length, 12, "the whole drawing under another viewBox");
  const oneCell = '<svg viewBox="0 0 9 9"><rect x="110" y="55" width="9" height="9" fill="#D99A2E"></rect></svg>';
  assert.equal(stray(oneCell).length, 1);
});

test("a cell mark missing a shape, recolored, reordered or carrying extra markup fails", () => {
  const drop = (s) => cellMarkHtml({ shapes: CELLS.filter((c) => c !== s) });
  assert.ok(stray(drop(BAR_CELLS[0])).length > 0, "a bar cell missing");
  assert.ok(stray(drop(CELLS.find((s) => s.fill === "body"))).length > 0, "a body cell missing");
  assert.ok(stray(cellMarkHtml().replaceAll(BODY, "#E8ECF0")).length > 0, "a body in a literal, not a token");
  assert.ok(stray(cellMarkHtml().replaceAll(BODY, "#D99A2E")).length > 0, "the body in amber");
  assert.ok(stray(cellMarkHtml({ svgAttrs: ' fill="#D99A2E"' })).length > 0, "amber on the svg itself");
  assert.ok(stray(cellMarkHtml({ shapes: [...CELLS].reverse() })).length > 0, "the shapes in another order");
  assert.ok(stray(cellMarkHtml().replace("</svg>", '<circle r="3"></circle></svg>')).length > 0, "a foreign element inside");
  assert.ok(
    stray(cellMarkHtml().replace('height="9" fill="#D99A2E"', 'height="9" stroke="x" fill="#D99A2E"')).length > 0,
    "an extra attribute",
  );
});

test("the cell mark does not widen the markup or stylesheet rules", () => {
  // Its markup carries the amber hex as a fill and nothing the rules read.
  assert.deepEqual(amberMisuseInMarkup(cellMarkHtml()), []);
  // Amber on a cell as anything but a fill still fails, by every route.
  const markup = [
    `<rect x="110" y="55" width="9" height="9" stroke="${AMBER}"/>`,
    '<rect class="stroke-amber"/>',
    '<rect class="border-command"/>',
    '<rect style="outline-color:#D99A2E"/>',
  ];
  for (const text of markup) assert.ok(amberMisuseInMarkup(text).length > 0, text);
  assert.deepEqual(amberMisuseInCss("svg rect.bar { fill: #D99A2E; }"), []);
  for (const css of [
    "svg rect.bar { stroke: #D99A2E; }",
    "svg rect.bar { color: var(--color-amber); }",
    ".cell { box-shadow: 0 0 6px #D99A2E; }",
  ]) {
    assert.equal(amberMisuseInCss(css).length, 1, css);
  }
});
