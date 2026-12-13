# Brand

<!-- internal:start -->
Status: approved
Approved by: Craig Martin
Approved on: 2026-07-16
<!-- internal:end -->

The voice source of truth for Foundry, and the record of what its identity inherits. The identity itself is the parent's: the mark, the four palette values, the display face and the attribution line are owned in Horizon Foundry's own BRAND.md (the horizon-foundry/horizon-foundry repo) and are never redefined here. Distinct from [DESIGN.md](DESIGN.md) (how it looks, including which of the inherited values this product extends and how) and [PRODUCT.md](PRODUCT.md) (what it is and who for). Copy, marketing, and UI strings reference this file.

<!-- internal:start -->
The three lines above are the machine-readable sign-off the `brand-voice` skill reads: this brand is `approved`, so its glossary and copy rules are enforced, not merely suggested. They and this note are wrapped in internal markers from the time the site rendered this file on a public brand tab, where a visitor had no use for either. No page renders this file now (the tab was removed on 2026-11-28). The markers stay, so a later render can still leave these lines out. The header stays at the top of the file, in this shape, because that is where the skill looks for it.
<!-- internal:end -->

## Identity: the dark instrument

<!-- internal:start -->
Direction chosen by Craig Martin on 2026-11-27, from the rough named D: "it's developer tooling and most devs prefer dark mode". This section records what the identity inherits and what it owns. How each part is built is [DESIGN.md](DESIGN.md)'s fact, and `reference/brand-kit.json` pins every file and path copied from the company.
<!-- internal:end -->

Foundry is a dark site in the Horizon Foundry design language. Its own signature is the instrument: a tool that reads code and prints a verdict. Developer tools are dark, so the grounds are Ink and Slate. The verdict is the one light object, a White printed sheet.

Inherited from Horizon Foundry, and never redefined here:

- **The mark.** The HF monogram, used whole, with its one amber bar. It is never cropped, recolored or redrawn. The mark this site carried before it is retired, and no surface here may still show it.
- **The mark's cell rendering.** Foundry renders the HF mark in cells at 64px of mark height and above, a second rendering of the same mark and not a new one (Craig Martin, 2026-12-13). The drawn mark is unchanged and stays in the header, the footer and the icons, and the word is always set in the drawn face. [DESIGN.md](DESIGN.md) records the drawing and its limits.
- **The lockup's form.** The mark, then the product's name in Zalando Sans Black capitals at the company's own ratios. The lockup reads FOUNDRY, the product's name (settled 2026-11-28; every description, and every page title except the home page's, keeps "Claude Code skills" beside it, because other products are called Foundry). In a sentence the suite is Foundry (Glossary).
- **The four colors.** Ink `#14191F`, Bone `#E8ECF0`, Slate `#334455`, Amber `#D99A2E`. Amber only ever fills a bar. It is never text, a border or a wash.
- **The display face.** Zalando Sans, at its natural width, for every heading and for running text.
- **The bar.** The company's one graphic device, a rectangle cut on the mark's diagonal. This site uses its small form, the unit bar.
- **The icon.** The browser tab and home screen icons are the company's own files.
- **The voice rules and the attribution line.** Third person and no em dashes, and the footer line "A Horizon Foundry suite."

Owned by this product:

- **The verdict sheet.** A verdict is set as a White page with Ink type and 2px Ink rules, lying on a dark ground. Nothing else on the site is White.
- **The mono voice.** IBM Plex Mono sets what a terminal or a report prints: a command, a path, a date, a commit, a count, a report value. It never sets a heading or a sentence.
- **The command well.** A command to run sits in an Ink field with a Bone border, with the amber unit bar in front of it. The bar is where "amber means a command you fire" lives, so the command's type is Bone.
- **The severity and verdict hues.** Five severity hues and three verdict hues extend the palette. A hue means a severity or a verdict and nothing else.

## Purpose

Foundry turns fast, messy, AI-built code into something you can ship. It is a suite of Claude Code skills, a way of building turned into tools. The parent brand is Horizon Foundry. It distills complexity into clarity and forges ideas into impact. Foundry does the same for a codebase.

## Positioning

Three verbs carry the brand: **Distill. Forge. Deliver.** Distill messy context into clear, current truth. Forge it with the discipline that survives a cold start. Deliver on a verdict, not a hope. Foundry stands for craft and rigor in how software is built. It stands against the confident but unverified code that fast building tends to produce. The parent brand's metaphor is metalworking: a foundry that melts raw material into finished parts. Foundry applies it to code.

## Personality

- **Crafted.** It reads like a working foundry, industrial and exact. Made with care, not announced with hype.
- **Confident.** It states what it does and the reason, and stops. It does not oversell.
- **Builder-first.** It speaks to the person doing the building, in their terms, about outcomes.
- **Precise.** Every claim is earned. The flagship (Production Audit) goes further: its reports use a forensic, evidence-only voice.

## Voice and tone

Plain, declarative, and warm toward the craft. Lead with the making: distill, forge, deliver, melt down, ship. Short sentences. On the suite surfaces, the tone is a studio that builds. On the instrument surfaces (audit reports), it narrows to a lab readout: technical and plain. The two registers share the same restraint.

Hard rules:

- **No em dashes**, anywhere. Restructure with commas, colons, periods, or parentheses. En dashes in numeric ranges are fine. (The parent-brand marketing copy uses them; the product surfaces do not.)
- **Sentence case** for buttons and UI labels.
- **Lead with health, not problems.** A report about a well-built app reads as well-built with a punch list, never a body count.
- **Severity and verdict speak for themselves.** Do not editorialize a finding's importance; the rubric already ranked it.

## Glossary

| Use | Never | Why |
| --- | --- | --- |
| Foundry | the suite, the toolkit | The suite has a name |
| Horizon Foundry | the company, the brand | The parent brand's full name; Foundry is its product |
| skill | tool, plugin, command | The unit is a Claude Code skill |
| verdict | score, grade, rating | The audit output is a decision, not a number |
| finding | issue, problem, bug | A report's items are findings: evidence-backed and severity-ranked. This rule governs report and audit terminology; general prose about how defects occur may still say "bug" |
| ready to ship, risks noted | conditional pass, yellow, "ship with known risks" | The middle verdict leads with the go and names its risks as a conscious call to accept on purpose, never a scolding. ("known risks" alone reads as a warning; warm the tone, keep the honesty.) |

## Anti-goals

- Never a marketing tone on a report surface. Reports are instruments. They do not persuade.
- Never dramatize severity. Critical is a rubric level with a definition, not a headline.
- Never claim a capability a skill does not have. The audit reads code and traces flows. It is not a penetration test.
- Never publish a live product's exploitable specifics on an ungated surface. Credibility comes from one full example the owner chose to publish.
