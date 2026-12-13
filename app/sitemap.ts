import type { MetadataRoute } from "next";
import { listPublicReports } from "@/lib/reports";
import { listSummaries } from "@/lib/summaries";
import { listSkills } from "@/lib/skills";
import { SITE_URL } from "@/lib/page-metadata";

// The public routes, and only those. Left out on purpose: /reports/[slug]
// (gated, and its existence is not for a crawler to learn), /reports and
// /unlock (both Disallowed in robots.txt), /auth/* and /api/*. Every list is read from the
// directory it describes, so a new skill or public report appears here with no
// second edit. The set matches public/robots.txt's Allow lines.
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/skills",
    ...listSkills().map((s) => `/skills/${s.slug}`),
    "/readiness",
    ...listPublicReports().map((r) => `/example/${r.slug}`),
    ...listSummaries().map((s) => `/example/${s.slug}`),
    "/design-system",
  ];
  return paths.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
