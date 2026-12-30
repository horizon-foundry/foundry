# The Doc-Set Spec

The documentation architecture these skills assume and enforce. It is the shared reference that `scaffold`, `document`, and `phase-plan` all point at, so none of them re-derive the structure.

## The thesis: documentation is the agent's memory

Software built with an AI in the loop has a failure mode nothing else in the toolchain addresses: **context loss across sessions.** A fresh or post-`/clear` agent acts on stale, duplicated, or missing context and goes wrong, confidently. Every rule below exists to defeat that. The doc set is engineered so a cold start cannot go wrong and the truth cannot rot.

The set covers three tenses:

- **Past**, how the code got here, and why. `NOTES.md` (decisions, with the alternatives that were rejected). A project may also keep `PROMPTS.md` (what happened, in order), an opt-in working doc (see "Opt-in working docs").
- **Present**, what is true right now. `PRODUCT.md` (the product), `ARCHITECTURE.md` (the technical shape), `DESIGN.md` (the visual system), `BRAND.md` (the identity and voice). These are always current or they are broken.
- **Next**, what happens after this. `TODOS.md` (the plan index and backlog) plus the plan files it points at.

`CLAUDE.md` sits outside the tenses: it is how to work in the repo, procedure not content. A project that opts in to `FRICTION.md` records there where the process itself hurt.

## The files, and the one thing each owns

Each file owns exactly one responsibility. Duplication between any two is drift waiting to happen; if the same fact appears in two files, it is removed from the less authoritative one and replaced with a pointer.

| File | Owns | Never |
| --- | --- | --- |
| `PRODUCT.md` | The forever spec: what the product is, who it serves, why it exists | Aspirational or stale; unshipped features |
| `BRAND.md` | Identity: an approval header (`Status`, `Approved by`, `Approved on`), then purpose, positioning, personality, voice and tone, glossary, copy rules, anti-goals | Visual tokens (that is DESIGN) |
| `DESIGN.md` | The visual system: tokens, type, components, motion | Voice or product scope |
| `ARCHITECTURE.md` | Technical truth: stack, topology, data model, decisions | Design or product framing |
| `CLAUDE.md` | How to work in this repo: procedure and conventions | Content copied from the others |
| `NOTES.md` | Why: decisions and the alternatives rejected | Routine change logs (that is git) |
| `SECURITY.md` | How to report a vulnerability: the disclosure contact | Internal security detail or secrets |
| `TODOS.md` | The plan index, what is in flight, the priority queue, the backlog, and closed units; shape owned by `todos-spec.md` | Vague wishes without an owner |

Smaller projects can omit `ARCHITECTURE.md` (fold the data model into `PRODUCT.md` or `CLAUDE.md`) and `BRAND.md` (only if the project genuinely has no outward voice). Everything else is load-bearing for a shipping product. **The full set is the web-product shape, not a universal mandate:** `scaffold`'s profiles (experiment, internal-tool, web-product, service, library) each select the subset that project kind actually needs; an experiment carries a README and NOTES, a library's README is its product surface and it has no DESIGN. The ownership rules above apply to whichever files exist.

### Opt-in working docs

`PROMPTS.md` and `FRICTION.md` are not in the default doc set. A project adds either one only by choice, and no profile requires them. Once a project keeps one, the self-maintenance cadence below applies to it, and the file owns one responsibility:

- `PROMPTS.md` owns what happened, in order: summary, phases, and (optionally) a raw log. It is never curated narrative masquerading as history.
- `FRICTION.md` owns where the process hurt: friction and candidate fixes. It is never a home for product bugs.

A project that does not keep one is not drifting: `document` reports nothing missing for an absent opt-in doc, and `scaffold` creates one only when the builder opts in.

## CLAUDE.md is gotchas, not inventory

An agent can inspect the repo; it cannot infer a gotcha. So `CLAUDE.md` carries only what inspection cannot recover: a heading, pointers to the sibling docs, a brief project overview, the project's gotchas, conventions, and source-of-truth rules, and the commit-workflow overrides. Everything derivable by reading the repo stays out: no annotated file tree, no stack table, no command inventory, no token tables mirroring the stylesheet. The one exception is a derivable fact that carries a gotcha (a command that costs money, a directory that must never be touched); the gotcha earns the fact its line.

Two corollaries:

- **Guardrails earn their residency.** A rule lives in `CLAUDE.md` when it is backed by an incident or enforces a real product constraint. A preference, or a rule a machine check already enforces, shrinks to one line naming the why.
- **No status-bearing content.** Phase history, "not yet wired" snapshots, machine identifiers, and embedded to-do items rot in a file nobody re-reads critically. `TODOS.md` and `NOTES.md` own state and history; relocating a status fact requires the destination to be current for it, and a stale destination is repaired first.

The self-maintenance cadence for `NOTES.md`, and for `PROMPTS.md` and `FRICTION.md` where the project keeps them (see "Opt-in working docs"), is likewise owned elsewhere (the `document` skill; see below): a project `CLAUDE.md` points there instead of inlining the protocol.

## Source-of-truth rules

- **One owner per fact.** When docs and running behavior conflict, implementation is the source of truth; documentation is repaired to match, never the reverse without explicit instruction.
- **DESIGN.md's frontmatter is the token source.** Code references tokens; it never hardcodes a value that a token already names.
- **ARCHITECTURE.md precedes the migration.** A data-model change updates ARCHITECTURE first, then the schema.
- **BRAND.md is the voice source.** Copy, marketing, and UI strings reference it; they do not each invent their own tone.
- **Reference, never copy.** CLAUDE.md points at DESIGN/BRAND/PRODUCT; it does not paste their content.

## The forever spec (PRODUCT.md)

