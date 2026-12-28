# Notes

Architectural and product judgment calls that shaped Production Audit. See [PROMPTS.md](PROMPTS.md) for the chronological prompt log and [FRICTION.md](FRICTION.md) for points of friction during the build.

## 2026-09-22: the mark swap, and the four calls inside it

**Decision.** This site takes the design kit's revised mark and its `web/foundry/` icon set verbatim, names itself "Foundry" in the web manifest, re-cuts the share card from a committed recipe rather than taking the kit's ready-made image, and does NOT regenerate the published self-audit for this change.

**Reasoning, per call.**

*The manifest name.* (Superseded again 2026-11-28: Craig settled the product name as `Foundry`, so the manifest name and short name are both `Foundry`, as are the lockup and the share card. The collision with other products called Foundry is answered by keeping "Claude Code skills" beside the name in every description and in every page title except the home page's, through `pageMetadata()` and the layout's title template, not by a longer name. Superseded 2026-09-22: the long name is now `Foundry Skills`, keeping `short_name: "Foundry"`. The reasoning below held for the short name, which is what shows under the icon, but not for the long one, which shows in an install prompt with no site around it, where `Foundry` alone collides with a widely used Ethereum toolchain among exactly this audience.) The kit ships `name: "Horizon Foundry Skills"`, `short_name: "HF Skills"`, a placeholder for whatever the product turns out to be called. Every other surface of this site already answers that: `applicationName` is Foundry, the title template is `%s · Foundry`, the chrome lockup reads Foundry, and BRAND.md's glossary says the suite has a name. A manifest that introduces a fourth spelling of the product in the one place a person sees when they install it is drift. Rejected: keeping the kit's string for a cleaner kit diff, which trades a visible inconsistency for an invisible one. The divergence is asserted in `scripts/check-brand-assets.mjs` rather than left as prose, so the next kit drop has to re-declare it.

