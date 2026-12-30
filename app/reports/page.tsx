import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import {
  exampleKind,
  type ExampleKind,
  listReportsFor,
  listPublicReports,
  getPublicReport,
  type ReportSummary,
} from "@/lib/reports";
import { listSummaries, type ListedSummary } from "@/lib/summaries";
import { getSessionEmail, isAdmin } from "@/lib/supabase";
import { VERDICT_LABEL, type VerdictLevel } from "@/lib/report-types";

export const metadata = pageMetadata({
  title: "Reports",
  description:
    "Example audit reports written by /production-audit, a Foundry Claude Code skill: the audit of Foundry itself, an illustrative sample, and a summary of a real audit whose findings stay private. Sign in to read the reports you own.",
  path: "/reports",
  noindex: true,
});

const VERDICT_TEXT: Record<VerdictLevel, string> = {
  "safe-to-ship": "text-verdict-safe",
  "ship-with-known-risks": "text-verdict-risk",
  "do-not-ship": "text-verdict-noship",
  "cannot-certify": "text-bone",
};
// The cell beside a verdict, filled with the same hue.
const VERDICT_FILL: Record<VerdictLevel, string> = {
  "safe-to-ship": "bg-verdict-safe",
  "ship-with-known-risks": "bg-verdict-risk",
  "do-not-ship": "bg-verdict-noship",
  "cannot-certify": "bg-bone",
};

// A verdict named in its hue: the cell, then the words. On Ink only.
function Verdict({ level }: { level: VerdictLevel }) {
  return (
    <span className={`rp-sev ${VERDICT_TEXT[level]}`}>
      <i className={`c ${VERDICT_FILL[level]}`} aria-hidden="true" />
      {VERDICT_LABEL[level]}
    </span>
  );
}

// One owned report: links to the gated detail (/reports/[slug]).
function OwnedRow({ r }: { r: ReportSummary }) {
  return (
    <li>
      <Link href={`/reports/${r.slug}`} className="rps-row rps-owned">
        <div>
          <div className="rps-name">
            <h2>{r.project}</h2>
          </div>
          <p className="rps-facts">{r.date}</p>
        </div>
        <div className="rps-state">
          <div className="rps-counts">
            <span className="text-critical">{r.bySeverity.critical}C</span>
            <span className="text-high">{r.bySeverity.high}H</span>
            <span className="text-medium">{r.bySeverity.medium}M</span>
            <span className="text-low">{r.bySeverity.low}L</span>
            <span className="text-informational">
              {r.bySeverity.informational}i
            </span>
          </div>
          <Verdict level={r.verdictLevel} />
        </div>
      </Link>
    </li>
  );
}

// One public example: links to the ungated detail (/example/[slug]). Its
// title sits one level under the section heading, which is the page h1 when
// signed out and an h2 under the report history when signed in. An example is
// a full report or a summary of a private one; exampleKind() says which of the
// three kinds it is, and the label and the line under it follow from that.
type Example =
  | { entry: "report"; r: ReportSummary }
  | { entry: "summary"; s: ListedSummary };

const exampleDate = (e: Example) => (e.entry === "report" ? e.r.date : e.s.date);
const exampleRef = (e: Example) => (e.entry === "report" ? e.r : e.s);

// The examples list in a fixed order: the self-audit first, since its source
// is public and checkable, then the illustrative sample, then summaries of
// private reports. Date breaks a tie inside one kind, newest first.
const KIND_ORDER: Record<ExampleKind, number> = {
  "self-audit": 0,
  illustrative: 1,
  "private-summary": 2,
};