Living specifications have always failed for one reason: humans would not keep them current. An AI removes that excuse. The cost of updating the spec drops to near-zero, and currency can be *enforced* whenever a unit of work is finalized. So `PRODUCT.md` is not a one-time brief that goes stale. It is the single always-true description of the product, and it carries one hard invariant:

> **PRODUCT.md describes what exists, in the present tense, and is updated in the same commit as the change that makes it true.**

- Never aspirational. A feature that is planned but not built lives in `TODOS.md` and the plan files, not in `PRODUCT.md`. When it ships, it moves into `PRODUCT.md` in the same commit, and out of the backlog.
- Never stale. If code and spec disagree, that is a drift violation `document` must resolve (repair the doc to match observed behavior, or flag a suspected regression when a test or an intent claim says the code, not the doc, is what changed).
- The always-current north star. A person or an agent reads `PRODUCT.md` first to understand what the product is now; the history of how it got there lives in `NOTES.md`, and in `PROMPTS.md` where the project keeps it.

This is what lets one spec survive from greenfield exploration to a new feature two years later: it is always present-tense truth, and the logs behind it carry the timeline.

## Intent preservation (NOTES.md as the decision record)

A present-tense spec answers *what*; a future agent (or maintainer) also needs *why*, or they will re-derive it wrong and "fix" a deliberate choice. That is `NOTES.md`'s formal role: it is the project's lightweight decision record (ADR-shaped without the ceremony). Each entry is dated and carries:

- **The decision** and the context it was made in.
- **The reasoning**, including constraints that forced it (a platform limit, a legal posture, a cost ceiling).
- **The rejected alternative(s)** and why they lost. This is the highest-value line: it is what stops the next session from proposing the rejected option as an improvement.

A reversal later gets its own entry; the original stays, because the history is part of the record. `document`'s authority model treats these entries as the "accepted constraints" source: a doc-vs-code disagreement that contradicts a NOTES.md decision is a suspected regression, not a doc repair.

A confirmed feature-design declaration (the `feature-design` skill's artifact) deliberately has no standing file of its own in this doc set: it folds into the next unit's plan via `phase-plan` (goal, kickoff decisions, non-goals, acceptance criteria), and its decisions with their rejected alternatives land here in NOTES.md. A project may declare a dedicated design-records location instead; absent that declaration, this fold-in IS the declared home, so the skill's undeclared-home finding does not fire on a doc set following this spec.

## The plan chain (never close work without planning the next)

The resume rule (a standing instruction in a scaffolded `CLAUDE.md`: read the indexed plan before acting on a terse continuation) solves cold starts from the reading side. This rule solves them from the writing side:

> **A unit of work is not done when it is merged. It is done when it is merged and what happens next is written down and indexed: the next unit's plan, or an honest terminal entry.**

`TODOS.md` holds the index; the plan files hold the handoff. Together they are the "next" tense of the memory. The mechanics of the chain (plan while warm, write and index atomically, honest terminal entries, the plan-file status line, reconciling a resumed plan against the repo) are owned by the `phase-plan` skill; this spec states the invariant and defers the procedure there, per its own one-owner rule.

## Lesson promotion (how a recurring lesson becomes enforcement)

A lesson that recurs, two or more `FRICTION.md` entries (where the project keeps one, see "Opt-in working docs"), or one entry plus a repeat in the wild, has outgrown the file it was logged in. Promote it:

1. **Sweep the siblings.** Before fixing the one instance, find every place the same class of mistake can occur, so the fix covers the class, not the anecdote.
2. **Classify to the earliest durable owner that can enforce it.** The ladder, weakest to strongest: a prose rule in the relevant doc; a rule in the owning skill's text; a review-checklist item; a schema constraint or validation script that fails the build. Climb only as high as the lesson's cost justifies; a hard rule that only exists as prose is a hope.
3. **Retire the weaker rule.** Once mechanical enforcement lands, remove the now-redundant prose version. Two statements of one rule is drift waiting to happen, even when one is a machine check.

To make promotion decidable, a `FRICTION.md` entry may carry an optional maturity line stating the candidate improvement as a testable hypothesis: "If [change] at [owner], then [observable behavioral change], because [mechanism]." An entry that cannot be stated that way is not ready to promote.

## Self-maintenance cadence

The working docs are maintained as work happens, never in an end-of-session cleanup: a decision worth preserving lands in `NOTES.md` in the same turn, a finished unit of work gets its next plan (the plan chain) and, where the project keeps `PROMPTS.md`, its phase entry, a product change updates `PRODUCT.md` in the same commit (the forever-spec invariant), observed friction lands in `FRICTION.md` where the project keeps one, and finalizing a unit of work verifies all of the above that exist are current before the change lands.

The mechanics (what each of `NOTES.md` and, where kept, `PROMPTS.md` and `FRICTION.md` records, in what shape, and exactly when) are owned by the `document` skill's self-maintenance section; this spec states the invariant and defers the procedure there, per its own one-owner rule, and a project's `CLAUDE.md` points at that skill rather than restating the protocol.

## A check keeps the docs maintained

Self-documentation needs a forcing function, or the docs quietly rot. The forcing function is a check that runs. The `document` skill's truth checklist reconciles the docs against the code before a unit of work closes: it repairs the plain mismatches and flags a suspected regression, and its cold-start drill proves that a fresh session can resume from the docs alone. Where a script can check a fact (a count, a list, a path), put that check in the project's own gate, so a stale doc fails the build.

Rendering the repo's docs as a product surface is an option, not the forcing function. A rendered page shows staleness only to a reader who already knows the truth, so it never replaces the check. Build one when an external audience has a reason to read it; the builder owns that surface, and `document reconcile` pulls an existing one current.
