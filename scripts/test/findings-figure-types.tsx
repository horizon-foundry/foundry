// A type test, checked by `npm run typecheck` (tsc). The findings figure draws
// its own verdict, and `verdict` is required, so a surface cannot show the
// figure without one. If `verdict` ever becomes optional, the directive below
// has no error to expect and tsc fails here.
import { FindingsFigure } from "@/components/FindingsFigure";

const counts = { critical: 0, high: 4, medium: 28, low: 88 };

// The control: every prop but the one under test, with the verdict, compiles.
export const withVerdict = (
  <FindingsFigure counts={counts} verdict="do-not-ship" seed="Perch" size="md" />
);

// @ts-expect-error verdict is required, so no surface can show the figure alone
export const withoutVerdict = <FindingsFigure counts={counts} seed="Perch" size="md" />;
