import { pageMetadata } from "@/lib/page-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicReport, listPublicReports } from "@/lib/reports";
import { ReportView } from "@/components/ReportView";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CaptureView } from "@/components/CaptureView";

// Ungated public example. Serves ONLY reports flagged meta.public=true (see
// getPublicReport), so this route cannot be used to read a private report by
// guessing its slug. The /reports index is public, but owned-report DETAIL
// pages under /reports/[slug] stay behind the sign-in gate.
//
// Prerendered at build, one page per public report: the route reads nothing
// per request, so it ships as static HTML instead of uncached SSR. The slugs
// come from listPublicReports(), so a private report is never emitted, and
// dynamicParams = false makes any other slug a 404 without running the page.
// A new public report therefore needs a rebuild, which a deploy already is
// (the reports ship inside the image).
export const dynamicParams = false;

export function generateStaticParams() {
  return listPublicReports().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = getPublicReport(slug);
  if (!report) return pageMetadata({ title: "Example", path: `/example/${slug}` });
  const isSelfAudit = report.meta.projectSlug === "foundry";
  return pageMetadata({
    title: `${report.meta.project} audit: example report`,
    description: isSelfAudit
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
  if (!report) notFound();

  // Two kinds of public example, framed honestly. The self-audit is the real
  // one (Foundry auditing its own repo); everything else is an illustrative
  // constructed sample. Keyed on projectSlug so the distinction is explicit.
  const isSelfAudit = report.meta.projectSlug === "foundry";

  return (
    <>
      {/* Funnel A value proxy: the worked example actually read. */}
      <CaptureView event="example_report_viewed" properties={{ slug }} />
      <SiteHeader />
      <main id="main" data-ground="ink">
        {/* Provenance: this one report is public; the full history is gated.
            One plain line in the report's head, not a bordered banner, so the
            sheet and the scorecard keep the first screen on a phone
            (DESIGN.md Anti-goals). */}
        <ReportView
          report={report}
          back={
            <Link href="/reports" className="rp-link">
              All reports
            </Link>
          }
          note={
            isSelfAudit ? (
              <>
                <strong>Foundry&apos;s own audit.</strong> Horizon Foundry ran{" "}
                <span className="cmd">/production-audit</span> on Foundry&apos;s
                own public repo. Check it against the source.
              </>
            ) : (
              <>
                <strong>Illustrative example.</strong> Perch is a fictional
                sample application, audited in full to show the method on a
                payments-and-concurrency product.
              </>
            )
          }
        />
      </main>
      <SiteFooter />
    </>
  );
}
