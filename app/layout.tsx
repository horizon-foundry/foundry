import type { Metadata, Viewport } from "next";
import { zalando, plexMono } from "@/lib/fonts";
import { ConsoleSignature } from "@/components/ConsoleSignature";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
  TITLE_SUFFIX,
  defaultSocial,
} from "@/lib/page-metadata";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s · ${TITLE_SUFFIX}`,
  },
  description: DEFAULT_DESCRIPTION,
  // Open Graph and Twitter come from lib/page-metadata.ts, where every route
  // gets its own block from one builder and the share card and its version
  // token live in one place. This is the default for a route with none of its
  // own (the 404, the gated report pages).
  ...defaultSocial,
  applicationName: SITE_NAME,
  authors: [{ name: "Horizon Foundry" }],
  // The whole icon set is declared here, explicitly, and the App Router's
  // app/icon.* file conventions are deliberately NOT used alongside it:
  // `icons` is a single metadata key, so declaring any icon by hand replaces
  // every convention-generated tag. Mixing the two silently drops whichever
  // the convention was providing. The files are the company's own (an Ink
  // tile, the Bone HF mark, the amber bar), byte copies of the Horizon
  // Foundry handoff under public/, because the product shares the company's
  // icon. The 16 is pixel-fitted, so nothing here is scaled or generated.
  // No favicon.ico, no maskable tile and no mask-icon: the handoff supplies
  // none, and a one-color tint cannot keep the amber bar.
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon-180.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#14191F",
};

// Structured data: the suite as a piece of software with a website. Kept to
// facts that hold on every page.
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Foundry",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  description: DEFAULT_DESCRIPTION,
  url: SITE_URL,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  author: { "@type": "Organization", name: "Horizon Foundry" },
};

// Runs before first paint. The `js` class has ONE job: it lets the CSS collapse
// panels (tabs, accordions) that the server renders open, so with no script
// nothing is ever hidden. It is not a motion flag; figure reveals arm
// themselves (components/Reveal.tsx). The script is inline, which the CSP
// allows ('unsafe-inline' in script-src, next.config.ts).
const JS_CLASS = "document.documentElement.classList.add('js')";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the script above adds a class React did not
    // render, which is the one intended difference between server and client.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${zalando.variable} ${plexMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: JS_CLASS }} />
      </head>
      <body className="min-h-screen antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
        />
        {/* Keyboard users skip the repeated chrome (WCAG 2.4.1). Visible only
            on focus: a Bone box with Ink text over the Ink header, 44px. */}
        <a
          href="#main"
          className="absolute left-4 top-2.5 z-50 flex min-h-11 -translate-y-24 items-center bg-bone px-4 font-sans text-[0.9375rem] font-semibold text-ink focus-visible:translate-y-0"
        >
          Skip to content
        </a>
        <ConsoleSignature />
        {children}
      </body>
    </html>
  );
}
