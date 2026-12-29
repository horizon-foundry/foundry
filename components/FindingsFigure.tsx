import { Verdict } from "@/components/Verdict";
import {
  FIELD,
  SEVS,
  drawFindings,
  type FigureInput,
} from "@/lib/findings-figure.mjs";

// The findings, drawn: one square per finding in a 14 x 14 grid, with the
// verdict above it (lib/findings-figure.mjs owns the drawing; DESIGN.md,
// Components, owns the rules). Spread the result of figureInput():
//   <FindingsFigure size="md" {...figureInput(report)} />
// `verdict` comes from that input and is required by type, so a surface
// cannot show the figure without its verdict. The figure sits on Ink and only
// there: the wrapper states the ground itself, and the verdict's hue is text.

export type FindingsFigureProps = FigureInput & {
  // The square's size: sm 6px (a card), md 8px (a frame), lg 11px (a report).
  size: "sm" | "md" | "lg";
  // The informational findings the figure leaves out (undrawnCount()). When
  // there are any, the caption carries a note that says why its count is
  // below the report's total.
  undrawn?: number;
};

// The module names a drawing by its key. The caption names it for a reader.
const SPECIES: Record<string, string> = {
  trex: "T. rex",
  ankylosaurus: "ankylosaurus",
  brontosaurus: "brontosaurus",
  pteranodon: "pteranodon",
  stegosaurus: "stegosaurus",
  velociraptor: "velociraptor",
  tulip: "tulip",
  daisy: "daisy",
  sunflower: "sunflower",
  "thumbs up": "thumbs up",
  sprout: "sprout",
  plant: "plant",
};
const FIELD_SUFFIX = " on a field of lows";

const withArticle = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
const findings = (n: number) => `${n} ${n === 1 ? "finding" : "findings"}`;

// "120 findings, a brontosaurus". From 121 the lows are a field and the
// figure sits on it; above 196 the square is full, so the count here is the
// only place the true number lives.
function caption(figure: string, total: number, warm: number) {
  // A build with no findings and no safe verdict draws no squares (a sprout
  // with none), so the caption names no picture.
  if (total === 0 && figure !== "thumbs up") return findings(0);
  if (total < FIELD) {
    return `${findings(total)}, ${withArticle(SPECIES[figure] ?? figure)}`;
  }
  if (warm === 0) return `${findings(total)}, a field of lows`;
  const species = figure.slice(0, -FIELD_SUFFIX.length);
  return `${findings(total)}, ${withArticle(SPECIES[species] ?? species)}${FIELD_SUFFIX}`;
}

// The accessible name: the count and the severities that have findings, and
// never the species. "120 findings: 4 high, 28 medium, 88 low".
function label(counts: FigureInput["counts"], total: number) {
  const parts = SEVS.filter((s) => counts[s] > 0).map((s) => `${counts[s]} ${s}`);
  return parts.length ? `${findings(total)}: ${parts.join(", ")}` : findings(total);
}

// Why the figure's count is below the report's. A reader compares the two
// numbers, so the gap gets a reason and never a silent mismatch.
export function undrawnNote(undrawn: number) {
  const these = undrawn === 1 ? "The 1 informational finding is" : `The ${undrawn} informational findings are`;
  return `One square per finding rated low or above. ${these} in the report's total but not drawn.`;
}

export function FindingsFigure({ counts, verdict, seed, size, undrawn = 0 }: FindingsFigureProps) {
  const { cells, figure, total } = drawFindings({ counts, verdict, seed });
  const warm = counts.critical + counts.high + counts.medium;
  return (
    <div className={`ff ff-${size}`} data-ground="ink">
      <Verdict level={verdict} />
      <div className="ff-grid" role="img" aria-label={label(counts, total)}>
        {cells.map((cell, i) => (
          <i
            key={i}
            className={cell === null ? "c" : `c ${cell === "base" ? "c-safe" : `s-${cell}`}`}
            aria-hidden="true"
          />
        ))}
      </div>
      <div className="ff-foot">
        {/* The grid's name already gives the count; the species carries no meaning. */}
        <span className="ff-cap" aria-hidden="true">
          {caption(figure, total, warm)}
        </span>
        {undrawn > 0 && (
          // A button, so a tap or a Tab shows the note as well as a hover.
          <button type="button" className="ff-info" aria-label={undrawnNote(undrawn)}>
            <span aria-hidden="true">i</span>
            <span className="ff-tip" role="tooltip" aria-hidden="true">
              {undrawnNote(undrawn)}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
