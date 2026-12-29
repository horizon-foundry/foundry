import Link from "next/link";
import type { ReactNode } from "react";
import type { AuditSummary, Dimension, Severity } from "@/lib/report-types";
import {
  DIMENSION_LABEL,
  SEVERITY_ORDER,
  SHIP_GATE_LABEL,
  SHIP_GATE_STATUS_LABEL,
  SHIP_GATE_STATUS_COLOR,
} from "@/lib/report-types";
import { VerdictStamp } from "./report-ui";
import { ReportScorecard } from "./ReportScorecard";
import { FindingsFigure } from "@/components/FindingsFigure";
import { figureInput, undrawnCount } from "@/lib/findings-figure.mjs";
import { Block } from "./ReportView";

// The page for an audit whose full report stays private: the same instrument
// as ReportView (the head on Slate, the sheet, the scorecard, the gates), fed
// by numbers and closed-set values only. No finding, its location or its fix
// is in a summary, so none can appear here (lib/summaries.ts,
// scripts/summarize-report.mjs).

// The one home of the claim about who holds a report. A run writes the report
// to the project's tmp/ folder, and the skills upload it nowhere. Foundry holds
// a report only when its owner sends it (the gated /reports route,
// skills/production-audit/SKILL.md), and a report goes public only when its
// owner chooses. It says nothing about the code or the report's text passing
// through the model API, which every Claude Code session does.
export function ReportStaysWithOwner() {
  return (
    <>
      A run of <span className="cmd">/production-audit</span> writes its report
      to your project&apos;s <span className="cmd">tmp/</span> folder, and the
      skills upload it nowhere. Foundry sees a report only if you send it, and
      a report is published only when its owner chooses to, as Foundry&apos;s
      own audit is.
    </>
  );
}

const NUMBER_WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const word = (n: number) => NUMBER_WORD[n] ?? String(n);

// One line for the sheet, built from the counts alone. Nothing here can carry
// report prose, because a summary holds none.
function posture(s: AuditSummary): string | undefined {
  const { critical, high } = s.bySeverity;
  const parts = [
    critical > 0 ? `${word(critical)} critical` : null,
    high > 0 ? `${word(high)} high` : null,
  ].filter((p): p is string => p !== null);
  if (parts.length === 0) return undefined;
  const found = `the audit found ${parts.join(" and ")} ${
    critical + high === 1 ? "finding" : "findings"
  }.`;
  return s.verdictLevel === "do-not-ship"
    ? `Not ready: ${found}`
    : `${found[0].toUpperCase()}${found.slice(1)}`;
}

// 9800000 -> "about 9.8M". The count is rounded, so it says "about".
function approxTokens(n: number): string {
  if (n >= 1_000_000) return `about ${String(Math.round(n / 100_000) / 10)}M`;
  if (n >= 1_000) return `about ${Math.round(n / 1_000)}K`;
  return String(n);
}

// What each summary says about the product it covers. Trace is the one so far,
// and it is the maintainer's own: the page says so, so it never reads as an
// independent customer. A summary of anyone else's product needs its own line.
const PRODUCT_LINE: Record<string, string> = {
  trace: "a plan-review product that Foundry's maintainer is building",
};
const DEFAULT_PRODUCT_LINE = "a product that Foundry's maintainer is building";

