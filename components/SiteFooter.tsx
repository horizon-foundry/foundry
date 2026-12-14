import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { REPO_URL, REPO_LICENSE_URL } from "@/lib/site";
import { suiteVersion } from "@/lib/version";

// Secondary navigation lives here (issue 5): the design system and the
// private reports are for people who already care, not the first thing a new
// visitor needs. "Reports" is renamed "Private reports" so the gate is not a surprise.
const PARENT_URL = "https://thehorizonfoundry.com";

const SECONDARY = [
  { href: "/design-system", label: "Design system", external: false },
  { href: "/reports", label: "Private reports", external: false },
  { href: REPO_URL, label: "GitHub", external: true },
  { href: REPO_LICENSE_URL, label: "License (MIT)", external: true },
];

// Ink on every page, like the header. The attribution is the parent's line
// for a suite, word for word (Horizon Foundry BRAND.md, Attribution). It links
// to the parent site, so a reader who has never heard of Horizon Foundry can
// find it.
export function SiteFooter() {
  return (
    <footer data-ground="ink">
      <div className="wrap ftr-row">
        <Wordmark size="footer" />
        <p className="label">
          <a className="ftr-parent" href={PARENT_URL} target="_blank" rel="noreferrer">
            A Horizon Foundry suite.
          </a>
        </p>
        <p className="meta">v{suiteVersion()}</p>
        <nav aria-label="Secondary" className="ftr-nav">
          {SECONDARY.map((item) =>
            item.external ? (
              <a key={item.href} href={item.href} target="_blank" rel="noreferrer">
                {item.label}
              </a>
            ) : (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ),
          )}
        </nav>
      </div>
    </footer>
  );
}
