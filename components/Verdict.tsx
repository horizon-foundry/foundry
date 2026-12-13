import { VERDICT_LABEL, type VerdictLevel } from "@/lib/report-types";

const VERDICT_TEXT: Record<VerdictLevel, string> = {
  "safe-to-ship": "text-verdict-safe",
  "ship-with-known-risks": "text-verdict-risk",
  "do-not-ship": "text-verdict-noship",
};
// The cell beside a verdict, filled with the same hue.
const VERDICT_FILL: Record<VerdictLevel, string> = {
  "safe-to-ship": "bg-verdict-safe",
  "ship-with-known-risks": "bg-verdict-risk",
  "do-not-ship": "bg-verdict-noship",
};

// A verdict named in its hue: the cell, then the words. On Ink only.
export function Verdict({ level }: { level: VerdictLevel }) {
  return (
    <span className={`rp-sev ${VERDICT_TEXT[level]}`}>
      <i className={`c ${VERDICT_FILL[level]}`} aria-hidden="true" />
      {VERDICT_LABEL[level]}
    </span>
  );
}