function Pairs({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="rp-pairs">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const SEVERITY_HEAD: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  informational: "Info",
};
const SEVERITY_TEXT: Record<Severity, string> = {
  critical: "text-critical",
  high: "text-high",
  medium: "text-medium",
  low: "text-low",
  informational: "text-informational",
};

// One row per dimension that produced a finding, the dimension with the most
// severe findings first, then by total. A count is mono; a non-zero count takes
// its severity's hue as type, and a zero is faint.
function SeverityTable({ summary }: { summary: AuditSummary }) {
  const rows = (Object.keys(summary.bySeverityDimension) as Dimension[])
    .map((d) => {
      const counts = summary.bySeverityDimension[d];
      const total = SEVERITY_ORDER.reduce((a, sev) => a + counts[sev], 0);
      return { d, counts, total };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => {
      for (const sev of SEVERITY_ORDER) {
        if (a.counts[sev] !== b.counts[sev]) return b.counts[sev] - a.counts[sev];
      }
      return b.total - a.total;
    });
  return (
    <table className="rp-matrix">
      <caption className="sr-only">
        Findings by dimension and severity
      </caption>
      <thead>
        <tr>
          <th scope="col">Dimension</th>
          {SEVERITY_ORDER.map((sev) => (
            <th key={sev} scope="col">
              {SEVERITY_HEAD[sev]}
            </th>
          ))}
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ d, counts, total }) => (
          <tr key={d}>
            <th scope="row">{DIMENSION_LABEL[d]}</th>
            {SEVERITY_ORDER.map((sev) => (
              <td
                key={sev}
                className={counts[sev] > 0 ? SEVERITY_TEXT[sev] : "rp-zero"}
              >
                {counts[sev]}
              </td>
            ))}
            <td>{total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function AuditSummaryView({
  summary,
  back,
  selfAuditSlug,
}: {
  summary: AuditSummary;
  back?: ReactNode;
  // The published self-audit, offered as the full report to read. Null hides
  // the link rather than pointing it somewhere that does not exist.
  selfAuditSlug: string | null;
}) {
  const { project, bySeverity, byKind, verification, run, followUps, sweeps } =
    summary;
  const productLine = PRODUCT_LINE[summary.projectSlug] ?? DEFAULT_PRODUCT_LINE;

  return (
    <article className="rp ph-no-capture">
      <header className="rp-head" data-ground="slate">
        <div className="wrap rp-head-grid">
          <div className="rp-ident">
            {back && <p className="rp-back">{back}</p>}
            <h1 className="d-h2">{project}</h1>
            <p className="rp-facts">
              <span>audited {summary.date}</span>
              <span>{summary.loc.toLocaleString()} loc</span>
              <span>
                {summary.dimensionsAssessed} dimensions ·{" "}
                {summary.runtimePass ? "static + runtime" : "static only"}
              </span>
            </p>
            <p className="rp-note">
              <strong>A real product, a private report.</strong> {project} is{" "}
              {productLine}. Its repository is private, so its full report is
              private too. This page shows what the audit concluded, and none
              of what it found.
            </p>
          </div>
          <VerdictStamp
            ticks
            head={<span>Audit summary · {summary.date}</span>}
            level={summary.verdictLevel}
            posture={posture(summary)}
            assessedScope={
              summary.runtimePass ? "static-plus-runtime" : "static"
            }
          />
        </div>
      </header>

      <div className="wrap rp-body">
        <section className="rp-block rp-block-score">
          <div className="rp-sc">
            <h2 className="sr-only">Scorecard</h2>
            <ReportScorecard
              inert
              byKindSeverity={summary.bySeverityKind ?? null}
              bySeverity={bySeverity}
              riskCount={byKind.risk}
              improvementCount={byKind.improvement}
              verification={verification}
            />
          </div>
          <div className="rp-fig">
            <FindingsFigure size="lg" {...figureInput(summary)} undrawn={undrawnCount(summary)} />
          </div>
          {summary.gates.length > 0 && (
            <div className="rp-gt">
              <p className="rp-k">Ship gates</p>
              <p className="rp-gates">
                {summary.gates.map((g) => (
                  <span key={g.gate}>
                    {SHIP_GATE_LABEL[g.gate]}{" "}
                    <b className={SHIP_GATE_STATUS_COLOR[g.status]}>
                      {SHIP_GATE_STATUS_LABEL[g.status]}
                    </b>
                  </span>
                ))}
              </p>
            </div>
          )}
        </section>

        <Block
          label="Findings by dimension"
          intro="How many findings each dimension produced, and how severe."
        >
          <SeverityTable summary={summary} />
        </Block>

        <Block
          label="What the audit left open"
          intro="The full report holds each of these. This page holds only how many."
        >
          <Pairs
            rows={[
              { label: "Quick wins", value: followUps.quickWins },
              {
                label: "Steps in the remediation plan",
                value: followUps.remediationSteps,
              },
              {
                label: "Deeper investigations",
                value: followUps.deeperInvestigations,
              },
              { label: "Questions for the owner", value: followUps.openQuestions },
              { label: "Checks not assessed", value: followUps.notAssessed },
              {
                label: "Mechanical sweeps",
                value: `${sweeps.run} run, ${sweeps.clean} clean`,
              },
            ]}
          />
        </Block>

        <Block label="How this audit ran">
          <Pairs
            rows={[
              { label: "Model", value: run.model },
              { label: "Wall clock", value: run.wallClock },
              { label: "Agents", value: run.agents },
              {
                label: "Tokens across its sub-agents",
                value: approxTokens(run.subagentTokens),
              },
              { label: "Strengths noted", value: summary.strengths },
            ]}
          />
        </Block>

        <Block label="Why the findings stay private">
          <div className="rp-prose">
            <p>
              A report lists where the code is weak, so it belongs to the
              project&apos;s owner. {project}&apos;s repository is private, so
              its report is too, and this page holds only counts.
            </p>
            <p>
              <ReportStaysWithOwner />
            </p>
            {selfAuditSlug && (
              <p>
                <Link href={`/example/${selfAuditSlug}`} className="rp-link">
                  Read a full report: Foundry&apos;s own audit
                </Link>
              </p>
            )}
          </div>
        </Block>
      </div>
    </article>
  );
}
