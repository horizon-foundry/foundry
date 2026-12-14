"use client";

import type { AuditReport, FindingKind, Severity } from "@/lib/report-types";
import { SEV_SHORT } from "@/lib/report-types";

// The scorecard is a jump table into the report, not a static readout: every
// non-zero count scrolls to the detail it summarizes. The grid has one row per
// kind (risks drive the verdict, improvements never block it) and one column
// per severity, so the colour of a number never suggests a block it does not
// carry: only the risks row wears the severity hues. Clicking a cell finds the
// first finding of that kind and severity, opens any collapsed group around it
// (the folded low/informational disclosure), and scrolls to it. A row label
// jumps to its section. Counts with no detail (a zero, or the verification
// tallies) are inert.

const SEV_TEXT: Record<Severity, string> = {
  critical: "text-critical",
  high: "text-high",
  medium: "text-medium",
  low: "text-low",
  informational: "text-informational",
};
const ORDER: Severity[] = [
  "critical",
  "high",
  "medium",
  "low",
  "informational",
];

function scrollToEl(el: Element | null) {
  if (!el) return;
  // Open every collapsed <details> ancestor so the target is on screen.
  let node: Element | null = el.parentElement;
  while (node) {
    if (node instanceof HTMLDetailsElement) node.open = true;
    node = node.parentElement;
  }
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

export type ByKindSeverity = Record<FindingKind, Record<Severity, number>>;

const KIND_LABEL: Record<FindingKind, string> = {
  risk: "Risks",
  improvement: "Improvements",
};
const KIND_SECTION: Record<FindingKind, string> = {
  risk: "risks",
  improvement: "improvements",
};
const KINDS: FindingKind[] = ["risk", "improvement"];

const sum = (o: Record<Severity, number>) =>
  ORDER.reduce((a, sev) => a + o[sev], 0);

function SevLabel({ sev }: { sev: Severity }) {
  const short = SEV_SHORT[sev];
  return short ? (
    <>
      <span aria-hidden="true">{short}</span>
      <span className="sr-only select-none">{sev}</span>
    </>
  ) : (
    <>{sev}</>
  );
}

export function ReportScorecard({
  byKindSeverity,
  bySeverity,
  riskCount,
  improvementCount,
  verification,
  inert = false,
}: {
  // The risk and improvement counts per severity. Null for an audit summary
  // written before it recorded the split: the scorecard then shows the one
  // severity row it always did (bySeverity) and keeps the two kind totals in
  // the line below, because nothing else would say them.
  byKindSeverity: ByKindSeverity | null;
  bySeverity?: AuditReport["stats"]["bySeverity"];
  riskCount?: number;
  improvementCount?: number;
  verification: AuditReport["stats"]["verification"];
  // A scorecard with no report under it (an audit summary) has nothing to jump
  // to, so its counts are plain text, not buttons that do nothing.
  inert?: boolean;
}) {
  const goCell = (kind: FindingKind, sev: Severity) => {
    scrollToEl(
      document.querySelector(`[data-kind="${kind}"][data-severity="${sev}"]`),
    );
  };
  const goSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const legacy = byKindSeverity === null;
  const risks = legacy ? (riskCount ?? 0) : sum(byKindSeverity.risk);
  const improvements = legacy
    ? (improvementCount ?? 0)
    : sum(byKindSeverity.improvement);

  return (
    <>
      {/* The grid opts out of the report's inherited break-word: every label
          here is a fixed short token, and splitting one ("MEDIU/M" at 320) is
          worse than its sub-pixel overhang. */}
      <table className="rp-score">
        <caption className="sr-only">
          Findings by kind and severity. Risks decide the verdict;
          improvements never block it.
        </caption>
        <colgroup>
          {!legacy && <col className="rp-score-lab" />}
          {ORDER.map((sev) => (
            <col key={sev} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {!legacy && (
              <td>
                <span className="sr-only">Kind</span>
              </td>
            )}
            {ORDER.map((sev) => (
              <th key={sev} scope="col" className="rp-k">
                <SevLabel sev={sev} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {legacy ? (
            <tr>
              {ORDER.map((sev) => (
                <td key={sev} className="rp-score-td">
                  <ScoreCell
                    n={bySeverity?.[sev] ?? 0}
                    className={SEV_TEXT[sev]}
                    onGo={() =>
                      scrollToEl(
                        document.querySelector(`[data-severity="${sev}"]`),
                      )
                    }
                    inert={inert}
                  />
                </td>
              ))}
            </tr>
          ) : (
            KINDS.map((kind) => {
              const row = byKindSeverity[kind];
              const total = sum(row);
              const label = (
                <>
                  <span>{KIND_LABEL[kind]}</span>
                  <span className="rp-score-tot">{total}</span>
                </>
              );
              return (
                <tr key={kind} className={`rp-score-row rp-score-${kind}`}>
                  <th scope="row" className="rp-score-rh">
                    {inert || total === 0 ? (
                      <span className="rp-score-rl">{label}</span>
                    ) : (
                      <button
                        type="button"
                        className="rp-score-rl"
                        onClick={() => goSection(KIND_SECTION[kind])}
                      >
                        {label}
                      </button>
                    )}
                  </th>
                  {ORDER.map((sev) => (
                    <td key={sev} className="rp-score-td">
                      <ScoreCell
                        n={row[sev]}
                        className={kind === "risk" ? SEV_TEXT[sev] : ""}
                        onGo={() => goCell(kind, sev)}
                        inert={inert}
                      />
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
      <div className="rp-tally">
        {legacy && (
          <>
            <span>
              {risks} {risks === 1 ? "risk" : "risks"}
            </span>
            {improvements > 0 && <span>{improvements} improvements</span>}
          </>
        )}
        <span>{verification.confirmed} verified</span>
        {verification.downgraded > 0 && (
          <span>{verification.downgraded} downgraded</span>
        )}
      </div>
    </>
  );
}

// One count. A zero, or any count in an inert scorecard, is plain text; the
// rest is a button that jumps to the first finding behind it.
function ScoreCell({
  n,
  className,
  onGo,
  inert,
}: {
  n: number;
  className: string;
  onGo: () => void;
  inert: boolean;
}) {
  const num = (
    <span
      className={`rp-score-n ${className}`}
      data-zero={n === 0 ? "" : undefined}
    >
      {n}
    </span>
  );
  return inert || n === 0 ? (
    <div className="rp-score-cell">{num}</div>
  ) : (
    <button type="button" onClick={onGo} className="rp-score-cell">
      {num}
    </button>
  );
}