function ExampleCard({
  e,
  titleAs: Title,
}: {
  e: Example;
  titleAs: "h2" | "h3";
}) {
  const view =
    e.entry === "summary"
      ? {
          slug: e.s.slug,
          project: e.s.project,
          date: e.s.date,
          verdictLevel: e.s.verdictLevel,
          kind: exampleKind(e.s),
          risks: e.s.byKind.risk,
          improvements: e.s.byKind.improvement,
        }
      : (() => {
          const full = getPublicReport(e.r.slug);
          const risks =
            full?.findings.filter((f) => (f.kind ?? "risk") === "risk")
              .length ?? 0;
          return {
            slug: e.r.slug,
            project: e.r.project,
            date: e.r.date,
            verdictLevel: e.r.verdictLevel,
            kind: exampleKind(e.r),
            risks,
            improvements: (full?.findings.length ?? 0) - risks,
          };
        })();
  const { kind } = view;
  const label = {
    "self-audit": "Foundry's own audit",
    illustrative: "Illustrative sample",
    "private-summary": "Real product, private report",
  }[kind];
  return (
    <li>
      <Link href={`/example/${view.slug}`} className="rps-row">
        <div className="rps-name">
          <Title>{view.project}</Title>
          <span className="label">{label}</span>
        </div>
        <Verdict level={view.verdictLevel} />
        <p className="rps-facts">
          {view.risks} {view.risks === 1 ? "risk" : "risks"} ·{" "}
          {view.improvements}{" "}
          {view.improvements === 1 ? "improvement" : "improvements"} · audited{" "}
          <span className="whitespace-nowrap">{view.date}</span>
        </p>
        <p className="rps-what">
          {kind === "self-audit" ? (
            <>Foundry ran <span className="cmd">/production-audit</span> against its own code, and the repository is public so you can check the report against the source.</>
          ) : kind === "private-summary" ? (
            `Foundry's maintainer audited ${view.project}, a product still in progress. ${
              view.verdictLevel === "do-not-ship"
                ? "The verdict is no, and the findings"
                : "The findings"
            } stay private with the repository.`
          ) : (
            "A fictional booking app audited in full, to show the method on a payments-and-concurrency product the self-audit's own surface cannot exercise."
          )}
        </p>
        <span className="rp-link rps-go">
          {kind === "private-summary" ? "Read the summary" : "Read the report"}
        </span>
      </Link>
    </li>
  );
}

export default async function ReportsIndex() {
  // Public page. email may be null (signed out); ownership filtering is applied
  // per viewer, and only meta.public reports are ever shown to a signed-out
  // visitor (via listPublicReports).
  const email = await getSessionEmail();
  const admin = email ? isAdmin(email) : false;
  const owned = email ? listReportsFor({ email, admin }) : [];
  const examples: Example[] = [
    ...listPublicReports().map((r): Example => ({ entry: "report", r })),
    ...listSummaries().map((s): Example => ({ entry: "summary", s })),
  ].sort(
    (a, b) =>
      KIND_ORDER[exampleKind(exampleRef(a))] -
        KIND_ORDER[exampleKind(exampleRef(b))] ||
      exampleDate(b).localeCompare(exampleDate(a)),
  );

  const examplesLead = (
    <p className="t-lead">
      Three examples: Foundry&apos;s own audit of this repository, an
      illustrative sample of a SaaS product, and a real product whose report
      stays private. Each ends in a scope-qualified verdict.
    </p>
  );

  // The page opens on Slate with its one h1: the report history when signed
  // in, the examples when signed out. The lists are on Ink, where a severity
  // or a verdict hue is legible as type.
  return (
    <>
      <section className="rps-head" data-ground="slate">
        <div className="wrap">
          {email ? (
            <h1 className="d-title">
              {admin ? "Audit reports" : "Your audit reports"}
            </h1>
          ) : (
            <>
              <h1 className="d-title">What a Production Audit returns</h1>
              {examplesLead}
            </>
          )}
        </div>
      </section>

      {email && (
        <section className="rps-sec">
          <div className="wrap">
            {owned.length === 0 ? (
              <p className="rps-empty">
                No reports are published for {email} yet. A run of{" "}
                <span className="cmd">/production-audit</span> leaves its report
                in your project&apos;s <span className="cmd">tmp/</span> folder;
                a report published for your email appears here.
              </p>
            ) : (
              <ul className="rps-list">
                {owned.map((r) => (
                  <OwnedRow key={r.slug} r={r} />
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <section className="rps-sec">
        <div className="wrap">
          {/* Signed out, the examples are the page and the h1 above names
              them; signed in, the report history owns the h1 and this is its
              second section. */}
          {email && (
            <>
              <h2 className="d-h2">Example reports</h2>
              {examplesLead}
            </>
          )}
          <ul className="rps-list">
            {examples.map((e) => (
              <ExampleCard
                key={e.entry === "report" ? e.r.slug : e.s.slug}
                e={e}
                titleAs={email ? "h3" : "h2"}
              />
            ))}
          </ul>

          {!email && (
            <div className="rps-own">
              <div>
                <p className="rp-h">Your own reports</p>
                <p>
                  The Foundry maintainer publishes these reports, and only the
                  owner of a report and the maintainer see it, after signing in. A run
                  of{" "}
                  <span className="cmd">/production-audit</span> on your own
                  project leaves its report in your project&apos;s{" "}
                  <span className="cmd">tmp/</span> folder, and the skills upload it nowhere.
                </p>
              </div>
              <Link href="/unlock" className="btn">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
