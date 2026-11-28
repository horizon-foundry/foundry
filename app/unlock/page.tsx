import { pageMetadata } from "@/lib/page-metadata";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { UnlockForm } from "./UnlockForm";

export const metadata = pageMetadata({
  title: "Reports access",
  description: "Sign in to the Foundry Claude Code skills site with an email link to read the audit reports you own.",
  path: "/unlock",
  noindex: true,
});

export default async function Unlock({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <>
      <SiteHeader />
      <main id="main" data-ground="slate" className="ul">
        <UnlockForm initialError={error} />
      </main>
      <SiteFooter />
    </>
  );
}