*The share card.* The kit ships two finished cards, a bone one and an amber-outline one, and either would have been a one-file swap. Both lose the product line under the lockup. The amber one is the harder call, because the kit does not merely permit it, it points the amber outline at the Foundry share card by name; this repo declines it anyway, because amber on this site means an invocable command and a share card is not one. Overriding the kit on a use it names is worth stating plainly rather than leaving as a silent preference. So the card is rebuilt from `scripts/og/card.html`: the ink ground and the hero's grid, the mark from the kit, the wordmark in Archivo Black at this site's own tracking, and no ambient glow (the hero's glow is codified for the hero, and a card is not the hero). The previous card had no recipe of any kind, which is exactly why it still showed the retired mark, a display face this repo dropped in July, and the fly.dev host rather than the canonical domain; a PNG with no source is a surface that cannot be maintained, only replaced.

*The icon declaration.* `app/icon.svg` and `app/apple-icon.png` are deleted rather than updated. Next's `metadata.icons` is a single key that replaces every convention-generated tag, so a repo that declares the full set by hand AND keeps the file conventions silently drops whichever the convention was providing. Declaring the whole set in one place is the version a built-output assertion can check, and it is checked.

*The self-audit.* CLAUDE.md's rule is that the published self-audit tracks the suite when a change alters what an audit would find. This change adds static assets, two validation scripts and a manifest, and alters no route, gate, trust boundary, dependency or header; the audit's findings would come back the same. Recording the call rather than leaving it unasked, because the rule says it is a judgment and a silent skip is indistinguishable from a forgotten one.

**Consequence.** The kit is not a package and is not vendored here, so nothing structurally prevents this repo from drifting from it. `reference/brand-kit.json` plus the two gates are the substitute: the pin says what was taken, `make check-kit KIT=<path>` checks the pin against a real kit, and the built-output sweep catches a half-swap. The known hole is stated in the sweep: it keys on two literals, so a re-export of the retired mark with the same geometry written as different numbers would pass.

**Two design-record repairs rode along, both surfaced by the critic rather than planned.** DESIGN.md's anti-goal read "no color that does not mean a severity or a verdict", which contradicted the amber command accent its own Colors section has codified since 2026-07-13; a fresh critic, given only a screenshot and the anti-goals, duly reported the site's own command tokens as a violation. The anti-goal now names the exception. That is a doc repair, not a loosening: the implementation and the Colors section already agreed, and the anti-goal was the incomplete restatement. The same critic found the neutral ramp's two darkest swatches rendering as outlines on a ground of their own value, which a `line-strong` hairline improves and does not solve; the remaining half is in TODOS, because a colour scale whose first stop is invisible is a decision about that page, not a border width.

**What the gates cost to get right, recorded because the first version read well and did not work.** Both gates were written, watched failing on an injected path, and believed. An adversarial pass then defeated them five ways, each demonstrated end to end rather than argued: a retired mark added to a server-rendered route built green and SERVED 200, because only prerendered HTML was swept and the on-demand routes compile into `.next/server/chunks/ssr/`; `public/og.png` was protected by nothing at all, so the retired card could be restored byte for byte, or deleted, while the success line read "the share card and its render"; the card's own source was read by no sweep, so the retired mark could sit in a tracked file; the freshness check watched three of about seven build inputs, so a retired mark in `BRAND.md` (which `/behind/brand` renders) passed `make validate` and failed the build that followed, meaning the gate passed the exact tree a deploy would ship broken; and the placement counts covered four of eight prerendered pages with the symbol definitions asserted on one, so three served pages could render no mark at all.

Two further passes, each over the previous round's fixes, found nine more and then seven more. The most useful finding in each was the one that round's own fix had created, which is the whole argument for reviewing fixes as changes. Round two: deriving the file set from `git ls-files` looked like the principled fix and quietly lost every path git QUOTES, so a file with an accent in its name was outside both sweeps with no signal at all, because the read failure was swallowed in a `catch { continue }`. The derivation had been written three times across two files, so the same defect existed in triplicate. It is now one module, it uses `-z`, and an unreadable path is a finding rather than a skip. Three more were the same sibling-principle miss the first round had: the manifest was compared key by key while `public/` and the kit's tree were compared as sets, `public/`'s set check reported extras but not absences, and the share card's token was asserted with a single containment check that either of its two tags could satisfy alone.

Round three: the fix for the enumeration problem was to DERIVE the set of build inputs by parsing `lib/docs.ts`'s allowlist, and that parse failed unsafely. It sliced to the first `]` after the declaration and trusted whatever it found, so one plausible comment inside the literal (a sentence mentioning `app/behind/[tab]`) truncated the list and silently dropped BRAND.md and DESIGN.md from the watched set, which is precisely the blindness the derivation replaced an enumeration to avoid. It is now strict or nothing: the whole literal must be a plain list of quoted names, or every markdown file counts as an input. Two more were the same shape as round two's: the shared file lister that replaced three copies became a single point of failure a two-word edit could silently narrow, so it now asserts its own contract against `git status`; and a record that parses but is missing a field crashed with a TypeError naming nothing, so both gates now require the fields they read.

The through-line is worth keeping: every hole was a scope claim the comments made and the code did not hold. "What the site serves" meant `.next/server/app`, which is 8 of 13 routes. "The share card and its render" meant the source of the card. "Rebuild if the source changed" meant three directories. A gate that names its scope in prose and derives it in code from a shorter list is the same defect as a doc that has drifted, and it is harder to see because it is green. The rewritten gates derive their scope from the repo itself (`git ls-files -z` plus untracked, every prerendered page, a DEFAULT expectation rather than an enumeration), and every hole from both rounds was re-run against them and now fails. The one enumeration left is deliberate and points the other way: the freshness check treats everything as a build input unless it is excluded, because excluding too little costs a rebuild nobody needed and excluding too much makes the sweep blind.
## 2026-08-14: the changelog gate checks the touch, not the text

**Decision.** `scripts/check-changelog.mjs` fails a pull request that changes `skills/`, `schema/`, or `reference/` without changing `CHANGELOG.md`. It asserts nothing about what was written there. It runs as its own CI job on pull requests only, never inside `make validate`.

**Reasoning.** The release publishes `[Unreleased]` verbatim, so that section is the release's only source, and the person who can write an entry honestly is the one making the change, not whoever runs the roll-up months later. A touch check is the strongest assertion that stays true at every moment in the cycle: the one pull request that absolutely must pass is the release roll-up itself, which empties `[Unreleased]` into a dated heading while stamping every `SKILL.md` with the new version. A content check ("an added line under `[Unreleased]`") would fail exactly that pull request. The check lives in CI because it needs the pull request's base ref, which a local working copy has no equivalent of, and a broken ref exits 2 rather than passing, because a gate that opens when its own machinery breaks is not a gate.

**Rejected alternatives.** (1) A content check, for the roll-up reason above. (2) Folding it into `make validate` for symmetry with the other mechanical rules; it would have to invent a base ref, and inventing one silently is worse than not running. (3) Blocking the waiver behind maintainer-only labels: the `Changelog-exempt:` trailer is self-service on purpose. This is a record-keeping gate, not a security boundary, and a waiver sitting in the commit log is precisely what a reviewer needs in order to disagree with it.

**Consequence, recorded so it is not mistaken for an oversight:** a pull request can satisfy the gate by fixing a typo in an old release section. That is accepted; the honest entry is a review question, and the gate exists to make the omission impossible to miss, not to grade prose.


## 2026-08-14: two calls inside the peer-framework sharpenings

**Decision 1.** The gated index state (`gated: <what it waits on>` on a Phase Plans line) is defined in `phase-plan` only, although the workstream that specified it named `phase-plan` and `reference/doc-set-spec.md` together.

**Reasoning.** The doc-set spec already states the plan-chain invariant and explicitly defers the chain's mechanics to `phase-plan`, per its own one-owner-per-fact rule. Restating the marker in both would create the drift the spec was written to prevent, and the spec's sentence is still true unchanged: what happens next is written down and indexed, whether or not the next thing can start yet.

**Decision 2.** Foundry's own approved `BRAND.md` keeps its six glossary rows exactly as they are, while the template's glossary column now asks where each term was heard.

**Reasoning.** The new rule is that glossary terms are observed and recorded as heard. Back-filling provenance for terms adopted months ago would mean writing down sources from memory, which is the invention the rule forbids, on the file the suite dogfoods. The field binds terms recorded from here on. The alternative, holding the rule back until the repo could demonstrate it, would have kept a real improvement out of adopters' hands to protect a cosmetic consistency.

## 2026-08-14: readout is a discipline, not a release gate

**Decision.** `readout` joins the suite as the tenth skill but gets no row in the release policy block, so `foundry check` does not score it and the audit's verdict does not turn on it. The gates stay document, mobile, instrumentation, and production-audit.

**Reasoning.** A gate has to be answerable for every project the policy applies to, and readout's subject (a surface that displays measurements) does not exist on most of them: a library, a CLI, and a service with no console have nothing to read out, so the row would resolve not-applicable more often than not. The three existing gates each name a property every real audience needs. Instrumentation already gates whether the funnel is measurable at all, which is the part a release genuinely depends on; whether the resulting dashboard is well-pitched is a quality discipline, closer to `brand-voice` than to `mobile`.

**Rejected alternative:** adding a conditional gate row that resolves not-applicable unless a metric surface exists. That is defensible and may be right later, but a gate nobody's release turns on trains people to skim the scorecard, and the scorecard's value is that every row means something. Revisit if a shipped readout defect ever reaches users, which would be the evidence this call lacks.

**Consequence, recorded so it is not mistaken for an oversight:** `foundry check` can report the instrumentation gate met on a project whose read-out misleads. The audit's operability and ui dimensions cite `readout`'s artifact where one exists, which is the softer coverage chosen deliberately here.

## How I Worked

_Populated once the project kicks off. Describe working style: plan-first, delegation boundaries, review cadence, correction patterns._

## The Goal

Production Audit is a pre-launch gate for AI-built products: a Claude Code skill that audits a whole application across security, concurrency, reliability, accessibility, UI consistency, and infra, then delivers a ship/no-ship verdict backed by verified evidence. It exists because the toolset had security-only, diff-only, and frontend-only reviews, but nothing that answers the question a builder actually asks before inviting users: is this safe to ship? It serves the person shipping an AI-built product who wants an honest read before real users arrive, and it is built with an open-source posture.

## Architectural Decisions

### 2026-07-10: JSON-native reports with a versioned schema, no markdown step

The skill emits reports as JSON conforming to `schema/audit-report.schema.json`, and the site renders them through one shared template. Reasoning: maintaining markdown reports and translating them to HTML is a drift-prone double representation; a schema makes every report render consistently and makes the contract testable. Rejected alternative: markdown reports in `tmp/` rendered via the MarkdownDoc pattern.

### 2026-07-10: Site is Next standalone, not static export

A static export plus nginx was the initial choice since the site has no server logic. Rejected once `/reports` was added: reports contain vulnerability findings for live products, and an email gate on a static site can only be client-side, which is bypassable. The gate must be checked server-side, so the site uses Next's `output: "standalone"` node deploy. Docs and deck pages remain effectively static inside the standalone app.

### 2026-07-10: Skill installed user-global via symlink, canonical copy in the repo

`~/.claude/skills/production-audit` is a symlink to this repo's `skills/production-audit/` directory. Reasoning: the skill must be versioned, reviewed, and shipped like product code, while staying available from any project. Rejected alternatives: a copy in `~/.claude/skills` (diverges silently) or a project-local skill (invisible from other projects, which is the whole point).

### 2026-07-10: Server-side gate, HMAC cookie, no auth system

The `/reports` gate verifies a signed HTTP-only cookie in the `/reports` layout (Node runtime, node:crypto), not in middleware. Reasoning: reports carry vulnerability findings for live products, so the check must be server-side and uncacheable (`force-dynamic`); a client gate on otherwise-static pages is bypassable. The cookie is an HMAC over the email + issued-at; verification re-checks the allowlist, so removing an email revokes outstanding cookies. Rejected alternatives: a full auth system (overkill for one reviewer), Supabase magic links (a DB dependency for a docs site), and an edge-middleware gate (Web Crypto works but node:crypto in a server component is simpler and the layout already wraps every /reports route). The unlock form lives at top-level `/unlock`, outside `/reports`, so the guarded layout can redirect to it without a loop.

### 2026-07-10: Dogfood the audit's own findings in the site

next.config.ts ships the full security-header set (CSP, X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy) that the first audit report flagged as missing (INF-01). An audit product that shipped without its own headline recommendation would undercut the whole premise. CSP ships enforcing (not report-only) because the site is fully self-hosted with no third-party scripts and next/font self-hosts fonts, so a strict policy breaks nothing here.


### 2026-07-11: Rebrand to Foundry, a Horizon Foundry product

The repo and site rebranded from a standalone "Production Audit" product into Foundry, the skills suite, a product of the Horizon Foundry studio. Adopted the Horizon Foundry identity (steel #14191F / Brand Slate #334455 ground, amber #D99A2E horizon accent, the H/F mark, Inter display) and kept IBM Plex Mono plus the severity palette for the audit/report instrument layer, so the tool keeps its forensic register inside the brand. Production Audit is the flagship skill. Rejected: leading the hero with the abstract "Distill. Forge. Deliver." triad (it reads as externally abstract), kept it as a supporting motif and led concrete instead. The site is the Foundry skills product, not the Horizon Foundry corporate homepage (separate, and will link here).

## Product Decisions

### 2026-07-10: An original method, not a category checklist

The audit method is authored, not assembled from a checklist. The naive shape of an audit is category-driven: flat lists of things to look for, self-graded confidence, and browser-dependent findings asserted from static code. This skill rejects that shape deliberately. Category-driven checklists become a flow-driven method with required artifacts (authorization matrix, failure-path table); undefined severity levels get an exploitability-times-impact rubric; self-graded confidence becomes evidence classes; browser-dependent claims get an honest static/runtime boundary instead of fabricated assertions; and a false-positive kill list encodes the known ways an AI audit embarrasses itself. The rationale is that a finding is only worth reading if it can be finished, earned, and refuted.

### 2026-07-10: Reports are gated; public surfaces get aggregates only

The `/reports` section is the product's review interface for the maintainer, gated by allowlisted email + signed cookie (a private-review pattern adapted for a site with no auth system). Ungated pages may show process, verdict levels, and aggregate counts, never exploitable specifics, because the audited application (a real Next.js + Postgres app) is live.

### 2026-07-10: Verify verdict-drivers, not just Critical/High

The skill mandates adversarial verification of Critical/High findings. In the first full run there were no survivors at those tiers (the one high, INF-01, was downgraded), yet the verdict still turned on four medium findings. Those mediums were verified too, because a "ship with known risks" verdict is only as trustworthy as the findings it accepts as known risks. The lesson folds back conceptually: the verification target is "findings that drive the verdict," which is a superset of Critical/High. The skill text says verify Critical/High always; the judgment to also verify verdict-blocking mediums is worth keeping. It is not a skill defect, so no REFACTOR this run.

### 2026-07-11: Renamed behind-the-build to document

The `behind-the-build` skill became `document`. Reasoning: for a suite meant to be shared publicly, the skill names are the interface, and "behind-the-build" names an artifact (the hub) rather than an action, so it never reads as a step you would invoke. It has to be asked for by name every time. "document" reads as a lifecycle stage (scaffold, build, document, audit, ship), which is how it stops being a special request. A concrete signal: a behind-the-build had to be instructed by name each time, which is the naming problem made concrete. The hub the skill produces is still called "Behind the Build"; the skill (the action) is `document`. Also wired `scaffold` to hand off to `document` at project start (step 6) so the hub stands up early and never becomes a later, already-drifted addition. Rejected: folding documentation into `behind-the-build` as-is (an earlier design recommended against a separate `/document` skill and made behind-the-build own deck authoring; that was overridden for the sharing/discoverability reason above, which is correct).

### 2026-07-11: foundry as a conductor over the pre-ship gates, not a run-everything

Added a `foundry` skill: one command to run the standing pre-ship gates. Reasoning: the disciplines are easy to skip one at a time (nobody is blocked without them), which is the same friction that drove the `document` rename, so a single entry point that runs the sweep removes the remembering. Chose the scope deliberately (a "pre-ship readiness pass" over a full lifecycle conductor): it runs only the four *standing* gates, document, mobile, instrumentation, production-audit, in that order (document first so later gates read current docs; the two experience gates before the verdict so the audit ratifies them; production-audit last because it is the verdict and already treats mobile+instrumentation as caps). It deliberately excludes the once-only/session skills (scaffold, resume, phase-plan, commit) and continuous disciplines (doc-drift, brand-voice), because those are not a linear pass; when the project is not at a release decision, foundry names the right earlier skill and stops. Key constraint, from the suite's own invocation rule: foundry is a **conductor, not a doer**, it invokes each real skill (honoring that skill's gate) and never reproduces the work inline, and it synthesizes on top of the audit's JSON contract rather than inventing a second report format. Rejected: full lifecycle auto-detection (more magic, more ways to misfire on a wrong state guess); a leaner mobile+instrumentation+audit-only sweep that drops the documentation check. Placed foundry first in the skills order (the entry-point door) ahead of the flagship it delivers, and made it the default command in the landing's hero terminal.

### 2026-07-11: document is idempotent, establish then reconcile

Reframed `document` from a create-once skill into an idempotent reconcile-to-a-fixed-point operation, meant to be run as often as wanted. Reasoning: the first run declares "I want documentation rigor" and establishes the surfaces (the Behind-the-Build hub, the deck); every run after should pull every documentation surface back up to date with what shipped, and change nothing already current. The design: detect state first (no hub -> establish; hub exists -> reconcile), and hold a convergence test, a second run with nothing changed between produces no diff. The reconcile pass walks the drift-prone surfaces (the hand-authored deck, the hardcoded showcase copy like terminal demos and skill counts, cross-surface agreement); the doc-set tabs render from source so they are inherently current. Positioned relative to `doc-drift`: doc-drift reconciles markdown-versus-code (implementation is truth); document reconciles the *presentation* of those docs (deck, hub, showcase copy) versus shipped capability, and leans on doc-drift for the doc-versus-code layer. Note: the manual "are document and foundry documented everywhere" coverage sweep is exactly what a document re-run should now perform automatically. Rejected: keeping it create-once with a separate "keep it in sync" nudge (that is what rots, the whole point is that a single rerunnable operation converges).

### 2026-07-12: foundry splits into check (read-only) and prepare (modifying)

Reworked `foundry` from a single conductor that ran all four gates in order (three of which modify the repo) into two explicit modes. Reasoning (from the product audit, issue 4): a readiness pass that silently runs `document`, `mobile`, and `instrumentation`, all of which change files, immediately before issuing a verdict is a build-and-audit pipeline masquerading as an assessment, and the same pass that changed the code should not also judge it. The split: `foundry check` (default) is read-only and reports which gates are met as a provisional scorecard; `foundry prepare` invokes the modifying skills to close the gaps; the authoritative verdict is an independent `/production-audit` run after prepare passes tests. Because assessment, modification, and judgment are three separate runs, before-and-after is measurable and the verdict is honest. Default is `check`, so bare "run foundry" never modifies; modification is opt-in via `prepare`. Reconciled the description across README, PRODUCT, CLAUDE, the deck, and the hero terminal (now `/foundry check`).

### 2026-07-12: Resolved document vs brand-voice with public/internal modes

`document` rendered the repo's docs (including PROMPTS/NOTES/FRICTION) into the public hub; `brand-voice` forbids rendering internal strategy, specs, or decision logs verbatim on a user-facing surface. The product audit (issue 2) flagged the contradiction, and the live site demonstrated it: the public hub rendered a mostly-empty FRICTION template and internal decision notes. The fix is not to abandon the hub but to name the audience with a mode. `document` now has three modes: `public` (curated, external-facing hub, only the deck/design-system/product/brand, no placeholders, no raw logs), `internal` (the raw source docs behind a gate, for continuity/inspection), and `reconcile` (the idempotent update pass). The prohibition is scoped to public surfaces; the gated internal portal may render raw docs, which is its job. `brand-voice` was updated to state the same scope from its side. On the site, the public `/behind` hub was curated down to Overview, Design system, Product, Brand; the Prompts, Notes, and Friction routes were deleted and those files removed from the doc whitelist, so the site cannot render a raw log or an empty template section. The raw docs still live in the repo (and, when the repo is public, on GitHub) for anyone who clones. Rejected: building a full authenticated internal portal on the site now, the repo itself is the internal source of truth for continuity; a gated on-site portal can come later if wanted.

### 2026-07-12: Install prioritizes npx, from-source is the fallback

The install surface leads with `npx skills@latest add horizon-foundry/foundry` (the generic `skills` CLI, github.com/mattpocock/skills), with clone + `make install` demoted to a "from source" alternative. Reasoning: a one-line npx command is the friendliest adoption path and matches how the skills ecosystem (and Impeccable) present installation. Verified against the `skills` CLI README before promoting it: it supports exactly this repo's layout (`skills/<name>/SKILL.md`) and installs skills as top-level `/commands` (not namespaced), so `/foundry` and `/production-audit` work directly. What the README does NOT state, and so is not asserted on the site: the exact uninstall/update commands and the Node version. That is why the from-source path is kept and documented in full, it is the one with exact `make uninstall` and `git pull && make install` lifecycle commands. Requirements copy avoids a fabricated Node version (just "Node"). The npx command cannot be end-to-end tested until the repo is public.

### 2026-07-12: Reports access is Supabase magic link (replaces HMAC gate + capability links)

Reports carry vulnerability findings, so `/reports` needs access control. The original control was a custom HMAC cookie + a single `REPORT_ACCESS_EMAILS` allowlist (whole-collection unlock, no per-report ownership, guessable). We designed a no-auth alternative (unguessable capability links + a local `/foundry list` keyring + hashed tokens), but it was machinery to work around not having identity. Decision (Craig): use Supabase magic link. Magic link proves email ownership (kills guessing) and collapses the design to "filter reports by `meta.owner`"; Craig already runs Supabase. Reports stay as JSON files (Supabase is used for AUTH ONLY, not storage), a signed-in user sees only their own reports, admin (via `ADMIN_EMAILS`) sees all, the public example stays ungated. This REPLACES both the HMAC gate and the capability-link plan. Full plan: `~/.claude/plans/foundry-reports-supabase-magic-link.md`. Sequencing: this lands BEFORE the public flip (Craig moved the publish after the auth). Rejected alternatives: keep the guessable email-only gate (insecure); capability links + keyring (too complex for the value).

### 2026-07-12: Magic-link implementation choices (token_hash landing, server-only env names, 404 over 403)

Three implementation decisions in the Supabase auth build that deviate from or sharpen the plan. (1) The magic-link landing route is `/auth/confirm` accepting `token_hash` + `type` and calling `verifyOtp` as the PRIMARY shape, with the plan's `?code=` + `exchangeCodeForSession` kept only as a fallback. Reasoning: current Supabase docs recommend the token_hash form for server-side email flows, and it is not PKCE-bound, so a link requested on a laptop still works when opened in the phone's mail client; the code shape fails cross-browser because the PKCE verifier cookie lives where the request was made. Requires pointing the Supabase Magic Link email template at `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`; discovered at wiring time that the FREE tier cannot modify templates with the default email provider (and its built-in email allows only 2 sign-in emails per hour), so until custom SMTP or a paid plan lands, the code fallback keeps default emails working same-browser and cross-device links are a known limitation. (2) Env names are `SUPABASE_URL` / `SUPABASE_ANON_KEY`, NOT the conventional `NEXT_PUBLIC_*`: Next inlines `NEXT_PUBLIC_` vars at build time and the Fly Docker image builds without secrets, so runtime secrets under those names would silently never be read and the gate would fail closed forever. Possible only because the design has no browser Supabase client (sign-in is a server action, the session check is server-side). (3) Non-owner report slugs return 404, not 403, so the gate never confirms a report exists; `generateMetadata` resolves through the same access check so even a page title cannot leak. Also: sign-out is POST-only (a GET link would be triggered by prefetch), and there is no allowlist anywhere anymore; anyone can sign in and sees only what they own.

### 2026-07-12: PostHog instrumentation, two funnels, view events client-side

Wired PostHog per the instrumentation skill: the event plan was written into CLAUDE.md FIRST and the capture code conforms to it. Two funnels: suite adoption (pageview -> install_copied -> example_report_viewed; true activation happens inside Claude Code, out of the site's reach, so the example view is the honest value proxy) and reports access (magic_link_requested -> sign_in_completed -> report_viewed, the activation event). Identity: the Supabase user id is THE distinct id; the pre-auth intent event is keyed on the email and aliased to the user id at sign-in, and the gated layout identifies the browser, so client and server stages stitch into one person. Choices worth keeping: (1) view events (report_viewed, example_report_viewed) fire from a client component on mount, not in the server component, because App Router link prefetch renders server components and would inflate the funnel; (2) the browser key is a Docker build arg in fly.toml, not a Fly secret, because Next inlines NEXT_PUBLIC_* at build time (same reasoning as the Supabase env naming, opposite conclusion: this one MUST be NEXT_PUBLIC_ for posthog-js, and a phc key is public by design); (3) server capture is flushAt 1 / flushInterval 0 and never awaited (Fly machines auto-stop; send immediately or lose events); (4) sign-out resets the analytics identity client-side before the POST so shared browsers do not cross-attribute. Everything no-ops with no key. Constraint discovered: the available PostHog MCP key reaches only an unrelated org and lacks project/insight/dashboard write scopes, so the PostHog project and the saved funnel are created by Craig in the UI; the saved funnel to create is magic_link_requested -> sign_in_completed -> report_viewed. Rejected: server-side pageview capture (prefetch inflation, duplicates the SDK); capturing report content properties beyond the slug (reports are sensitive; the slug is enough to count).

### 2026-07-13: The impeccable pass, artifact-first hero, one-kicker cadence, CSP lesson

A dual-agent design audit/critique (impeccable) drove a six-action pass; the decisions worth keeping. (1) **The hero leads with the artifact, not theater.** The simulated typing terminal (the most saturated dev-tool hero of the era, and it could only replay canned output) was replaced by a report specimen: a real excerpt of the published example report rendered by the same components that render every report, with the refutation trust line. Deliberately shows a NON-perfect verdict (ship with known risks), which reads as credibility, not weakness. Rejected: keeping the terminal alongside (two competing hero objects) and a hand-drawn mock stamp (fake data on a trust surface). (2) **Section openings are a named cadence, not a reflex**: the tracked-caps kicker exactly once (hero), rule+title for sequence sections, bare display h2 for prose sections, and scroll entrances alternate rise/fade. The eyebrow-above-every-section grammar was the site's biggest AI tell. (3) **The report-excerpt exception** is codified in DESIGN.md: severity/verdict hues on marketing surfaces only inside elements framed as report excerpts; labels are luminance, never hue. (4) **The CSP lesson**: `connect-src 'self'` silently killed every client-side PostHog call in production for a product that markets instrumentation as a ship gate; found independently by three review agents. The rule is now written into next.config.ts: a new external service gets its exact hosts allowlisted in the same commit or the browser drops the traffic. (5) Severity chips painted a solid severity background under same-hue text (invisible labels on the credibility surface); the fix is a 12% tint + full-strength text, and the pattern to remember is never bg-X and text-X of the same token on one element. Two open design questions parked in TODOS: should the homepage BE the example report with marketing as margin annotations, and does the severity ramp need a colder mid-tone to keep amber-as-executable uncontested.

**Reversal (same day, Craig):** the specimen-led hero shipped and was pulled within hours. "Way too bold, in your face, and negative": a full-strength SHIP WITH KNOWN RISKS stamp as a stranger's first impression reads as a warning about the product, not evidence of honesty, and the terminal "was a better representation of the product, or at least more useful". The terminal returned to the hero (with the falsifiable /mobile output line softened and a faint "simulated run" label, the honest-boundary rule applied to our own theater), and the specimen moved to the worked-example section, replacing the bare stat grid there, where evidence sits next to the story of the run. The lesson recorded: the critique's "lead with the artifact" logic optimized for distinctiveness, but the hero's job is representation; an artifact whose headline is a caution belongs beside its context, not above the fold. The homepage-as-report open question stays parked, this reversal is a data point against it.

### 2026-07-13: Narrow the claim at the flip (positioning decision)

A second external adversarial critique scored Foundry 8/10 as an AI-assisted delivery system and 5.5/10 as an end-to-end product-building system, and charged that "a suite of good product-building practices" overclaims: the suite has no discovery/framing, operability, release-strategy, or post-launch-learning disciplines, so the claim asserts rigor the portfolio does not carry. Decision (Craig): narrow the claim NOW, before the public flip. The positioning becomes "AI-assisted product delivery and release-readiness practices"; the line is "Foundry makes AI-assisted product delivery honest, continuous, and release-ready." Reasoning: the suite's entire brand is honesty (the honest boundary, evidence classes, refutation); an overclaimed category line is the one place the brand contradicts itself, and it is the first thing a skeptical evaluator will test. The broader claim can return when Phase 14's lifecycle work (frame, policy-driven gates, operability, post-launch learning) actually ships. Also folded into the pre-flip pass: the verification-rule contradiction (public copy promises refutation of every verdict-driving finding; the skill required only Critical+High) and verdict-scope honesty (justifications open by naming assessed scope). Rejected: renaming shipped skills per the critique (/handoff, /mobile-web-readiness), recognition beats taxonomy; deleting the deck/hub conventions, they are house style to label, not defects.

### 2026-07-13: frame is an auditor, not an interviewer (mechanism decision)

frame's first draft ran a guided interview: the skill asked nine discovery questions and wrote the answers into a product brief. Reworked the same day, before merging, to a declare-and-audit shape: the builder authors the one-page frame (or asks for a draft assembled only from materials that already exist, every entry marked as an unconfirmed assumption), and the skill audits the declaration the way the suite audits code: blank or vague entries are findings, unlabeled assumptions are findings, and nothing enters the frame the builder did not state or confirm. Reasoning: elicitation mechanics (generated question flows, guided discovery, decomposition into sub-problems, readiness-scored specs) are the mechanism space of dedicated discovery products, and Foundry should not be a lesser copy of that category; the suite's identity everywhere else is evaluative (verdicts, evidence classes, empty-cells-are-findings), so the frame skill is strongest speaking that same language. The constraint is suite-wide and binding: Foundry audits declarations, it does not elicit. It also renames the artifact vocabulary away from "brief" (a discovery-product noun) to "the frame". Applied in the same pass: scaffold's "short interview" became "a few setup answers the builder supplies", and 12.9's brand-voice fix specifies human approval of a declared identity rather than an interview. Rejected: keeping the interview with different question wording (same mechanism, cosmetic change) and dropping the skill entirely (the gap both external critiques named is real; the evaluative shape fills it distinctively).

### 2026-07-13: Consolidation, 11 skills to 9 (justify-or-cut before the flip)

Craig challenged whether every skill earns its slot ("we don't want to publish a bunch of weak concepts that don't really do much"), starting with resume. A justify-or-cut pass (grounded in the day's six-reviewer audit + two critiques) asked not "does it work" but "does it deserve to exist", and merged what overlapped. Outcomes: (1) **resume CUT.** It produced no artifact, was redundant with the plan chain + a CLAUDE.md instruction + a session-start hook, and the suite did not even dogfood it as a skill (this repo resumes off the hook and TODOS, never by invoking /resume). Its "read the indexed plan before acting" rule is now a standing instruction scaffold seeds into a project's CLAUDE.md, framed honestly as an invariant, not a judgment call (the second critique's skills-vs-hooks point). (2) **doc-drift MERGED into document.** Both kept the project's words honest; document now owns two layers, truth (docs vs code) and presentation (deck, hub, showcase copy). The merge also applied the audit's P0 fix: the authority model is no longer "implementation is truth" flat, it classifies deterministic mismatches (repair the doc) from suspected regressions (a failing test or an intent claim means flag it, never document the bug as the contract), and the filesystem-mirror registry rule is now conditional. (3) **brand-voice KEPT**, Craig's call: DESIGN.md and BRAND.md are two distinct artifacts (looks vs voice), and brand-voice is what makes BRAND.md load-bearing; folding it into document would lose the audience distinction (maintainer docs vs outward product voice). The suite is now a clean lifecycle arc: frame to scaffold to (document, instrument, mobile, phase-plan) to foundry to production-audit, every skill distinct, none filler. Rejected (from the critique): renaming shipped skills, and splitting document into /docs + /showcase (the two layers are one job in one place). All marketing surfaces (README, PRODUCT, CLAUDE tree + overview, the Behind-the-Build deck, lib/skills.ts copy) and both reference docs reconciled in the same change; retired skill routes 404.

## Working Process Observations

_Patterns in how we collaborate that future sessions should preserve or avoid. Short, concrete, reference-able._

## If I Had More Time

_Post-hoc honest reflections on what would have improved the result. Added after a meaningful unit of work ships._

### 2026-07-13: Phase 12.9 hardening decisions (positioning, gates, ownership, enforcement)

Four decisions from the pre-public hardening pass, recorded together because they share one driver: the suite's brand is honesty, so every place it overclaimed or hardcoded a preference had to move before the flip.

1. **Positioning is "software delivery integrity", five promises.** Supersedes the interim "AI-assisted product delivery" line from the 2026-07-13 critique entry above. Reasoning: the five promises (intent declared and audited; execution context preserved; outcome instrumented; docs aligned with reality; readiness audited) map one-to-one onto shipped skills, so the claim is checkable the same way the audit's matrices are: a promise with no skill behind it would be a blank cell. Rejected: keeping the broader product-building claim until Phase 14 ships post-launch learning; an overclaimed category line is the first thing a skeptical evaluator tests.
2. **Ship gates went from universal law to policy-resolved.** "You do not ship without mobile + instrumentation" is now "the release policy names the gates this launch requires; skipping one silently is what is forbidden." This deliberately softens the earlier explicit stance (decided in the Phase 12.9 kickoff): a CLI has no mobile surface and a privacy-sensitive tool must not phone home, so the universal form was false at the edges, and a rule that is sometimes false teaches readers to ignore it. The invariant that survives is honesty (not-applicable and waived are stated, never silent).
3. **init/list moved from foundry to production-audit.** Report attribution and history are report concerns, owned by the skill that emits reports; foundry is purely check/prepare/handoff. Rejected: a third identity skill (too much surface for two tiny modes).
4. **Invariants moved from prose to machine checks.** scripts/validate-report-invariants.mjs enforces the verification rule, scope honesty, stats accuracy, ID-prefix/dimension agreement, no em dashes, and no personal paths in make validate; skill-authoring.md now says plainly that an opening gate improves compliance but does not guarantee it. Reasoning: the suite tells adopters to sort judgment calls from invariants; it has to practice that on its own contract.

### 2026-07-13: Dogfood fold-back scope (fix reconciliation, backlog code)

The Phase 12.9 dogfood (frame + full self-audit) ended with a scoping decision: only reconciliation-class findings landed on the branch (the CHANGELOG nine-skill fix, the em-dash sweep), while every code-touching remediation (CI, gate unit tests, Supabase timeouts, emailRedirectTo pin, generateStaticParams, a11y lows) went to a tagged TODOS backlog section for an explicit pre-flip vs post-flip call. Reasoning: the PR should ship the exact snapshot the audit assessed; mixing unaudited new code into it would both invalidate the report's auditedCommit and delay the flip-blocking merge. Rejected: fixing the quick wins inline (tempting, each is small, but the sum is a new unaudited surface). Two supporting observations recorded for the method: the two refuted highs (SDK-rejection claims killed by reading vendored @supabase/auth-js source) are live proof the adversarial verification phase earns its cost, and frame's first real run finding that the framing suite had no frame of its own is the kind of self-application result the dogfood step exists to surface. The frame's entries 6 and 9 stay blank pending Craig; blanks are findings, not gaps to invent answers for.

### 2026-07-14: Positioning copy, tune-vs-fixed and outer-loop (Phase 12.10)

A colleague evaluating the suite asked two things that turned out to be one concern: "can I tune what is production ready, or is it based on your own recipe?" and "have you seen Matt Pocock's work?" Both ask whether Foundry is a personal idiolect or connects to the shared practice. Decision: answer both on the public surfaces, in the same phase, as copy only.

Two framings, now canonical in PRODUCT.md and echoed on every surface:

1. **What you tune vs what's fixed.** You set the scope (release policy: which gates apply, risk tier, audience, accepted risks on the record; audit dimensions resolve by applicability). You do NOT set the bar (severity rubric, evidence classes, verdict meaning are fixed). Reasoning: a standard you can lower until everything reads green is the self-serving "looks fine to me" the audit exists to replace. The product is opinionated where opinion IS the product. This owns the "your own recipe" objection instead of conceding it, which is stronger than pretending infinite configurability. Rejected: making the severity bar tunable (guts the trust); a `risk_tier`-moves-the-verdict-tolerance extension was deliberately left as an OPEN post-launch decision, not built (it is a real change to how the flagship reasons, Craig's call, better decided once strangers actually use the policy).

2. **Where Foundry fits.** Foundry is the outer loop (the release gate), composing with inner-loop skills (tests, reviews, refactors, the ones you build with) via the same `npx skills add` channel, not replacing them. Reasoning: positions Foundry as a good citizen in the emerging skills ecosystem rather than a competitor to it, which is both true and the strongest adoption stance. The category is named, not any specific author (brand voice: product surfaces speak to outcomes, not name-drop). Matt Pocock's `mattpocock/skills` is the substantive ecosystem reference; aihero.dev is his commercial funnel and not chased (see [[reference_public_skills_suite]]).

Placement notes: the homepage tune-vs-fixed point is a trailing emphasis line under the "trustworthy" principles grid, NOT a 7th principle, because 7 items would leave a broken `bg-line` cell in the `md:2 / lg:3` grid (same defect the /skills page guards against). Given its own line it also reads sharper than buried among six.

### 2026-07-14: Warm the middle verdict label, keep its meaning

Craig: "ship with known risks" is off-putting, it never makes a user feel good. The decision was to warm the TONE, not the meaning. The rendered label became "Ready to ship, risks noted": it leads with the go and states the risks calmly, instead of "known risks", which reads as a lurking-danger warning. Rejected Craig's first phrasing ("low severity issues found, but confident to ship") because it misdescribes the tier: low/informational-only findings produce the TOP verdict, so the middle tier is where real (usually medium) accepted risk lives; calling it "low severity" would collapse it into "safe" and erase the signal. The honesty stays (the audit still names real risks the human accepts on purpose); only the delivery softens. This is the same lesson as the 2026-07-13 specimen-hero reversal (entry above): a full-strength SHIP WITH KNOWN RISKS stamp reads as a caution about the product, not evidence of honesty. Warming the words is the durable version of that fix.

Implementation split, deliberately: the human LABEL warms (VERDICT_LABEL, all rendered prose, SKILL.md, PRODUCT, BRAND, the Perch justification) but the DATA enum stays `ship-with-known-risks` everywhere (schema, report JSON, color-map keys), because the enum is a contract the reports and validator depend on. A hardcoded "SHIP WITH KNOWN RISKS" in InstallBlock (bypassing the label map) was the drift this caught; it now renders through VERDICT_LABEL so the label has a single source. BRAND.md glossary now lists "ship with known risks" in the Never column.

### 2026-07-16: Clarity pass, make the copy live up to its own BRAND.md (Phase 12.11)

A design/product-heavy friend read the site and said the copy is too dense: "CEO language you have to grok to get the point." The real finding was self-consistency: BRAND.md's own stated voice is "plain, declarative, short sentences," and much of the copy violated it (long comma-spliced abstract sentences, clever coinages like "never mint binding brand rules from nothing"). Same class of thing Craig caught with "gated" and "ship with known risks." Decision: a full clarity pass across every user-facing surface, guided by the friend's directive (simplify the language, common word patterns, readability first), but surgical, break the dense/clever offenders, keep the crafted voice where it earns its place, do not flatten into generic AI copy.

Execution: the voice-critical and cited surfaces (the /skills page, brand-voice) done by hand to set the anchor; the eight remaining SKILL.md bodies, the deck, README, PRODUCT, BRAND, lib/skills.ts, and the homepage delegated to parallel agents under a strict clarity-only spec (reword sentence by sentence, preserve every claim and all structure, keep technical/enum terms, no em dashes, leave already-plain sentences alone). Two agents dropped mid-run on transient API errors (connection closed); re-dispatched. Reviewed the highest-stakes diffs by hand (PRODUCT source-of-truth, production-audit, document) rather than trusting the self-reports; near-equal insertions/deletions confirmed reword-only. This dogfooded the parallel-agents pattern plus the "independent evaluation" principle just added to skill-authoring.

Two specific fixes rode along:
1. **brand-voice reframed additive-first** (the friend: "detractive not additive"). It now leads with "Define the voice first (from what already exists)," a positive setup from approved inputs, before the enforcement checks. "Never mint binding brand rules from nothing" became "Do not invent brand rules the builder never approved." And copy rules (no em dashes, etc.) are now framed as the project's own chosen examples, not universal law, closing a residual "founder preference stated as law" leak the 12.9 pass had not caught here. The no-elicitation constraint held (no onboarding interview added; the friend's "brand.md onboarding" instinct is reconciled as a template-driven setup, not a questionnaire).
2. **/skills tile IA fix.** The per-tile "→" arrow implied a left-to-right run order (one skill pointing to the next), but the grid order is flagship-first-then-by-invocation, not a sequence. Removed the directional arrow; the heading now underlines on hover and each tile carries a directionless "View" affordance, so tiles read as clickable peers. Directional "→" stays only on the forward CTAs (Install, See the skills), where forward motion is the correct meaning.

### 2026-07-16: Report redesigned as a triage tool, not a document (Phase 12.12)

Craig: the example report is too verbose, a wall of text, even though comprehensiveness is the point. The unlock was the persona: the reader is a detail-oriented but time-poor senior/principal engineer or product lead. They do not read a readiness report top to bottom; they triage (verdict, then blockers, then drill into the two findings that touch their area). Detail-oriented means the depth must be there and precise on demand, not that they want it all on screen. So the answer to "how aggressive should the default collapse be" is: summary-first, drill-on-demand, unapologetically.

Diagnosis (grounded in the Perch report): findings already collapse, so they were not the wall. The wall was everything around them, always expanded and stacked: 5 identical "dimensions resolved out" cards, 5 full strength paragraphs, ship-gate cards, a mid-page stat strip, and mechanical-sweep cards, ~10 prose sections in a column with no lead summary.

Redesign (ReportView): a top **scorecard** now folds the severity mix, gate statuses, and a one-line "not assessed this run" into one block right under the verdict, the whole call in the first screen. The 5 dimension cards became one line. Strengths collapse to scannable green headlines (note one click away). Mechanical sweeps moved to the tail as compact rows. Gate notes surface only when a gate is at-risk or not-met (decision-relevant). Findings kept as-is (already a collapsed severity index). The principle is codified in DESIGN.md ("The report reads like a triage tool, not a document") so future report rendering holds the line. Rejected: cutting report content (comprehensiveness is the point; the fix is presentation, not less audit). GridFiller helper removed, its four grid users are gone.

### 2026-07-16: Pre-publish cleanup, two audits reconciled (adversarial + external)

Two audits fed this. (1) A four-agent adversarial sweep (skeptical-stranger, cross-surface consistency, regression, publish-readiness) plus a Playwright visual walk. (2) An external reviewer's audit Craig forwarded. The external audit turned out to be a STALE snapshot: all nine of its "blocking fixes" were already resolved in 12.9/12.10/this session (static safe-to-ship capped, operability dimension added, frame security declarations added, verdict vocab unified, dimension-only runs already scoped, catastrophic severity classes named, ~/code/foundry paths removed, init/list moved to production-audit), and two claims were outright backwards (it thought "ship with known risks" was the standard, but this session made "ready to ship, risks noted" the label; it said frame has no security declarations, but 12.9 added the four-line security frame). Verified each against the code before acting. Lesson: an external audit is a point-in-time observation; reconcile it against current code, do not treat it as a fresh task list.

What shipped in the cleanup (verified, clear): removed the tracked `.impeccable/critique/*.md` internal design logs from the repo (they would have published harsh stale self-critique; the Phase 13 plan missed this, gitignored now); three report edge-case bugs the regression agent found (empty "Findings" section on a zero-findings safe-to-ship report; VerdictStamp lost its prominent line when `posture` was absent, now falls back to justification; ReportSpecimen passed no assessedScope so a static safe-to-ship excerpt would have shown the forbidden unqualified "Safe to ship"); the BRAND contradiction (InstallBlock "a skill is a command", the glossary forbids it); install-command drift unified to `npx skills@latest add`; the frame "nine entries" vs eight summary drift; the stale CLAUDE.md component registry; and two genuinely-new technical corrections the external audit surfaced in the skills, mobile (do not autofocus on a coarse pointer at all rather than "preventScroll everywhere"; prefer Pointer Events over parallel mouse/touch bindings) and instrumentation (a flush is best-effort, so un-loseable events like billing need a durable outbox/queue; a funnel is the common shape, not universal).

Flagged, NOT done (decisions or Phase-13 scope): SECURITY.md (plan-tracked, still absent); pull the Supabase redirect-allowlist wildcard check to pre-flip; CI on main before the flip makes main the live install channel. Strategic (Craig's call): the single fictional proof point (Perch staged three ways, with the frame's own success-measure blank conceding no real-world adoption) wants one real-code report published; the "Horizon Foundry suite/project" chrome on a solo v0.1.0 repo (HF is Craig's real studio, so not fabrication, but a launch-optics judgment); minor positioning polish (/skills leading with the abstraction, the "not X not Y" negations, the eight-epigraph deck). Minor skill nuances not done: document public-mode curating specific PRODUCT.md sections; reconciling "a broken mobile flow is automatically High" with the earned-severity rubric.

### 2026-07-16: Pre-publish refinement sequence, split into separate PRs

The backlog from the two reconciled audits shipped as a sequence of independent PRs rather than one large commit, so each is separately reviewable and revertable. PR1 (#42) tightened the audit-method contract in foundry + production-audit (added the `not-assessed` gate state split from `blocked`, defined optional-gate weighting, separated gate failure from finding severity, scoped `--runtime` to a browser pass, preferred a real secret scanner over grep). PR2 (#43) regenerated the Perch example report to the current method (all 11 dimensions assessed, none excluded, five new conditional-dimension findings, the mobile ship-gate corrected from `met` to `not-assessed` because a static run cannot meet a device gate). PR3 (this one) applied the per-skill refinements below.

PR3's per-skill decisions, each resolving a precision gap the audits named:
- **frame**: the success measure feeds the instrumentation plan but is no longer conflated with the activation definition. A product's primary measure may be retention or revenue; activation (first value moment) is derived separately. The conflation implied every product's north star is its aha, which is wrong.
- **scaffold**: production-shaped now includes a testing/CI baseline (even one smoke test), so "production-shaped" is not just security + deploy + docs. Reconciled the LICENSE contradiction: a license "where one is owned," or an explicit ownership declaration where an OSS license does not apply, instead of an absolute "a license." First-commit-on-default-branch is now conditional on a fresh repo; an existing repo's branch policy wins. PROMPTS/FRICTION marked as the suite's own convention, not universal requirements.
- **document**: the truth-check scope tightened from "every file touched or read" to the docs plus externally-meaningful contracts (CLI/API, config, schema, artifacts, quoted strings). A broad context read should not trigger a proportionally broad reconciliation.
- **mobile**: a real-device *screenshot* now explicitly proves only a captured layout state, not gestures, keyboard, autofill, or focus, which need a real interaction pass. The iOS-AND-Android requirement follows the product's declared support matrix rather than being unconditional.
- **instrumentation**: the event plan must name a guardrail/countermetric (what must not get worse while activation rises), because an activation number optimized in isolation is a trap. identify/alias qualified as vendor-specific with a corruption warning (alias anonymous into identified, never merge two identified actors).
- **phase-plan**: triggers at meaningful handoffs, not after every routine PR (a filler plan poisons the next session). The handoff's current-state field is now anchored objectively to base commit/branch and verification state, so reconciliation is against `git`, not narrative.
- **brand-voice**: sign-off is now machine-readable. BRAND.md opens with `Status: draft|approved`, `Approved by`, `Approved on`; enforcement turns on only at `approved`. Dogfooded on this repo's own BRAND.md (approved) and seeded in the scaffold template (draft). This makes "is this approved?" a lookup, not a judgment call.

### 2026-07-16: Public-doc projection made section-level (PR4), plus a live dogfooding finding

PR4 made `document`'s "sanitized" enforceable. The skill already whitelisted which *files* render publicly, but not which *sections within* a public file are safe, and PRODUCT.md opens with the frame (intent, unconfirmed assumptions, open findings, the security-frame enumeration). So "sanitized" was prose. The new rule defines public-by-default vs private-by-default at the section level: present-tense truth, positioning, tokens, and a security *posture summary* are public; the security-frame specifics, `assumed, unconfirmed` hedges, open `(finding:` blanks, and idea-risk are private-by-default and curated out even when the containing file renders publicly. The test: intent, a hedge, an open question, or an attack hint belongs to the gated internal portal, not the public hub.

Applying that rule to Foundry itself surfaced a live finding: `/behind/product` currently renders the raw frame publicly (verified live), which violates both the new rule and the skill's pre-existing "no placeholder, no internal voice" public-mode rule. The fix direction is unambiguous (curate the frame out), but the approach is a product-optics decision Craig reserved (render only the post-frame truth sections, sanitize in place, or move the frame to the internal portal), and it needs a site-code change to the product tab, so it is left as a tracked decision blocking the public flip rather than being changed unilaterally on the live site. Recorded this way because a public-content change that encodes a reserved decision should not ride in silently on a skill-doc PR.

### 2026-07-16: Report-view sharpening from a design review (Phase 13.3)

Craig reviewed the live self-audit report and it read weak. Fixes:

- **"Clear within assessed scope" is gone.** It was a deliberate honesty mechanism (a static run must not masquerade as a runtime-verified "safe to ship"), but Craig's read was blunt and correct: nobody knows what it means, and an honesty mechanism no reader understands is not honest, it is confusing. The new mechanism keeps the honesty without the jargon: the verdict headline is the plain human recommendation ("Safe to ship"), and the evidence base is stated in the line right beneath it ("Static review, runtime not exercised") plus the Not-assessed list. So the scope is explicit, just not in a headline nobody parses. Updated all ~9 places that documented the old string (schema, SKILL, PRODUCT, README, deck, lib comments, skills tagline).
- **Version stamp over a date.** A public report dated 2026-07-16 reads stale as commits pile up (and we will not re-audit every commit). Added an optional `meta.version`; when set the header stamps `v0.1.0` and the date drops to the quiet meta row. The self-audit is stamped v0.1.0.
- **Punchy verdict, collapsed reasoning.** The posture is one short line now ("No risks. The core controls are verified clean; what remains are improvements to schedule, not blockers."); the dense justification paragraph moved into a "Why this verdict" details that nobody has to read to get the call.
- **Width consistency.** The verdict stamp was max-w-2xl while the scorecard was full width, a half-then-full jump. The stamp is full width now, with the summary text capped inside for readable line length.
- **Banner sharpened** to one tight line.
- **Route-change scroll jank fixed.** `html { scroll-behavior: smooth }` made Next's scroll-to-top on navigation animate, so clicking a link from a scrolled page visibly scrolled the old page up first. Removed it; in-page anchor jumps are instant, which also reads snappier.

### 2026-07-16: Fixed the self-audit's risks in code, not on paper (Phase 13.2)

Two refinements to the risk/improvement model, then the real point.

- **Low and informational findings are improvements, never risks.** The first tag pass put two low-severity items (a rate-limit gap already mitigated upstream, a rare recoverable race) under "risk," which contradicts the bugs-versus-tech-debt framing. Tightened the rule in the SKILL and re-tagged both reports: a finding minor enough to rate low or informational is an improvement; risks are the ship-relevant harm paths, which in practice sit at medium and above. That left the self-audit at 3 risks (all medium): a crash path, a silent lockout, a magic-link origin taken from a forwarded host.
- **The hero terminal now leads with /production-audit**, the flagship the reports anchor on, not /foundry check.

Then the real point (Craig): a security and quality product cannot ask people to install it while its own audit flags risks on it. Others can accept a low risk on their own product; Foundry cannot ship one. NOT by reclassifying (that would be dishonest special treatment), but by **actually fixing the code** so the honest audit has zero risks. Fixed all three:
- REL-01: a guarded report reader (`readReport` in lib/reports.ts) that logs and skips a malformed file instead of throwing, plus a root `app/error.tsx` boundary, so one bad report can no longer 500 the index.
- OPS-01: the fail-closed auth path now logs the underlying error and logs once when the Supabase env is missing (app/auth/confirm/route.ts, lib/supabase.ts), so a total lockout is visible in the logs, not silent.
- SEC-01: `publicOrigin` now prefers a server-only `SITE_ORIGIN` (set in fly.toml), so the magic-link redirect target is never derived from a spoofable X-Forwarded-Host.

The self-audit was then regenerated against the fixed code: **safe to ship, 0 risks, 21 improvements**, with the three former risks now appearing as verified strengths (guarded rendering, observable auth, pinned origin). This is the honest dogfooding loop, the audit found real risks, we fixed them, the report reflects the fix, and it doubles as proof the tool works and that the team acts on it. The remaining 21 improvements (tests, CI, observability depth, consistency, a11y polish) do not cap the verdict, which is exactly the point of the risk/improvement split.

### 2026-07-16: Risk vs improvement, and a public /reports hub (Phase 13.1)

Two changes, one theme: once Foundry publishes a self-audit as its flagship proof, a report that reads like a body count sabotages the product. A quality tool has to model "good, with a punch list."

- **Risk vs improvement (schema v4).** Every finding now carries a `kind`: a **risk** has a path to harm in production (exposure, corruption, crash, abuse, a hidden active failure); an **improvement** is safe today and makes the system more robust, observable, consistent, accessible, or faster. The distinction is load-bearing: **only risks drive the verdict; improvements never cap it** (enforced by `make validate`, blockingFindingIds must be risks). A report with zero risks is clear within scope even with a long improvement list. Rejected the alternative Craig floated (relabel the middle verdict "improvements needed"): for a report that carries real risks it would understate them, and the verdict label must span every middle-verdict report including ones with genuine accepted risk. The distinction belongs at the finding level, not the verdict word. ReportView now leads strengths, then "Risks to weigh," then "Improvements" (low/info folded). Re-tagged both published reports and the sample; the self-audit went from "5 medium / 13 low / 6 info" reading as 24 problems to **5 risks + 19 improvements**, with tests and CI reclassified as the top improvements (they are safe today, not harm paths) and only the crash-path and silent-lockout driving the verdict. schemaVersion 3 -> 4, SKILL + PRODUCT document the concept, TS types + invariants updated.
- **Public /reports hub.** The nav "Example audit" link went only to Perch, with no path to the self-audit. Rather than a separate /examples route, folded the public index into `/reports` so the URL is consistent for signed-out and signed-in visitors (Craig's call): signed-out sees the public example audits (self-audit + illustrative sample) and a sign-in prompt; signed-in additionally sees owned reports. Safe because the per-report DETAIL route `/reports/[slug]` already self-gates (signed-out redirect, non-owner 404), verified before removing the layout redirect, so the layout is now chrome, not the gate. The index only ever lists `meta.public` reports to a signed-out viewer.

### 2026-07-16: Self-audit as public proof, two examples, and a standing invariant (Phase 13.0)

The public proof surface was a single fictional report (Perch), which a skeptical principal engineer reads as marketing. Craig's call: publish BOTH a real self-audit (Foundry auditing its own repo) AND keep Perch as an illustrative traditional-SaaS example, because Foundry's own surface is too thin (magic-link auth, gated /reports, fs-whitelist rendering, no payments/heavy concurrency) to demonstrate the method's full dimensional range. Decisions:

- **Real report = the tool auditing itself**, not a real customer app. Rationale: zero third-party disclosure risk, and the repo goes public in Phase 13 so a reader can check the report against the source, which fiction cannot offer. Ran a genuine `/production-audit` with a 7-agent dimension fan-out (security, infra, a11y, ui, reliability+concurrency, delivery, performance) plus main-context Phase 3 verification of the three drivers. Result: `reports/foundry-2026-07-16.json`, verdict ship-with-known-risks (renders "ready to ship, risks noted"), 0 critical / 0 high / 5 medium / 13 low / 6 informational, data-migration-safety excluded not-applicable (no app DB). The drivers are all delivery-envelope, not exposure: no tests pin the four gate controls (TEST-01), no CI gates the deploy before main becomes the install channel (SHIP-01), and one malformed report file would 500 the whole index (REL-01). The core access controls, fail-closed auth, and headers verified clean. This honest, real result is stronger proof than the fictional Perch could be.

- **Two-example presentation.** The homepage now features the self-audit as the credibility anchor ("We audited Foundry with Foundry"), with Perch linked as the illustrative example ("prefer a traditional SaaS shape?"). Kept the case-study prose DURABLE (no hardcoded line counts or specific findings, which the ui audit flagged as drift-prone in the old Perch copy) so it survives report regeneration; the `/example/[slug]` banner distinguishes real self-audit from illustrative sample by projectSlug. Featured selection is explicit (find the foundry-* report) rather than relying on date-sort order.

- **Standing invariant: the public self-audit tracks the suite.** Codified in CLAUDE.md source-of-truth rules alongside marketing-tracks-product. Because the tool audits itself, the report is not static: when a skill is added/removed/materially changed, or a route/gate/trust-boundary/dependency changes, regenerate the self-audit under the current method and replace the published report in the same phase. A self-audit describing a prior version of the suite is the same drift as stale marketing. This is the durable principle Craig stressed ("these tools should not be treated as static").

### 2026-07-16: Second external audit, one consolidated consistency pass (PR7)

A second external pre-publish audit arrived after PRs #42-47. Its own preamble confirmed most of the suite was now correct; it narrowed to eight concrete items, and the auditor framed the remaining work as "one focused consistency pass," so this was shipped as a single PR rather than eight. Verified each item against current code first (the standing rule: an external audit is a point-in-time snapshot). Two of the eight were already fixed and did not need touching: item 7 (the "Yours are waiting" hosted-report overclaim, already reworded to "Published reports are private to their owner"), and the parts of items 2 and 4 that claimed the PA Overview still said "six core apply to every product" and that the Perch report was still old-method (the Overview already reads "eleven, applicability resolved for all"; the Perch report already has 0 excluded dimensions, mobile not-assessed, instrumentation at-risk).

The genuinely-open six were drift between the stronger definitions written in #42-47 and the surfaces that had not caught up: (1) verdict terminology, three prose spots (lib/skills.ts, PRODUCT.md x2, production-audit SKILL) still said "ship with risks noted" instead of the approved "ready to ship, risks noted"; normalized, using a semicolon list so the exact phrase survives mid-sentence. (2) PA's description frontmatter, invocation table, and Phase 0 still framed six dimensions as always-core while the Overview said eleven-with-applicability; aligned all three to "every applicable dimension among the eleven" and made Phase 0 resolve all eleven (a11y/ui excluded on headless). (3) PA still called mobile and instrumentation "not optional" and always-capping, contradicting foundry's required/optional/waived policy; reworded so gate weighting follows the declared release policy, defaulting to required absent one. (4) one stray "exactly-once" remained in the Perch report (a second finding's detail) while the primary one already said "effectively-once"; fixed with an explicit note that a ledger dedupes effects, it is not general exactly-once delivery. (5) phase-plan's Red Flags still said closing any PR without a plan is a failure, contradicting its own "meaningful handoffs" overview; scoped it to meaningful handoffs. (6) the /skills page said guardrails "actually run" (overclaims deterministic enforcement for prompt-driven behavior); softened to "explicit and hard to skip, and where an invariant must hold a schema/script/CI check enforces it." Plus the scaffold profile table still listed PROMPTS/FRICTION/LICENSE as the required full set, contradicting the skill's own prose; the row now reads core docs + license-as-appropriate + PROMPTS/FRICTION as optional conventions. Not in scope (dropped by the second, more careful audit vs the first): the scaffold "production-ready from the first commit" homepage line and the brand-voice "bug" prose nit, both defensible under current wording.

### 2026-07-16: /behind/product frame curated out, "render truth sections only" (PR5)

Craig chose the first option: the public product tab renders PRODUCT.md's present-tense truth sections only; the frame stays internal. Implemented as a generic `stripSection(content, heading)` in `lib/docs.ts` (drop a `## Heading` section from the heading line through the line before the next `## `), applied on the product page as `stripSection(readDoc("PRODUCT.md"), "The frame")`. Chose a generic section-stripper over a PRODUCT-specific slicer because the projection rule is not PRODUCT-only: any public doc that opens with internal-by-default content needs the same tool, and a reusable helper matches the skill rule it implements. The frame remains in the repo (the gated internal portal), so nothing is lost, only projected. Verified against the real PRODUCT.md: frame heading, open-finding markers, unconfirmed hedges, and the secret-handling detail are gone from the public projection; every truth section (Where Foundry fits, The suite, Release policy, Anti-goals) is kept. This resolves the public-exposure half of the frame-blanks concern; the frame skill still wants the two blanks (success measure, learn-before-investing) declared before the flip, but they no longer leak.

### 2026-07-22: The execution-quality pass, three decisions (Phase 15)

- **Gates anchor to a real procedure.** Four skills (brand-voice, document, instrumentation, and mobile outside its loop) were topic essays whose opening gate said "make a todo per step below" with no steps to point at, so an agent could satisfy the gate with any decomposition it invented, which is the exact bypass the gate exists to catch. Decision: every skill carries a numbered procedure section, every step ends in a named check or artifact, and the gate names that section. Rejected alternative: leaving judgment-heavy skills as essays on the theory that procedure constrains judgment; the resolution is the suite standard's new rule, gate the entry and exit contracts, keep the judgment middle adaptive.
- **check is prepare's preview.** check was written as a shallow assessor of the same properties production-audit inspects deeply, and two assessors of one property set means the cheaper one wins. Decision (maintainer's, from the audit review): check assesses nothing, cites existing records, reports staleness, and names what prepare would do; the scorecard-artifact idea was rejected as under-differentiated from the audit report itself.
- **Risks are always verified, and every finding quotes its motivating line.** The verification floor was previously judgment ("when uncertainty and impact warrant it"), which a lazy run drives through by marking everything below High not-verified. A risk is by definition something the shipper must consciously accept, so an unverified risk is a contradiction. The quote rule kills the confident hallucinated finding at the cheapest point: a finding that cannot quote the line that motivated it drops to needs-verification and can never drive the verdict.

### 2026-07-23: Adopted Big Shoulders as the brand display face (companion PR to the parent brand decision)

Swapped Inter for Big Shoulders in `lib/fonts.ts`, the studio site adopted the same face first and this repo follows as the documented companion (parent `BRAND.md` in horizon-foundry/horizon-foundry records the decision and names both surfaces). Collapsed the two-variable indirection (`--font-inter` feeding a separate `--font-display` theme token) into one CSS variable, `--font-display`, set directly by `next/font`, matching the studio site's pattern; verified live on the studio site's production deployment (computed `font-family` resolves cleanly, no cyclic-var fallback) before mirroring it here. Weights moved from Inter's 400/600 to 500/700: every current `font-display` element in this repo renders bold (700, mapped from the old `font-semibold`); medium (500) is loaded but not yet used anywhere, kept only for parity with the studio site's weight set. Rejected alternative: loading only 700 (what the repo currently uses) to avoid an unused font file, per this file's own established discipline (see the 2026-07-10 IBM Plex weight comment); overridden because the brief calls for weight-set parity across the two Big-Shoulders surfaces, and one unused static weight is a small cost against that.

`DESIGN.md`'s typography frontmatter also had a pre-existing drift, independent of the font swap: `letterSpacing: '-0.01em'` never matched the code, which has always applied Tailwind's `tracking-tight` utility (`-0.025em`) on every font-display element, even under Inter. Fixed in the same pass: the frontmatter now states `-0.025em`, the value the code actually renders. Rendered result at both bold weight and tracking-tight reads well for Big Shoulders in this repo's sentence-case headings (verified via screenshot, desktop and 375px); the brief's caution that "Big Shoulders wants normal-to-wide tracking at caps" concerns all-caps display type, which this repo's headings are not (unlike the studio site's uppercase display treatment), so no tracking utility changes were made to the components.

Canonical URL: `app/layout.tsx`'s `SITE_URL` moved from `https://foundry-skills.fly.dev` to `https://foundry.thehorizonfoundry.com` (metadata, OG, JSON-LD only). `fly.toml`'s `SITE_ORIGIN` and its accompanying comment were deliberately left unchanged: that value drives the actual Supabase magic-link redirect target in production, and TODOS.md already tracks the matching pre-flip step (adding the new domain to Supabase's redirect allowlist, owned by Craig) as a distinct, not-yet-done backlog item. Changing `SITE_ORIGIN` ahead of that step would point live magic-link auth at a domain that isn't in the allowlist yet. `PROMPTS.md` and `TODOS.md` narrative references to `foundry-skills.fly.dev` describing past deploys were left untouched as historical record, per this file's own convention of not editing prior entries.

### 2026-07-25: Boundaries become a suite standard (skill-boundaries pass)

- **Every skill names what it refuses.** The suite standardized triggers (descriptions, opening gates) but not boundaries: production-audit had a "When NOT to use" section and frame had non-goals, while six skills declared no refusals at all, leaving routing to inference exactly where a misroute produces a confident artifact for the wrong question. Decision: the authoring standard now requires a refusal clause in every frontmatter description (routing happens at the description, before the body is read) plus a `## When NOT to use` section of two to five bullets, each naming the adjacent request and its correct destination. Rejected alternative: description-only anti-triggers; the body section also serves as the mid-run scope-creep check, and a refusal without a destination strands the user.
- **Structural enforcement is planned, not assumed.** By the standard's own "Honest limits" rule, a prose-only requirement is a hope. The gate-regression harness plan (indexed in TODOS) adds a skill-invariant lint to `make validate` plus a requalification scenario suite; deferred to v0.2.0 with the other harness-audit items rather than bolted on here.

### 2026-07-29: CLAUDE.md becomes gotchas, not inventory (context rightsizing)

- **The scaffolded CLAUDE.md shrinks to what inspection cannot recover.** Anthropic's published context-engineering guidance for current-generation agents (a lightweight CLAUDE.md, gotchas over inventories, progressive disclosure through skills) matched what this suite's own use showed: the stamped file tree, stack table, and command inventory duplicate what any agent can read from the repo, drift the moment the repo moves, and spend always-loaded context on facts with no decision value. Decision: `reference/doc-set-spec.md` now specifies the right-sized CLAUDE.md (heading, pointers, brief overview, gotchas/conventions/source-of-truth rules, commit-workflow overrides; derivable content stays out unless a gotcha attaches; no status-bearing content, since TODOS and NOTES own state), scaffold's skeleton conforms, and this repo's own CLAUDE.md was trimmed to the shape it prescribes, with every incident-backed gotcha preserved. Rejected alternative: keeping the inventories but marking them "verify before trusting"; a standing verification tax on every session is worse than not carrying the copy at all.
- **The document skill is the single owner of the self-maintenance mechanics.** The NOTES/PROMPTS/FRICTION cadence and entry shapes were restated inline in every scaffolded CLAUDE.md, the exact one-owner violation the spec warns about. The mechanics now live in one section of `document`'s SKILL.md; the spec states the invariant and defers there; a project CLAUDE.md carries a one-line pointer. Rejected alternative: leaving the full protocol in doc-set-spec.md; the skill is the enforcing surface (its truth-checklist run is when currency gets verified), so the procedure belongs with the enforcement.

### 2026-08-10: readout joins the suite (the display side of measurement)

- **A tenth skill, rather than a larger instrumentation.** `instrumentation` covers the emit side end to end (event plan, identity model, capture reliability, ownership) and compresses the display side into one sentence: add a dashboard so the events are actually read. That sentence was hiding a discipline with its own failure mode. Instrumentation fails loudly (an event never fires, a funnel is empty, someone notices); a read-out fails quietly, with every query returning, every test passing, and a ninety-day rate beside a twenty-four-hour count misleading on sight. Decision: `readout` owns the surface that displays measurements, and `instrumentation` hands off to it explicitly in both its boundary section and its measure-activation section. Rejected alternative: a "display" section inside instrumentation; a skill's boundary is load-bearing in this suite, and a section cannot be invoked, gated, or refused on its own, which is exactly what a distinct failure mode needs.
- **The laws it encodes came from a multi-week manual grind on a real analytics product**, generalized: a right number in the wrong row is still wrong; every face carries its window and its population, and no row mixes windows silently; a failed read, a real zero and a stale cache are three states and collapsing them makes a surface state something false with confidence; a rate below its evidence floor withholds; and a window that spans a change to the thing being measured blends two things under one name, so its boundaries are declared from the deploy and config history and never derived from where the numbers moved.
- **Its strongest step is the one teams skip**: render the surfaces, at desktop and phone width, and have someone who did not build them review the images. Every defect in this class lives in composition rather than in data, so payload-and-source review passes surfaces that a person finds wrong within seconds of looking. That step also inherits the suite's independent-evaluation rule: the builder does not grade the build.
- **Elevation and narrative joined the skill on the same day it landed** (Craig, on reading the first draft): correctness of display was covered, fit to audience was not. Two failures live in this discipline, not one. The first misleads; the second is duller and more common, a surface that is accurate and simply unread, where numbers accumulate because they can be computed and every block states a fact while none states a conclusion. So the skill now opens by naming each surface's reader and the decision they make, and derives elevation from that: leader, operator and analyst are three surfaces over one measurement, not three sections of one. The load-bearing correction is that **elevation is layering, not deletion**: a high surface is one where the detail sits a click down rather than one with the detail removed, and every headline must reach its breakdown and then its grain, so a reader descends exactly as far as their doubt requires. A summary with no path down is an assertion; grain with no summary is homework. A `## The set tells one story` section carries the cross-surface half: order the surfaces along the path the business runs, one canonical spelling of a measure everywhere a summary speaks, every surface ending in a so-what, and blocks that only reconcile two sources folded out of the arc.

### 2026-08-13: The version marker, the disclosed check, and the doctrine amendment

- **The absolutes were spent, on purpose.** Five public surfaces said the skills send nothing anywhere; the disclosed version check made each one false. The maintainer ruled that keeping the feature and amending the surfaces beats keeping the absolute and flying blind, on the reasoning that the words on the surfaces were promising more than "ethical telemetry", they were promising zero, and that absolutist copy blocks every future signal forever. The instrumentation doctrine now states the narrow exception (a version check that serves the user, disclosure as part of the feature, opt-out enforced in the command, no identity ever, never blocking) rather than being silently contradicted. Rejected alternatives: shipping the check without the capture (keeps "no telemetry" literally true, loses the structured signal, still breaks "runs entirely in your environment"); the marker alone (preserves every absolute, keeps the maintainer blind and the user uninformed of updates). The deciding line, the maintainer's: the trigger is a skill run and the payload is the skill name and version, so the honest fix is claiming exactly that, everywhere.
- **The check's contract lives in the command, not in prose.** The adversarial review's sharpest cross-cutting finding: the opt-out, rate limit, and fail-silence were promised in prose while the command enforced none of them, and the suite's own authoring standard calls a prose-only hard rule a hope. Every guarantee moved into the one-liner (env guard, stamp-file freshness test, mkdir, 10s timeout for measured ~8s cold starts, trailing true). Same-day corollary: the site's displayed version stopped being a stamped constant and became a runtime read of the VERSION file (lib/version.ts), removing a sync surface instead of enforcing it.
- **The analytics tell the truth about their own limits.** One shared daily stamp per home directory means the skill property records the first skill run that day, not popularity, and the denominator is home directories, not people. That bias is documented in the event plan rather than left for a dashboard reader to discover, and the event runs with person-profile processing off so the synthetic actor never accretes an identity.
- **feature-design will be the eleventh skill, standalone.** The evaluation agents recommended a mode of frame (cost, promise-spine, reversibility); the maintainer's challenge overturned it and the challenge held: frame-at-product-altitude and feature-design share the declare-and-audit mechanism but differ in subject, evidence base, and reader, and a mechanism shared is not an identity shared. The survey's core finding stands either way: auditing a proposed design against the actual repository at authoring time is unserved by any surveyed tool, all of which check post-implementation and resolve contradictions by changing the code. Rejected: the mode (buries the differentiator behind a product-intent name); nothing (the gap is the suite's one lifecycle hole). Ships with a sixth promise; both public audits regenerate when it lands.
  - **Addendum, 2026-08-14.** Shipped as decided: feature-design is the eleventh skill, hardened by two reviews and a dogfood run, and both public audits regenerated in the same branch (foundry-2026-08-14 safe to ship with zero risks after the one confirmed risk, a Next.js Server Actions DoS, was fixed in-branch; perch-2026-08-14 ready to ship, risks noted).

### 2026-09-02: The keep-alive that kept nothing alive (and the contract that replaces it)

Supabase paused this project's backend eight days after a daily keep-alive ping was added for exactly that purpose, and every one of those pings had reported success. Two independent defects, either of which alone was fatal.

- **The call never happened.** `app/api/health/route.ts` pinged Supabase with `supabase.auth.getUser()` and treated the expected `AuthSessionMissingError` as proof of a round trip. It is not. In `@supabase/auth-js` 2.110.2, `_getUser()` with no JWT goes through `_useSession`, and when there is no `access_token` it constructs and returns `AuthSessionMissingError` before reaching `_request` (`GoTrueClient.js:2657-2659`). Verified rather than reasoned: a fetch spy around the same client construction counts zero network calls, and pointing the client at a hostname that cannot resolve still yields `200 {"ok":true}`. The endpoint could not distinguish a healthy Supabase from one that does not exist, because it contacted neither.
- **Auth traffic was the wrong target regardless.** Supabase documents the criterion as "user database activity", specifically "a few user requests to the database each day". Whether auth-API calls are silently counted is not documented either way, and community keep-alives report that pinging the auth health route works, so this is stated as the reason the target moved rather than as a proven exclusion: a query that reaches Postgres is the reading that cannot be wrong. This project's Supabase is auth-only by the 2026-07-12 decision above (no tables; reports stay JSON files), so there was nothing for a ping to query even in principle.

The fix keeps the auth-only posture and still reaches Postgres: a SQL function `public.ping() returns timestamptz as $$ select now() $$` with `grant execute` to `anon`, stored data zero, and the route calls it through PostgREST. The health contract is now deliberately strict. Healthy means Postgres RETURNED A TIMESTAMP; a returned value is the one outcome nothing but a real query can produce. It explicitly does not mean "the route did not throw", and it does not mean "an error came back carrying an error code", because a missing function answers PGRST202 straight from PostgREST's in-memory schema cache without the database being touched. Both of those weaker readings were satisfied by the broken implementation.

The generalizable lesson, and the reason this is recorded at length: the assertion encoded the intent, not the invariant. The route asked "did the call return without a transport error" and the scheduled workflow asked "did the app answer 200", and a keep-alive that keeps nothing alive passes both. Eight consecutive green runs were measuring Next.js. An assertion a broken system satisfies is not an assertion, and the only honest test of a keep-alive is one that fails when nothing was kept alive. Rejected alternatives: `getUser()` with a dummy JWT (takes the branch that does call out, but stakes the whole mechanism on an internal library branch, which is what failed here); a select against a nonexistent table (an API request that PostgREST answers from cache, so still no database activity); adding a real table (storage in a project whose stated design has none, for no gain over the function).

The adversarial review of the fix then found a defect worse than the one being fixed, in code that had been there since July. `/api/health` built its client with `getSupabaseServer()`, which reads cookies, and the Supabase client resolves an access token before every request. A forged `sb-<ref>-auth-token` cookie holding a long-expired session (the project ref is discoverable from any magic-link email) turned one unauthenticated GET into two outbound Supabase requests, the second a refresh against the most rate-limited endpoint Supabase has, whose limit is shared with real `/reports` sign-ins, plus two full `AuthApiError` stack traces into the logs per request. A public URL was an amplifier and a log-flood vector. The fix is to read no cookies at all: `getSupabaseAnonymous()` is a session-free client, because a health check has no business acting as a user, and it carries the `AbortSignal.timeout` the cookie-reading constructions still lack (REL-01). Four smaller review findings landed with it: the strict check parses the timestamp rather than testing truthiness, since `[]` and `{}` are truthy and a `returns void` redefinition would return one of them from a healthy database; `error.code ?? "no-code"` was dead, because postgrest-js sets `code: ''` on transport failure, not undefined; the comment wrongly grouped a missing EXECUTE grant with the no-round-trip cases, when 42501 is raised by Postgres and therefore IS activity; and upstream-controlled strings now reach the log flattened and length-capped so a log line cannot be forged into looking like several.

A second review round on those fixes verified them against a real Postgres and PostgREST stack (the anonymous client makes exactly one outbound request and zero auth calls; the cookie-reading control reproduces the original defect precisely; a scalar `timestamptz` RPC does return a bare JSON string, so the strict parse is not a regression) and found one thing the fix opened rather than closed: the endpoint had become an unauthenticated database-load lever, public, uncacheable, and rate-limited by nothing. Before the rewrite an anonymous GET made no outbound call, which was the bug; after it, every GET was a real Postgres query on a free-tier pool that live sign-ins share. The chosen bound is an in-process throttle, one real query per minute per machine with the last verdict served inside the window. A shared-secret header would be tighter and was rejected for this ship on cost of coordination: it needs a secret set in two repos, and the daily ping sits many orders of magnitude outside the throttle window, so the keep-alive always performs a real query and only abuse is served from cache. The throttle state is module scope, so a Fly auto-stop resets it and a cold start always probes for real.

Operational coupling worth knowing: the function is created by hand in the Supabase dashboard, so the route ships ahead of its dependency and reports 503 until that SQL runs. That is the intended failure mode, loudly wrong rather than quietly green, and it is tracked in TODOS.md as a maintainer step.

### 2026-09-17: The public brand tab rendered its own machine-readable sign-off

Craig found it on the live site. `/behind/brand` opened with "Status: approved Approved by: Craig Martin Approved on: 2026-07-16" as a single run-on sentence, followed by a sentence explaining to the reader that those three lines are the sign-off the `brand-voice` skill reads. A visitor has no use for either. Worse, it read as a log entry pasted onto a brand page, which is precisely the register `brand-voice` forbids on a user-facing surface.

This is the same defect class as the 2026-07-16 `/behind/product` leak, which rendered the raw frame publicly, and the fix then was `stripSection` plus an opt-in at that one call site. That shape is why this survived: the projection was a thing a page could remember to apply, and the brand page never did. `stripSection` also could not have reached this content, because the approval header is loose lines under the H1, not a `## ` section.

Two changes, both structural rather than per-page:

- **The projection moved into `readDoc()`.** That function exists only to feed public pages, so stripping there makes leakage impossible by construction instead of conditional on a call site opting in. A new public doc tab is now safe by default, which is the property the previous fix lacked.
- **Block-level markers.** `stripInternalBlocks` drops `<!-- internal:start -->` / `<!-- internal:end -->` spans, completing the granularity ladder the `document` skill's projection rule implies: a file can be public, a section inside it private, and now a few lines inside a public section private too. Markers beat pattern-matching the prose because the intent is declared in the document rather than inferred by a regex that a reworded sentence defeats. An unterminated start marker drops the rest of the file on purpose: failing closed on a privacy marker is the safe direction.

The approval header stays exactly where it is, at the top of `BRAND.md` in its documented shape, because that is where the skill looks for it. Only the public projection drops it.

The sibling sweep found one latent instance of the same bug: `DESIGN.md` is whitelisted in `readDoc`'s ALLOWED set and carries its design tokens as YAML frontmatter, so the first public page to render it would have printed the raw token map as a paragraph. No page renders it today, so this was a landmine rather than a live defect; `stripFrontmatter` now handles it in the same place. The skill detail pages were checked and are clean, since they already parse frontmatter through `parseFrontmatter`.

Verified against the running build, not the source: both tabs rendered from a production server, the brand page now goes straight from the heading to the identity sentence, the product page is unchanged, and neither page's HTML contains a marker or the word "Approved". The two strip functions were unit-exercised separately, including the no-frontmatter, horizontal-rule, and unterminated cases, because the frontmatter path has no page exercising it yet.

## 2026-09-22: What the motion layer taught, and what a critic argued that the fix does not answer

The hero's glow came out this morning and a measuring band went in. By the
afternoon the second audit had cost the site a point, and eleven of its
seventeen findings were the morning's work. Three of those are worth keeping,
because each one is a class of defect rather than a slip.

**A token that names the wrong namespace is worse than no token.** DESIGN.md
told the next agent to write `class="duration-quick"`. Tailwind v4 resolves
`duration-*` against `--transition-duration-*`, and the tokens were declared as
`--duration-*`, so the class emitted nothing at all: no error, no warning, an
element that simply does not transition. The design record was actively
instructing a dead write. Two lessons, and the second is the sharper one.
First, a token's name is an interface with the framework, not a label, so it is
verified by using it and looking at the emitted rule. Second, the check that
"proved" the class existed was itself the bug: Tailwind was scanning the whole
repo including the TODOS entry describing the class, so grepping the built CSS
for `.duration-quick` found a rule generated from the prose complaining that
the rule did not exist. A build that reads its own documentation as source can
confirm any claim made about it. The real check was a probe page under the
scoped source list.

**The default is the value that ships.** Naming four durations moved three
rules. The other fifty-one transitions kept running at Tailwind's untokenized
150ms, which matched no token and which no one had chosen. A token system whose
tokens are opt-in documents an intention; `--default-transition-duration`
pointing at a token is what makes it the behaviour. One line, fifty-one
elements, no component touched.

**A leftover fade is a lie about where a thing ends.** The lattice carried a
radial mask from when it ran full-bleed. Inside a 168px band the mask left it
drawn for the top 60px and faded to the ground for the rest, so a reading in
the lower two thirds snapped to a graduation that was not there, and the bottom
edge the design record claims lands on the panel dissolved before reaching it.
Nothing in the source said so; it took measuring the brightest pixel per row
down the band (203 at the top, 88 by y=70) to see it. When an element is
re-bounded, every softening that existed to fake a boundary is now a defect.

**And the part the fixes do not answer.** A fresh critic, given only the
screenshots and the anti-goals, argued that the band is decoration in better
clothes: nine columns by three rows graduate no quantity, so the crosshair
reports the pointer's position back to the pointer, and the honest tell is that
the band is dropped below 1024 with nothing lost. The earlier defence here was
that snapping to a graduation is a measurement rather than an ambient wash.
That defence answers the wrong objection. Snapping is a measurement only if the
graduation graduates something, and on this page it does not. The decision is
recorded in TODOS as Craig's, with the two shapes a fix could take, because the
choice between cutting the band and making it plot the audit's own dimensions
is a product-thesis call and not a defect to quietly resolve.

## 2026-09-22, later: what the review pass caught that four passes before it had not

Units A to C went in with gates green, measurements taken, and a rendered critic
run. Then three fresh sub-agents, one angle each, found twelve real defects,
two of them regressions those very units had introduced hours earlier. That
ratio is the argument for the pass, so the mechanics are worth recording.

**A `git add -A` with a sub-agent running is a footgun.** The reviewer auditing
the build had write access and reverted three lines in `app/globals.css` to
build the unscoped comparison. A docs commit ran `git add -A` a hundred seconds
later and swept the transient edit in, so the branch tip shipped unscoped
Tailwind, shipped a numbered palette class again, and failed the gate the same
branch had just added. Two agents found it independently; the one that caused it
worked out the interleaving from timestamps and, notably, refused to run `git
checkout --` to satisfy its own clean-tree instruction, on the grounds that a
clean tree would have left the branch definitively broken with nothing to
notice. Leaving the file modified meant the next `git add -A` would restore it.
The rule this earns: while a sub-agent with write access is running, stage
explicit paths, never `-A`. The deeper point is that the gate is what caught it.
A claim in a commit message survived; the artifact check did not.

**An acknowledgement can erase the thing it acknowledges.** Unit A replaced a
blanket reduced-motion transition kill with a substitute acknowledgement, on the
argument that removing the confirmation of a press is the off switch the design
record disclaims. The substitute set `.press:active`'s background to
`--color-ink-raised` globally. On the two bone CTAs that is `#14191f` text on
`#1e2530`: **1.15:1**, a label invisible while pressed, for reduced-motion users
only. The other half of the same rule, a border change, was a no-op because
those buttons already sat at that border colour. A rule written for one surface
and applied to a class used on three is the whole story, and the specific trap
is that `.press` was doing double duty for a light plate button and a bare text
button, which cannot share a background change.

**Deleting the optimisation fixed two bugs and shrank the file.** Unit B had
moved the layout read off the scroll handler behind a cached rect and a stale
flag. The cache was wrong twice: crossing below 64rem cached the
`display: none` band's zero rect and cleared the flag, so the crosshair was dead
after any window maximise; and a font swap moved the band 8px with no resize and
no scroll, so the reading sat a whole row from the cursor while still landing on
a graduation, which for an instrument is worse than landing on nothing. Both
vanish if `apply()` simply measures inside the frame every time. The property
the optimisation existed to protect (no synchronous layout on the scroll path)
comes from the rAF scheduling, not from the cache: 20 scroll events still
produce zero synchronous reads and one read in the following frame.

**Two sources of truth for one lattice is the band's recurring defect.**
`ROW = 56` in JS against `3.5rem` in CSS agree only at a 16px root font size. At
Chrome's "Large" the band held three 70px rows while the snap stepped by 56, so
the reading landed up to 28px off a drawn line. The comment above the constant
warned that the crosshair "lands on nothing if they drift apart" while being the
thing that made them drift. The fix is to derive the row from the measured box,
so CSS owns the pixels. Same class: the snap range admitted one index past the
last drawn graduation, which put the line on the field's own clipping edge, so
the crosshair vanished in the bottom strip of the band, exactly where a pointer
heading for the terminal sits.

**Nineteen percent of the stylesheet was a plugin nothing used.** Nothing
references `prose` or any `prose-*` utility; the only real class is the
hand-written `doc-prose`. The entire `@tailwindcss/typography` block was being
generated from the English word "prose" in two page strings, and it carried the
one shadow left in the build, a `kbd` `box-shadow` the anti-goals ban outright.
Removing the plugin dropped 12,002 bytes from the emitted stylesheet, measured immediately before and after that one change. The general
lesson is the one unit C was already about, one turn deeper: scoping source
detection shrinks prose-generated CSS but does not by itself close it, because
Tailwind reads a scanned file's whole text, comments included. A code comment
recording that a softening was removed ships the rule back. Naming the removal
is enough to reinstate it, which is a genuinely funny way to be wrong and took
three builds to see, because the comment explaining the defect was causing it.

Two corrections came out of closing it, and both are the same discipline as the
rest of this wave. Scanning all of `lib/` to keep one file's class strings alive
minted `font-bold` out of a sentence in `fonts.ts`, so the scope is the file,
not the directory. And an `@source not` excluding stylesheets, written on the
assumption that `app/globals.css`'s own comments were minting rules, changed not
one selector when a build was diffed against it: Tailwind v4 processes a `.css`
file as CSS and never scans it for candidates. The line was removed rather than
kept as harmless belt-and-braces, because a directive that does nothing is a
claim the artifact disproves, which is the exact failure this wave exists to
stop. The prose in a stylesheet is safe; the prose in a `.tsx` is not.

And then the claim that came out of all that, "zero prose-minted classes", was
itself false, which is worth more than the fix. It was checked against the list
of sixteen names the audit had named, not against the artifact, so it verified
the instance and missed the invariant, which is the error this wave has now made
in three different places. The next review round extracted all 526 class tokens
from the built stylesheet and checked each against every `className` in the
repo: twelve ship that nothing uses, and three of them are `.ease-entrance`,
`.ease-exit` and `.ease-draw`, minted from the `<code>` tags this wave added to
`/behind/design-system` to document those very tokens. One of the twelve settles
the strategy question for good. `.resize` comes partly from
`window.addEventListener("resize", ...)`, which is live code and cannot be
reworded, so rewording closes single cases and can never close the mechanism.
The lesson is the one this wave already learned about the palette and then
declined to apply to its sibling: a property you want to hold is asserted by a
gate, not by a sweep, because the sweep is only ever as wide as the list you
thought to write down. The gate here is mechanisable and is now the next unit,
paired with the unenforced token-mirror check, which has the same shape.

**And a gate is only as good as the forms it was attacked with.** The new
palette check was defeated by 13 of 16 real emitted forms, because a palette
class is bare only in the simplest case: every variant prefixes it and several
utilities infix it. All of them resolve to `var(--color-<palette>-<n>)`, so the
variable is the assertion that holds. The class pattern stays because it names
the offending selector in the failure message, which is what makes the failure
actionable. Writing the check was not the work; generating the sixteen real
forms through the installed Tailwind and injecting each one was.

## 2026-09-22, third round: the same mistake, three times, in three disguises

The band took three review rounds after its own fix wave, and the interesting
part is that all three rounds caught the same error wearing different clothes.

Round one: a defect was verified against the sixteen class names the audit had
named, rather than against the built stylesheet. Twelve prose-minted utilities
were missed, three of them minted by the page this wave added to document the
motion tokens.

Round two: a stagger-delay fix was verified by reading the selector and
believing it. `:nth-child()` counts every child regardless of `:not()`, so
`:not(.hero-field):nth-child(1)` matched nothing in the container it was written
for, and the panel kept arriving at 100ms while a commit message and a checked
TODOS entry both said 40ms.

Round three: the far-edge reading was verified by checking `--cy` and
`getBoundingClientRect`. Both were correct. The pixel was not. The line landed
exactly on the panel's top border, and the panel is a stacking context through
its own entrance transform, so it painted over the reading. Geometry is blind to
occlusion in precisely the way it is blind to clipping, which is what the same
measurement had already failed to see one round earlier.

**The rule: verify in the medium the defect lives in.** A CSS class that ships is
checked in the emitted stylesheet, not in a list of names. A selector's effect is
checked on the rendered element, not by reading the selector. A line a person is
supposed to SEE is checked by sampling the pixel, not by reading the rectangle it
claims to occupy. Each of those is one step further from the source than feels
necessary, and each is exactly where the defect was sitting.

Round three also killed a justification that sounded airtight. "The lattice
cannot overflow, it is a background on an inset-0 child" ignores that the child
is transformed by its own entrance animation, and a transformed element paints
its background wherever it has been transformed to. Unclipping the band on that
reasoning let the lattice fringe 8px above it for 200ms on every load, let the
registration tick hang 444px outside the far corner, and falsified DESIGN.md's
"bounded to the field" without touching DESIGN.md. The fix that works keeps the
snap unclamped, so the instrument still reports the nearest graduation, and
clamps the DRAWN position to the band's last pixel instead, so the line lands on
the panel's edge from inside a box that is still clipped. The two axes differ by
one pixel, and that is a border-box fact rather than a bug: the panel's right
border sits inside its width while its top border sits on the band's bottom edge.

## 2026-09-23: the crosshair is cut, and why the craft argument lost

The measuring band went in on 2026-09-22 to replace an ambient amber glow the
anti-goals banned, and it survived four review rounds of hardening: the mask,
the scroll path, the breakpoint gate, the latch, the row derivation, the snap
range, the clipping, the stacking context. Every one of those was a real defect
and every fix made it more defensible against the anti-goals as written.

It was cut anyway, and the two reasons are worth keeping because neither is in
any anti-goal list.

**A crosshair is a gunsight.** That association attaches to the mark regardless
of what the geometry means, and it is not one this product should carry. No
amount of correctness in the snapping answers it, because the objection is not
about whether the instrument works. Every critique this surface received was
argued on craft terms and none of them raised this, which is the tell: a review
loop optimises the thing it is pointed at and cannot tell you the thing should
not exist.

**It lived in one corner of one breakpoint.** Below 64rem the band was
`display: none` and nothing was lost. Three rendered critics kept saying a
version of this and the session kept answering the narrower question. An element
that can vanish on a phone with no loss is carrying nothing at 1440 either.

What replaced it is what was already there: the terminal types a real command
and ends on a verdict. That is motion that argues the product's claim rather
than decorating it, and it works at every width.

**The lesson, and it generalises past this surface: an element that has to be
argued for is usually decoration with a good lawyer.** The effort spent
defending the band is the signal that should have been read earlier. The cut
also took 2,197 bytes of CSS and an entire component with it.

## 2026-09-28: the TODOS.md standard ships with its validator

`reference/todos-spec.md` defines the shape of a project's `TODOS.md`, and `scripts/todos/` is its reference implementation. Both live in Foundry, not in the app that will consume them, because a standard without a validator drifts (the survey of twenty real files found every legacy shape the spec now names), and because any Foundry user can lint their own file with it.

**The parser is lossless, not a tolerant markdown reader.** Every node is a line span into the original lines, so `serialize(parse(x)) === x` for any input, and a move edits spans and re-renders nothing. The reason is the write path: a reorder is left as an uncommitted edit to a file someone else's commit will pick up, so it must not touch a single unrelated byte. A parser that normalized on the way out would have made every move a whole-file diff.

**The checklist and the linter cannot disagree.** A test parses the spec's conformance table and compares it, id and severity, to the linter's registry. The alternative was a prose promise that they match, which is how the twenty files drifted in the first place.

**Rejected: a `Profile`-style hidden id comment per item.** Identity is section, date and normalized title, with the file hash as the concurrency backstop. Ids in the file would show up in every human's diff and rot when someone copies an item.

**Rejected: TypeScript for the reference.** The repo's engines pin Node 22, where type stripping is not on by default, and every existing script here is `.mjs`. Plain ESM with no dependencies runs anywhere `node` does.

**What the review found.** Three adversarial passes, each over the previous pass's fixes, found reproducible defects every time, and the later ones were mostly second-order: the fix that made plan-path matching exact turned an unchanged file into a failure when a path sat next to punctuation; the fix that made a duplicated group name a conflict made every item under it immovable. Most of the first pass sat at edges the tests shared an assumption about: every fixture had a final newline, no fenced children, and no overlapping duplicates. Each has a regression test now, and the tests assert the invariant (an unchanged file always passes `preserve`) rather than the instance.
### 2026-09-18: The launch checklist, audited instead of adopted (cookie-free over a banner, no terms page, no sticky CTA)

A 20-item "your site is not finished" checklist (custom 404, meta on every page, OG image, sitemap, privacy, cookie banner, sticky mobile CTA, and so on) was run against the site as a question, not a to-do list: each item checked against the code before deciding whether it applies. Twelve were already met, and the four real gaps became Phase 18 (plan: `~/.claude/plans/foundry-site-production-readiness.md`). Three decisions with reasoning, so the list is not re-adopted wholesale next launch cycle. (1) **Cookie-free analytics, not a cookie banner.** posthog-js defaults to `localStorage+cookie` persistence, so the analytics cookie is the only thing that creates a consent question on this site; switching persistence to `localStorage` removes it at the source, and the remaining Supabase session cookie is strictly necessary for the sign-in gate. A banner is friction that exists to satisfy a problem the site can delete. Cost accepted: returning anonymous visitors get a fresh distinct id once, a one-time uniques bump that must not be read as growth. Legal confidence is moderate (US-hosted free tool, no advertising, no cross-site tracking; not legal advice); the product call is firm. (2) **A privacy page, not terms and conditions.** The software's terms are the MIT license already in the footer; terms become necessary only if `/reports` turns into a paid or contracted service. The privacy page is owed regardless: the site collects sign-in emails and analytics, the skills run a disclosed daily version check, and the only disclosure today is a paragraph in CLAUDE.md, which a user cannot read. (3) **No sticky mobile CTA and no loading skeletons.** The conversion action is copying an install command into a terminal, which does not happen on a phone, and nothing on the site is slow enough to skeleton. Rejected framing: treating the checklist as the production-readiness bar. It is written for lead-generation sites, and its legal-and-discoverability third is the only part that generalizes; the self-audit's open medium findings (no alerting receiver, zero application tests, no ruleset on main, private reports in a public repo) outrank everything on it and stay the real backlog. Also decided: the self-audit is not regenerated for this unit, because a static privacy page adds no trust boundary and the analytics change narrows the surface; the regeneration folds into the next release roll-up, recorded here so the deferral is not silent. Decided the same day (Craig): one PostHog project per product is the workspace standard (`~/code/CLAUDE.md`), including Save & Savor and Trace, so the cookie-free step stands and the studio site's documented cross-subdomain visitor stitch is retired rather than extended here.

## 2026-10-06: the anti-goals become checkable, and the site meets three of them

Craig approved a rewritten Anti-goals section on 2026-10-05 (the foundry addendum of the workspace anti-goals proposal), plus three code fixes: one tracked-caps kicker, an 11px floor, a 68ch measure. The `/pr` run carried those three rules to every sibling page, because the render critic and two code passes showed the approved fix list had named only the instances the first audit saw.

**Kickers above a heading are removed when they repeat it, and become plain labels when they carry words the page needs.** "Report history", "Example reports", the deck's second "Behind the Build" and the skills directory's "The Foundry suite" repeated their heading or the page name, so they went. "Behind the Build", the deck's slide categories and the /unlock, 404 and error labels keep their words in plain mono. Rejected: deleting every label, which loses the hub's name; and restyling each one in place, which keeps the eyebrow grammar the 2026-07-13 entry calls the site's biggest AI tell.

**Section labels that were the section's only heading become real headings, styled by layer.** On the marketing directory they use the display face, as the home page's section headings do, because a mono semibold h2 matched its own h3 tiles and the amber skill names outranked it. On reports they are 16px mono semibold, one step above the 12px row labels. Rejected: the branch's first version, mono 14px in the body color, which a review measured as identical in size, weight and color to the paragraph under it.

**The 68ch cap is for prose only.** Applied to a mono evidence box, it measures in that box's own font and stops the box short of its panel, and the code inside wraps 48 to 54 more lines per report. Where a paragraph carries its own border, the cap goes on an inner span so the border keeps full width.

**The severity strip shortens two names instead of shrinking its cells.** At 11px, CRITICAL overran its cell at 376 to 391 and 840 to 879px wide. Rejected: cell padding px-1, which fixed the overflow and raised the detector's cramped-padding count from 2 to 7; and normal letter spacing, which still overflowed at 376 and 840. "crit" sits beside the existing "info", at every width, because the home specimen's cells are too narrow for the full word until well past tablet width. The full name stays in an sr-only, select-none span, so screen readers hear it once and a copy gives one word per cell.

**Open, and Craig's call.** The same critic found that the site still breaks several new lines, and that some of those lines contradict older sections of this file: stacked bordered cards against nearly every list, the report head order against the report section's drivers-under-the-stamp, hues outside a report against the Colors exception list, mono page titles against the display-heading line, and the detector's 80-character line target against a 68ch CSS measure. They are recorded as eight questions in `~/.claude/plans/foundry-site-anti-goals-conformance.md`, not resolved by rewriting an approved line. Craig settled all eight the same day; the next entry records how.

## 2026-10-06: the eight conflicts settled, and the site brought into line

Craig answered all eight open questions from the conformance plan the same day, taking the recommended side each time. The design record changed first, in one commit, and then each question got its own code commit. The reasoning that is not obvious from the answers:

**A list has two forms, and the fill decides which.** "One bordered block divided by 1px rules" covers the report's finding lists and the install methods, which carry a raised fill and so need a full hairline frame to give the fill an edge. Lists on the page ground (Six promises, The method, Reach for it when) keep rules top and bottom only, because a side border there frames nothing. Rejected: forcing one form everywhere. Full frames on the page-ground lists would add boxes the anti-goal is trying to remove, and bare rules around a filled list leave the fill floating.

**The scorecard comes before the drivers, and the posture is never clipped.** The anti-goal's first screen is stamp, summary and scorecard, so the drivers moved under the scorecard and DESIGN.md's report section ("The report reads like a triage tool, not a document") moved with them. Measured on the built site at 390x844, the severity strip now ends at 843 (Perch) and 832 (Foundry), inside the first screen; the gate notes fall below. The posture is the audit's own output, so it is not shortened to fit; the scorecard lost its outer frame and the example banner became a plain line instead, which is what bought the room.

**The hue license is a named list, not a description.** "Framed as a report excerpt" kept being argued case by case, so the Colors section and the anti-goal now list the six places by name, and the three-verdict ladder gained the visible frame its entry claims. `/unlock`'s form error is not on the list and still borrows the `critical` token; the real gap is that the palette has no error role, which stays a separate design entry rather than an exception added here.

**Page titles follow their layer, and a skill page's title is its command.** Brand-layer titles moved to Archivo Black. Report names and deck slide headings stay mono, because they are instrument output. Craig's answer did not name the skill pages; their title is the command a reader types (`/production-audit`), and amber mono is already this site's one style for a command, so the record names it as the third case instead of setting a command in the display face. This is the one wording in the PR that goes past an answer, and the PR says so.

**The measure is a character count, because `ch` is the width of a zero.** `max-w-[68ch]` rendered about 91 characters a line in sans and 83 in the serif doc prose. Two tokens replace it, each measured against real text to land near 75: `measure` at 58ch and `measure-serif` at 61ch. Mono evidence (code, paths, quoted output) is not prose and is not capped. Capping it was tried in the previous PR and it wrapped the code inside 48 to 54 more lines per report.

**The decorations went and the marks were named.** The terminal's window dots and the dash bullets went; nothing reads differently without them. The drawn section rule and the stamp's corner ticks stay and are named in Components as marks, so a critic that reads only the anti-goals is told they are intended. The "seam" the critics keep reporting one viewport down every page is the film grain, `body::before`, which is `position: fixed`: a full-page capture renders a fixed layer once, at the top. In a live browser scrolled past one screen, the grain measures the same at document y 1500 to 1780 as at the top, so the seam is a capture artifact. Whether the grain itself is decoration under the phone line is still open; DESIGN.md's Elevation section codifies it, but nothing names it as a mark.

**Kept as they were.** The `content-hidden-at-rest` suppression stays (the detector accepts no narrower form for that rule). "Ship on a verdict, not a hope." stays; the two "real" slogans went.

## 2026-10-07: decisions get their own section in a plan

**Decision.** `phase-plan`'s template carries `## Decisions needed` between Kickoff decisions and Open questions: what the human must decide, as numbered items with the question in bold, `[x]` for the one recommended default, `[ ]` for the other options, no options for a free-text answer, and a `Decided YYYY-MM-DD:` line once settled. Going ahead on an unanswered default is recorded as an `Unanswered YYYY-MM-DD:` sub-bullet, never a `Decided` line, and a decision the unit cannot start without gates its index entry. Open questions keep what anyone else owes. The maintainer approved putting it in the suite on 2026-10-07: a plan that calls out its open decisions is still a valid plan.

**Reasoning.** A human reads their own input to a plan first and rarely the rest, so decisions buried in prose get answered late or not at all. The fixed shape is also machine-readable: a tool can render the decisions first and collect the answers, and an unanswered decision stays visibly unanswered instead of reading as agreement. The template states the grammar in prose and carries no worked example inside the section, because a plan copied from the template that kept the example would show invented decisions as open.

This is not elicitation, which the suite rules out (no skill elicits by questionnaire): the section lists decisions the work itself raised, each option-bearing item with the agent's recommended call and a free-text item naming the question the work raised, and does not ask the human to supply intent.

**Rejected.** Keeping human-owed items in Open questions with a "the human" owner tag, the previous shape. It put the human's input in the same list as a pending review or an external reply, in no fixed form, so a reader had to scan every open question to find their own and a tool could neither render them first nor tell an answer from silence.

## 2026-10-07: v0.2.1, released on a self-audit that had to be earned

**Decision 1: the self-audit's counts come from a generator, and fixed findings stay in the record.** The 2026-08-14 report's stats were typed by hand and disagreed with its own findings (confirmed 1, downgraded 5, against 0 and 4), and its one confirmed risk was deleted after it was fixed. The 2026-10-07 report is assembled by a script that computes every count from `findings[]` and runs a consistency check the repo's invariants script does not yet run (unique ids, resolving references, reconciled stats, notes and a method on every downgrade). A finding the release fixed stays in `findings[]` with "Fixed in this release" in its impact, because a record that deletes what it fixed cannot be audited later. Rejected: setting `auditedCommit` to the fixed commit, because the findings cite the audited commit's line numbers.

**Decision 2: the mobile gate was fixed, not re-rated.** The audit's runtime pass failed the gate on main (deck dots, large-text clipping on the hero, inline code at 320). Craig chose to fix it in the release rather than ship "at risk" on a clipped call to action. The gate is reported at risk after the fixes, not met, because large text still scrolls five routes sideways and no real device was used.

**Decision 3: sign-in lives on one host.** `SITE_ORIGIN` now names the canonical host and fly.dev redirects `/unlock` and `/reports` there, because the PKCE verifier cookie is host-only and a sign-in that starts and finishes on different hosts fails. `/auth/confirm` is not redirected, so an in-flight link still verifies; its session stays on fly.dev, so that user signs in again. Rejected: a fly.dev-wide redirect, which would break the keep-alive and any client pinned to `/api/*` there.

**Decision 4: a target with no text is sized in px.** Text-only zoom scales rem, so rem-sized deck dots grew off a phone at 200% text. DESIGN.md Layout & Spacing now says a target is its own box (never a grown pseudo-element hit area, the cause of the deck's 7-of-9 wrong-slide bug) and that a textless target is sized in px. Rejected: 44px-wide dots, which do not fit nine across beside Prev and Next at 320.

**What the reviews caught that the author did not.** Every round of fresh review found defects in the previous round's fixes: the deck's Next button outside the deck at 320 (the page-level overflow probe could not see it), `overflow-wrap: anywhere` splitting a CLI flag at desktop widths, a report URL that pushed the new report page sideways at large text, a docs claim that old links "still land", and four places where the release record said more than the evidence. The probe now checks deck buttons against the deck box.

## 2026-10-15: one home per meaning, and the gate shrinks to one line

A writing-for-agents review of all eleven skills found the bulk was not boilerplate (about 13%) but steps restating their own reference sections, branch-only content every run reads, and Red flags sections that called themselves "not new rules". The pass gave each meaning one home: steps keep the action and its Check, reference sections keep the definition, and content one branch reaches moves to a sibling file inside the skill's directory (an install ships only that directory). SKILL.md words fell 19% across the suite.

**The gate lost its anti-bypass argument.** "This skill's worth is its process..." loads only after the skill is invoked, so it cannot stop the bypass it names; the caller's rule in `skill-authoring.md` and the README is where that argument works. The gate keeps the observable tell: announce, a todo per step.

**What the review caught.** A cut-only pass looks safe and is not: the first diff review found whole sections deleted with no home (feature-design's six-entry declaration, phase-plan's plan-directory rule), and a move that stranded `--quick` runs without the kill list, because they never reach the Phase 2 step that now passes it. The angle that found them was "for each removed sentence, find where its meaning still lives". It also surfaced a real defect that predated the pass: the audit's subagents were told to rate severity against a rubric they were never given.

**Trade-off accepted.** The site renders only SKILL.md, so `/skills/production-audit` no longer shows the rubric, and `/skills/document` no longer shows the hub, deck and sanitization rules. The sibling files ship with the install; the page is a view of the entry file.

## 2026-10-16: a public readiness checklist, routed to the skills that own each gap

A widely shared "production readiness checklist" (194 items with a friend's expansion) was mapped item by item against the suite. About a third was already covered, about a third was missing and belonged in a skill, and the rest was outside the suite (compliance programs, billing features, staffing) or not a checkable property at all (who wrote the schema, whether code is readable). Every in-suite gap was routed to its owning skill, checked against that skill's text before it was placed.

Decisions, with the alternatives they beat:

- **Declarations live with their owners, checks live in the audit.** Buyer commitments and recovery targets are declared in `foundry`'s release policy, and the regulatory regime and authentication factors on `frame`'s security lines; `production-audit` checks the system against them. The alternative, the audit inferring them, fails because contracts are not in the repo. `check` never proposes a commitment for the same reason.
- **A privacy policy that disagrees with the code is flagged, never repaired.** `document` repairs docs to match code, but a legal page edited by an agent is a worse defect than a stale one.
- **Security runs as separate passes.** Adding the authentication lifecycle table, the egress map and the tool authority table to one subagent would have loaded nine obligations on one context, which is the depth collapse the fan-out exists to avoid. The dimension count stays at eleven; the passes share the `SEC` prefix.
- **Core dimension rows live in `core-dimensions.md`, not in `subagent-brief.md`.** The brief goes verbatim to every subagent and every skeptic; putting every dimension's rows there tripled what each one reads. Each subagent now receives only its own section.
- **The invariants script stays repo-only for now.** It was bundled into the skill for a few hours, and the diff review showed it fails correct adopter reports: a waived `not-met` gate, a quoted em dash, a quoted `/Users/` path (the last two are this repo's content rules, not audit rules). Fixing that properly needs a schema change, which is the skills-analysis plan's Unit B step 2, so the bundling went back there.
- **No report join yet.** A first plan joined a readiness map to audit reports (a v5 schema with per-concern coverage rows). It was cut as more machinery than the request needed; the map ships as a pointer index in the next PR, and the join waits until the map earns it.

## 2026-10-16: the readiness map is a pointer index, with no statuses yet

`reference/readiness-map.md` lists each readiness concern with its owner and evidence kind, and nothing else. It lives in `reference/` because no skill reads it: the audit's method stays in the skill, and the map only points at it, so the two cannot disagree about how a check is run. It carries no status column. A status a visitor sets by hand is self-attestation, which the audit exists to replace, and a status filled from a report needs the report to name concern IDs, which the first plan's schema join would have added and was cut as more than the request needed. The IDs are stable kebab slugs so that join stays possible. Rows owned outside the skills (SOC 2, billing features, on-call) are on the map on purpose: the map's value is saying where each concern is settled, including the ones Foundry does not settle.


## 2026-10-19: one opening request is not elicitation

frame's step 2 said to obtain the declaration and gave no allowed way to do it, because the gate forbids interviews and questionnaires. On its first run from `scaffold` for a real client project, the agent never asked: it drafted a near-blank frame from session history while the builder waited with the real detail, and the builder asked whether the skill had broken. The fix gives each declare-and-audit skill exactly one opening move: a single request that names the entries as a template (never as questions), quotes and marks anything the builder already said, and then stops until the reply. That stays on the evaluative side of the 2026-07-13 line: the request asks the builder to author, and the skill still asks nothing per entry and extracts nothing step by step. A sibling sweep found the same gap in `feature-design` step 2 and `readout` step 1, fixed in the same change. Two lower-confidence siblings were logged, not fixed: `brand-voice`'s Define path drafts from "copy they have written and liked" without asking for it, and `instrumentation` has no step that asks for the human-only `Owner and cadence:` line.

### 2026-10-21: The keep-alive writes a row, and runs four times a day

Supabase warned that the `foundry` project (`ztzasplxldhgzlcbyuff`) had "not seen sufficient activity for more than 7 days", while the daily ping had reached Postgres every day since 2026-09-18 (the gateway log showed `POST /rest/v1/rpc/ping` answered 200 at the scheduled minute). So the old contract, a read of `now()`, proved the database was reachable but not that Supabase counted it. Supabase publishes no number and does not say what it measures, so both possible readings changed at once: the schedule in Save-Savor's `keepalive.yml` moves from daily to every six hours ("a few user requests to the database each day" is Supabase's wording), and `public.ping()` now updates a one-row `public.keepalive` table instead of reading the clock, so the activity is a real write to a user table. The route's contract is unchanged (healthy means a timestamp came back), and the DDL lives in the route's header comment. Verified on 2026-10-21 in the SQL editor: the function body is the `update`, and `pinged_at` moved when `/api/health` was called. Rejected: a Fly health check against the route (2,880 queries a day where a handful is enough) and Pro (the project is free-tier on purpose). If a warning comes back under both changes, find out what Supabase measures before adding more pings.

## 2026-11-28: the hub is cut, and a docs surface becomes an option

The Behind-the-Build hub was the suite's first idea (the `document` skill began as `behind-the-build`): render the repo's docs as a live surface, so staleness shows. Craig questioned whether it still has a purpose and shows craft, and approved cutting it from the site and demoting it in the skill. Two things changed since it was built. Rendering a doc set as pages is no longer a feat: a current model does it in one prompt, so the hub showed that docs exist, not that anyone used judgment. And the claim under it was weak: a public page shows staleness only to a reader who already knows the truth, and what held this repo's docs to the code was `make validate`, never the page. On this site the overview deck restated the home page, and the Product and Brand tabs were plain renders of repo files.

So the site drops the hub and keeps the design-system page, which is a built specimen and not a rendered file, at `/design-system`, with redirects from the old addresses. The record of the work is the published self-audit. `document` keeps all three modes, so a project that already has a hub loses nothing, but the truth layer is now stated as the job, and a hub or a deck as an option the builder asks for. `scaffold` no longer stands a hub up by default, and the doc-set spec names the check, not the page, as the forcing function.

Who decided what: Craig approved the cut and the demotion. The wording of the skill text, the scaffold step and the spec section is the agent's draft and waits on his read. The redirect targets, the removed home row and the footer's "Design system" label are the agent's calls.

Owed before this ships: the published self-audit of 2026-10-16 still lists findings against `/behind`, the deck, `BehindNav` and `lib/docs.ts`. CLAUDE.md's rule ("The public self-audit tracks the suite") says a removed route and a materially changed skill mean the self-audit is regenerated in the same phase, and the rebrand changed every page as well. The regeneration is not done in this change. It is one run for the whole rebrand, before the branch deploys.

`PRODUCT.md`, `BRAND.md` and `DESIGN.md` no longer render on the site, so they left the Dockerfile's COPY list, and `make validate` still checks that the suite list in `PRODUCT.md` names every skill. The freshness gate used to derive its root-markdown build inputs from the allowlist in `lib/docs.ts`. That file is gone, so `scripts/check-built-mark.mjs` now holds an explicit list, `RENDERED_ROOT_DOCS`, which is empty. Trade-off: a page that later reads a root markdown file must add the file to that list by hand, or an edit to it will not mark the build stale.

Not decided: whether `public` mode and the deck stay in the skill at all. This change demotes them and removes nothing a current user relies on.

## 2026-11-28: maintainer plumbing leaves production-audit; `meta.owner` stays a schema field

Decision: `production-audit init` and `list`, the owner stamp in Phase 4 and the "Suite maintainers only" note come out of the skill, and `skills/production-audit/init-and-list.md` is deleted. `meta.owner` stays in `schema/audit-report.schema.json` with no `schemaVersion` bump, because the site really uses it (`lib/reports.ts` `canView`, the owned list and `getReport`; `app/unlock/actions.ts` describes the same match). Setting it becomes a step in the README's "Publishing a new audit". `list`'s one job (find the newest local report) becomes the front door's report-reuse rule.

Evidence that the stamp never worked: neither published report sets `meta.owner` (a node read of `reports/foundry-2026-10-16.json` and `reports/perch-2026-08-14.json` gave undefined), `git log --all -S'"owner"' -- reports/` finds no commit, and `~/.claude/foundry.json` does not exist on the maintainer's machine. Nothing ever wrote the field through the skill.

Rejected: keep `init` for strangers. It collects an email that does nothing outside the maintainer's own site, and it put a file write and a question in a skill that has neither elsewhere.

Rebase note: on a rebase onto `fix/skills-wrong-advice`, drop that branch's `foundry.json` clauses (README, SECURITY.md, PRODUCT.md) and resolve the modify/delete on `init-and-list.md` as a delete.

## 2026-11-28: the release policy text lives in production-audit

Decision: the release policy section of `foundry` (the block shape, resolving it, and the strength paragraph) moves to `skills/production-audit/release-policy.md`, and `production-audit` reads it in Phase 0. `foundry` keeps one short paragraph and reads only the `gates:` keys and their dispositions. The human confirmation request is deleted from the moved text; the audit never asks. Three readiness-map rows change owner from `foundry` to `production-audit`, with IDs unchanged.

Why: an install ships only the skill's own directory (`make install` symlinks `skills/<name>/`), so the flagship must carry the policy text itself to apply it when installed alone. A pointer into `foundry` would be a dead reference on a standalone install.

Not decided here: the default-gates conflict (the moved text and `production-audit` Phase 2 disagree about the gates to assume when no block exists). Unit 2 owns it.

## 2026-11-28: foundry becomes the front door; check, prepare and the scorecard states go

Decision: `foundry` reads the request and the project's declarations, resolves a run plan, runs the read-only work (`document reconcile --report-only`, then `production-audit`), ends in the audit's verdict, names each fix by its skill, and changes files only on a go-ahead that names the fixes. The `check` and `prepare` modes, the seven scorecard states (the report's five statuses plus the policy's three dispositions are the whole vocabulary now), the provisional scorecard, the three-run hand-off and the policy confirmation request are gone. A full audit states its cost before it runs, and a current `tmp/audit-*.json` is reused as the verdict when nothing changed.

This supersedes the 2026-07-12 split and keeps its reason. That split existed so a readiness pass never silently rewrites a repository, and so the work that fixed things does not judge itself. Both still hold: the read-only work and the audit come first, files change only on a named go-ahead, and a fix is never re-judged in the same run. What changed is the cost of the split: three runs for one readiness question, and a `check` that cited records instead of reading them, with a reader who then had to ask for the audit anyway.

Rejected: a `check` mode inside `production-audit`. It would put the cheap cited-record preview next to the inspector it cites, so two assessors read the same properties again, and the cheaper one wins (the reasoning under "check is prepare's preview" above still stands).

Pointer release: for 0.3.0, `/foundry check` and `/foundry prepare` still parse, with the old cost and meaning. Neither starts a new audit, and `prepare` is never a go-ahead, because treating it as approval for fixes nobody saw would bring back the silent rewrite the 2026-07-12 split prevented. Both are removed in the release after 0.3.0. The workspace routing row ("`foundry check`, then one independent `production-audit`") still costs one audit, not two.

Why `foundry` stays model-invocable: a skill flagged `disable-model-invocation` has no description in context and Claude Code blocks a call the user did not type (docs fetched 2026-11-28, code.claude.com/docs/en/skills). A flagged foundry would never fire on the plain question "is this ready to ship?", and a flagged `production-audit` could not be called by foundry. The cost is held down by the model-invoked rule instead: when the user's own words did not ask for a readiness verdict, a model-invoked run reconciles, checks for a reusable report, and stops before a new audit.

### Front door run plans

The expected plan for three fixtures, written from `skills/foundry/SKILL.md`. Every fixture's request is "is this ready to ship?" and no audit is run to produce these plans. The single-verifier comparison (a fresh reader given only the SKILL.md and the three fixture descriptions, writing each plan blind) was not run in the build session, which had no way to spawn one; the orchestrator owns it.

| Fixture | Declarations (step 1) | Reuse | Rows that run | Step 5 first line | Fixes named |
|---|---|---|---|---|---|
| **No declarations.** A web app with a README, a deploy path, user-facing copy, a clean tree, no `PRODUCT.md`, no `Profile:` line, no `BRAND.md`, no event plan, no `tmp/audit-*.json`. | One line: "no Foundry declarations found: frame, release policy, profile, brand, event plan", then the one fix line. The audit still runs. | None: there is no report. | `document reconcile --report-only` (README exists), then `/production-audit` (full). Release policy row is a blank, policy cell "proposed, unconfirmed". mobile and instrumentation are assessed inside the audit. | `Verdict: <level> (static) [this run]` | `/frame`, `/brand-voice` (named, runs only when named), declare the release policy block, `/scaffold` for the profile (typed by the user), then anything the reconcile would repair and any audit risk as "code change, no skill". |
| **Fully declared, qualifying report.** Confirmed frame, a release policy block with all four gates required, a `Profile:` line, an approved `BRAND.md`, an event plan, a `TODOS.md` index with an open next plan, a clean tree, and a `tmp/audit-<date>.json` whose `auditedCommit` is HEAD, whose `skillVersion` equals foundry's `version:`, that is not quick and covers all eleven dimensions. | Every line present. | Yes: all six conditions hold. The reuse line reads "reusing tmp/audit-<date>.json (audited <date>, commit <short sha>, tree clean, suite <version>): no audit run. Dependency advisories, expiries and waiver dates are as of <date>." | `document reconcile --report-only` only. The audit is not run. | `Verdict: <the report's level, verbatim> (<assessedScope>) [reused: tmp/audit-<date>.json]` | Only the reconcile's would-repair list, if any, and the report's risks as "code change, no skill". |
| **Declared, dirty tree.** The same declarations and report as the second fixture, but `git status --porcelain -- . ':!tmp'` lists a modified source file. | Every line present. | No: the porcelain listing outside `tmp/` is not empty (condition 2). | `document reconcile --report-only`, then `/production-audit` (full), with the cost line. The audit stamps no `meta.auditedCommit`, because its tree is dirty at start, so the new report never qualifies for reuse. | `Verdict: <level> (<assessedScope>) [this run]` | As in the first fixture, minus the declaration blanks. The step 4 invariant compares two equal, non-empty listings and passes. |

## 2026-11-28: frame, feature-design and scaffold are typed by the user, never started by Claude

Decision: `frame`, `feature-design` and `scaffold` carry `disable-model-invocation: true`, and the README lists them under "By name only". The rule for flagging a skill: flag it only when it starts a declaration or creates project structure, and the front door never runs it. `frame` and `feature-design` open by asking the builder for a declaration, and `scaffold` writes a project's skeleton, so each one belongs to a moment the builder chooses. The other seven skills stay unflagged. `production-audit`, `document`, `mobile`, `instrumentation` and `brand-voice` are what `/foundry` runs, and a flagged skill cannot be called by another skill (see the front door entry above). `readout` and `phase-plan` are named but never run by the front door, and a model that notices the work fits is the useful path for them, so they stay open. `scripts/check-skill-surfaces.mjs` holds the rule in code: the README "By name only" group must equal the flagged set, and no `FRONT_DOOR_RUNS` member or the front door may be flagged.

Cost, for the workspace Skill Routing rule (Unit 6d carries the edit): a flagged skill has no description in context, so Claude no longer reaches for `frame` before building something new, for `feature-design` before a substantial feature, or for `scaffold` in a new project, even when the work fits. The user types `/frame`, `/feature-design` or `/scaffold`, and `foundry` names `/frame` and `/scaffold` for the user to type. A routing row that tells Claude to start one of the three on its own stops working, and that row has to say "name it to the user" instead. This is the tradeoff taken on purpose: the old behavior let a model start an interview-shaped opening request, or write a repo skeleton, on a loose reading of the work.

Verified before landing: no skill body tells the agent to invoke the three through the Skill tool (`git grep` over `skills/`), `sync-version.sh` and `parseFrontmatter` ignore the new key (`make sync-version` leaves no diff), and `scaffold` already described itself as user-invoked.

## 2026-12-28: the opening gate asks for an account of the steps, not a to-do per step

Decision: every skill opens with "announce the skill, work through its steps in order, and report any step you skipped and why". This replaces the "a todo per step" wording that the 2026-07-22 and 2026-10-15 entries kept.

Reason: the tell only works when the agent can produce it. Current Claude Code sessions are often given no to-do tool, so the old line asked for something that could not happen, and a skipped step left no trace. An account of the steps needs no tool, and the reader sees it in the final report.

Rejected: keeping both ("make to-dos if you have the tool"). Two gates mean that a reader cannot tell a skipped gate from a missing tool.
