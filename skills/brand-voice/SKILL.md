---
name: brand-voice
version: 0.2.1
description: Use when writing or reviewing any user-facing copy, marketing, landing pages, UI labels, error messages, empty states, docs prose, or when the user asks to define a project's brand voice. Not for deciding what a surface may claim (the forever spec owns capability truth) or for visual design.
---

# brand-voice

> **Using this skill:** announce "Using brand-voice" and the resolved mode, then work through the numbered steps in `## Steps` for the resolved path in order, and report any step you skipped and why.

## Steps

0. **Resolve the mode.** Read `BRAND.md`'s approval header. If `Status:
   approved`, run the Apply path. If the file is absent or `Status: draft`,
   run the Define path only when the user's own message asks to define the
   voice or types `/brand-voice`. A model-invoked run that finds it absent or
   draft reports the blank, applies only the clarity rule below, and stops.
   That rule is prose, not enforced by the runtime: `disable-model-invocation`
   would hide the whole skill from Claude, Apply included, so Define is
   user-only by this sentence alone. Check: the announced mode names the
   header state and the request that selected it.

**Define path:**

1. **Draft `BRAND.md` from what exists.** Fill the suite template
   (`BRAND.template.md`, bundled next to this SKILL.md in the installed skill
   directory; if that copy is somehow missing, fetch
   https://raw.githubusercontent.com/horizon-foundry/foundry/main/reference/templates/BRAND.md)
   from what the builder already has or has approved, per "Define the voice
   first" below. Artifact: a draft `BRAND.md` opening with the approval
   header at `Status: draft`.
2. **Run the completeness check.** Every template section is present and
   either filled, marked "assumed, unconfirmed", or visibly blank as a
   finding.
3. **Stop at the sign-off gate.** `Status` flips to `approved` only by the
   human, who sets all three header fields in one action. Check: an empty
   `Approved by` under `approved` status is a finding; until approved, the
   file guides and never blocks.

**Apply path:**

1. **List the surfaces.** Name every surface the copy change touches, before
   judging any of it. Artifact: the surface list.
2. **Check each surface** against the four checks in "Applying the voice"
   below. Check: every listed surface gets all four, none skipped.
3. **Leave the report.** Artifact: a per-surface check report, one line per
   surface touched, each of the four checks pass or violation-with-fix.
   "Checked" without the report is not a run.

## Overview

Copy drifts when every surface invents its own tone. This skill keeps one voice by making `BRAND.md` the single source of truth for identity, voice, glossary, copy rules, and anti-goals, then applying it. Claude starts it when copy changes, or you type it. Define is user-only: it runs only when the user's own message asks to define the voice (step 0). `BRAND.md` is defined by the doc set spec, `reference/doc-set-spec.md` in the suite repo. An install ships only this skill's own directory, so read it at https://raw.githubusercontent.com/horizon-foundry/foundry/main/reference/doc-set-spec.md unless you are working inside the repo. It owns voice the way `DESIGN.md` owns visuals.

## When NOT to use

- Deciding what capability a surface may claim: the forever spec owns shipped truth, whatever the voice.
- Visual identity (tokens, type, layout): `DESIGN.md` territory; this skill owns words, not looks.
- Choosing which docs render on which surface: `document` owns what may render publicly; this skill checks the words once they are there.
- The face copy on a surface that displays measurements (what a failed read, a genuine zero, a stale cache, or a withheld rate says): `readout`. The distinction there is semantic before it is stylistic, and well-voiced copy that collapses those four into one friendly line is the exact failure that skill exists to prevent.

## Define the voice first (from what already exists)

You cannot enforce a voice no one has written down, so when there is no `BRAND.md` and the user asks for the voice to be defined, the first job is to help define one. This part is additive: you draft a positive voice, not a list of bans.

Draft the `BRAND.md` from what the builder already has or has approved: the frame, the forever spec, copy they have written and liked, preferences they have stated. Fill its shape (the approval header, then purpose, positioning, personality, voice and tone, glossary, copy rules, anti-goals) from those sources. Mark anything you inferred rather than heard as "assumed, unconfirmed." Leave blanks the builder has not filled visibly blank. Never run a discovery interview to pull any of it out of the builder.

**The glossary is observed, not invented.** Its entries are the builder's own
words for their own concepts, collected from where they already appear: the
frame, the forever spec, copy they wrote and liked, what they said in this
session. Record each term as heard, with a pointer to where it was heard, and
mark any term you supplied rather than observed as "assumed, unconfirmed" like
every other drafted entry. A vocabulary invented at branding time teaches the
product a language nobody speaks: the builder keeps using their own word, the
surfaces drift back to it, and the glossary becomes the thing everyone
overrules.

Two limits keep the draft honest. **Do not invent brand rules the builder never approved:** no made-up personality and no manufactured positioning. And **the draft binds only after the builder signs off.** Until then it is a proposal, and copy is not enforced against it.

Make that sign-off **machine-readable**, so "is this approved?" is a lookup, not a judgment. `BRAND.md` opens with an approval header the agent reads before enforcing anything:

```
Status: draft            # draft | approved
Approved by:             # who signed off (blank while draft)
Approved on:             # YYYY-MM-DD (blank while draft)
```

While `Status: draft`, the file is a proposal: apply it as guidance and flag copy against it, but never block on it. Enforcement (glossary violations, copy rules treated as non-negotiable) turns on only at `Status: approved`. When the builder signs off, set the three fields in the same action. An empty `Approved by` under an `approved` status is itself a finding.

## Applying the voice

When writing or reviewing copy, check it against `BRAND.md`:

1. **Personality and tone.** Does it sound like the product's defined personality on this surface? Tone shifts by surface (a hero is not an error message), but all shifts stay within the same voice.
2. **Glossary.** Every product term uses the approved word, never a forbidden synonym. This is where terminology drift is caught: one word per concept, app-wide.
3. **Copy rules.** Apply the rules this project chose and wrote into `BRAND.md`. A project might pick: no em dashes, sentence case for buttons, the AI stays unnamed on user surfaces. These are the project's own rules, not a universal set, and within the project they are non-negotiable.
4. **Anti-goals.** The copy makes no move the brand rejects (for example: never adversarial toward competitors; never markets an unshipped feature).

## Clarity outranks the brand

The priority order is fixed: **comprehension, accessibility, and error recovery come before style.** A brand rule never outranks a user understanding what happened or how to recover. If on-brand phrasing makes an error message unclear, the plain version wins. If a glossary term is jargon at the moment a user is stuck, explain first and be on-brand second. When a rule and clarity truly conflict, keep the clear copy and flag the rule for revision. Do not silently break the rule, and do not silently obey it.

## Product surfaces get brand prose, not raw internal docs

A public, user-facing surface is hand-written in brand voice, never an internal doc dropped on verbatim (a spec, a session log, a decision record), and never carries timestamps, internal labels, or working notes; the boundary rule is owned by the `document` skill.

## Keep outward copy in sync with the product

Marketing and UI copy track shipped reality. When a feature ships, changes, or is superseded, update the copy in the same change. Never describe an unshipped capability as available. Lead with the friendliest currently-shipped path.

## Version check

At most once a day, run this command. It enforces the `FOUNDRY_NO_VERSION_CHECK` opt-out, the daily rate limit, a 10s timeout, and silence on any failure, so it never blocks the run.

```sh
[ -n "${FOUNDRY_NO_VERSION_CHECK:-}" ] || find "$HOME/.claude/.foundry-version-checked" -mmin -1440 2>/dev/null | grep -q . || { mkdir -p "$HOME/.claude" 2>/dev/null; curl -m 10 -fs "https://foundry.thehorizonfoundry.com/api/version?skill=brand-voice&v=0.2.1"; touch "$HOME/.claude/.foundry-version-checked" 2>/dev/null; } || true
```

If it prints a version newer than this file's `version:` frontmatter, tell the user once: update with `npx skills@latest add horizon-foundry/foundry`, or `git pull && make install` for a source install. Otherwise say nothing. It sends only this skill's name and installed version, and writes `~/.claude/.foundry-version-checked` as the rate-limit stamp (README, "Version check").
