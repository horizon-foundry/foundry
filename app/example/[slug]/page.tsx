import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  exampleKind,
  getPublicReport,
  listPublicReports,
  selfAuditSlug,
} from "@/lib/reports";
import { getSummary, listSummaries } from "@/lib/summaries";
import { ReportView } from "@/components/ReportView";
import { AuditSummaryView } from "@/components/AuditSummaryView";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CaptureView } from "@/components/CaptureView";

// Ungated public example. Serves ONLY reports flagged meta.public=true (see
// getPublicReport) and the summaries under reports/summaries/ (numbers and
// closed-set values, never report text: lib/summaries.ts), so this route cannot
// be used to read a private report by guessing its slug. The /reports index is
// public, but owned-report DETAIL pages under /reports/[slug] stay behind the
// sign-in gate.
//
// Prerendered at build, one page per public report and per summary: the route
// reads nothing per request, so it ships as static HTML instead of uncached
// SSR. The slugs come from listPublicReports() and listSummaries(), so a
// private report is never emitted, and dynamicParams = false makes any other
// slug a 404 without running the page. A new public report therefore needs a rebuild, which a deploy already is
// (the reports ship inside the image).
export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = new Set([
    ...listPublicReports().map((r) => r.slug),
    ...listSummaries().map((s) => s.slug),
  ]);
  return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = getPublicReport(slug);
  if (!report) {
    const summary = getSummary(slug);
    if (!summary) return pageMetadata({ title: "Example", path: `/example/${slug}` });
    return pageMetadata({
      title: `${summary.project} audit: summary`,
      description: `The verdict and the counts from a Foundry audit of ${summary.project}, a product Foundry's maintainer is building. Its repository is private, so the findings stay private too.`,
      path: `/example/${slug}`,
    });
  }
  return pageMetadata({
    title: `${report.meta.project} audit: example report`,
    description:
      exampleKind(report.meta) === "self-audit"
        ? "The audit that the Foundry Claude Code skills ran on their own repository: the verdict, the ship gates and every finding, each citing the code it is about."
        : `An illustrative audit report for ${report.meta.project}, a fictional application: the verdict, the ship gates and the findings, as /production-audit, a Foundry Claude Code skill, writes them.`,
    path: `/example/${slug}`,
  });
}

export default async function ExampleReport({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = getPublicReport(slug);
  const summary = report ? null : getSummary(slug);
  if (!report && !summary) notFound();

  const back = (
    <Link href="/reports" className="rp-link">
      All reports
    </Link>
  );

  return (
    <>
      {/* Funnel A value proxy: the worked example actually read. */}
      <CaptureView event="example_report_viewed" properties={{ slug }} />
      <SiteHeader />
      <main id="main" data-ground="ink">
        {summary ? (
          <AuditSummaryView
            summary={summary}
            back={back}
            selfAuditSlug={selfAuditSlug()}
          />
        ) : (
          report && (
            /* Provenance: this one report is public; the full history is
               gated. One plain line in the report's head, not a bordered
               banner, so the sheet and the scorecard keep the first screen on
               a phone (DESIGN.md Anti-goals). The kind (exampleKind) decides
               which line: the self-audit is the real one, and anything else
               public is an illustrative constructed sample. */
            <ReportView
              report={report}
              back={back}
              note={
                exampleKind(report.meta) === "self-audit" ? (
                  <>
                    <strong>Foundry&apos;s own audit.</strong> Horizon Foundry
                    ran <span className="cmd">/production-audit</span> on
                    Foundry&apos;s own public repo. Check it against the
                    source.
                  </>
                ) : (
                  <>
                    <strong>Illustrative example.</strong> Perch is a
                    fictional sample application, audited in full to show the
                    method on a payments-and-concurrency product.
                  </>
                )
              }
            />
          )
        )}
      </main>
      <SiteFooter />
    </>
  );
}
