import type { Metadata } from "next";

// The one builder of a route's own title, description, canonical link, Open
// Graph block and Twitter block. app/layout.tsx and every page that needs its
// own words call it, and nothing under app/ writes an `openGraph` or `twitter`
// key by hand: scripts/check-brand-assets.mjs fails the build on one.
//
// Why a builder and not per-page blocks. Next replaces a nested metadata
// object whole: a page that sets `openGraph: { title }` loses the layout's
// `images`, so its share card silently goes missing, and no built-output check
// can see a route that is not prerendered. Here the card is named in one
// place, and every route gets it with the version token below.

export const SITE_URL = "https://foundry.thehorizonfoundry.com";
export const SITE_NAME = "Foundry";

// Microsoft and Palantir each sell a product called Foundry, so a page's title
// keeps "Claude Code skills" beside the name. This is the one suffix: the
// layout's title template and every Open Graph title below build from it, so
// no route can drop the phrase.
export const TITLE_SUFFIX = `${SITE_NAME}, Claude Code skills`;

export const DEFAULT_TITLE = "Foundry: skills that keep an AI-built codebase honest";
export const DEFAULT_DESCRIPTION =
  "Software delivery integrity, as Claude Code skills: declared product intent, a design checked against the code before it is built, execution context that survives every session, an instrumented outcome, docs that match reality, and a pre-launch audit that ends in a scope-honest verdict. By Horizon Foundry.";

// The ?v token is the first 8 of the render's sha256, recorded in
// scripts/og/rendered.json and checked by both brand gates. X and LinkedIn
// cache og:image by URL for weeks and ignore cache headers, so a re-rendered
// card at an unchanged URL reaches nobody who has already shared a link.
// `make og-card` prints the new token; paste it here.
const SHARE_CARD = "/og.png?v=f5df4892";
const SHARE_CARD_ALT =
  "Foundry: forge shippable software from AI-built code. Claude Code skills, audit, verdict.";

interface PageMetadataInput {
  // The page's own title. Next adds the " · Foundry, Claude Code skills"
  // suffix from the layout's template, and so does the Open Graph title here.
  // Omit it on the home page, which keeps the layout's default title.
  title?: string;
  // Omit to keep the layout's default description. On any page but the home
  // page, say in plain words that it is about the Claude Code skills (the
  // suffix above does this for the title).
  description?: string;
  // The route's own path: the canonical link and og:url.
  path: string;
  // A route robots.txt disallows and the sitemap omits. It serves noindex and
  // no canonical link: a canonical names the address as the one to index,
  // which contradicts the noindex beside it.
  noindex?: boolean;
}

// The Open Graph and Twitter blocks, whole, for one address.
function social(path: string, title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      url: path,
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: SHARE_CARD, width: 1200, height: 630, alt: SHARE_CARD_ALT }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SHARE_CARD],
    },
  };
}

// The layout's default, for a route with no metadata of its own (the 404, the
// gated report pages). No canonical link: it would name the home page for a
// page that is not the home page.
export const defaultSocial = social("/", DEFAULT_TITLE, DEFAULT_DESCRIPTION);

export function pageMetadata({ title, description, path, noindex }: PageMetadataInput): Metadata {
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(noindex ? { robots: { index: false, follow: true } } : { alternates: { canonical: path } }),
    ...social(
      path,
      title ? `${title} · ${TITLE_SUFFIX}` : DEFAULT_TITLE,
      description ?? DEFAULT_DESCRIPTION,
    ),
  };
}
