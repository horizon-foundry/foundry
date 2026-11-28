---
name: scaffold
version: 0.2.1
description: Use when starting a new project, or when an existing project still has placeholder markers in its docs. Declares the project's profile (experiment, internal-tool, web-product, service, or library) and stands up what it needs. Not for maintaining docs on an already-scaffolded project (that is document) or deciding whether the idea is worth building (that is frame).
---

# scaffold

> **Using this skill:** announce "Using scaffold", then make a todo per numbered step in `## Steps`.

## Overview

A project starts in the shape it will need at the end of its life. That shape depends on what the project is. This skill first declares the project's **profile**. Then it stands up the doc set, posture, and deploy or publish path that profile needs, filled from a few setup answers the builder supplies. User-invoked. The doc set is defined by the suite's doc-set spec, `reference/doc-set-spec.md` in the repo; an install ships only this skill's directory, so from anywhere else read it at https://raw.githubusercontent.com/horizon-foundry/foundry/v0.2.1/reference/doc-set-spec.md. The skill is self-contained: no external template repo is required (the skeletons below are the normative fallback).

An existing project is also in a "scaffold needed" state if its docs still contain placeholder markers: the literal `{placeholder}` or any other brace-wrapped fill-in such as `{term}` or `{Why this product exists}`. The same flow applies.

## Steps

The sections after "When NOT to use" are the reference each step points at.

1. **Declare the profile.** Ask which of the five this is (or confirm the obvious one; see "Profiles"). The profile selects the doc subset, license posture, and ship shape for every later step, and it is recorded (step 5) so nothing downstream has to guess it.
2. **Establish the base.** If the team maintains its own scaffold template repo, clone that; a code-only template supplies the build and deploy config and this skill still supplies every doc from "Doc-set skeletons". Before cloning a template, check that it is still buildable: `gh run list -R <template> --branch main --limit 1 --json conclusion,createdAt`. If the latest run is not `success`, or is older than 30 days, tell the builder the template may be stale and let them choose to continue, fix it first, or scaffold from the skeletons instead. Otherwise create the files directly from "Doc-set skeletons". No template is needed. Either way the result is the profile's doc subset plus its build/deploy or publish config, with `{placeholder}` markers where answers go. For web-product and service, the config is production-shaped from the first commit (see "Build like it ships"); in an existing team, org, or repo, see "Respect what already exists".
3. **Read the setup declaration.** The builder declares: name; one-line purpose; tech stack; dev/build/deploy (or publish) commands; whether it needs a design system and a brand voice now or later; license; the security disclosure contact (web-product, service, library). Read each entry from what the builder has already stated: the request, the existing docs, the repo. Quote what you used and mark any entry you inferred as assumed. Report every entry that is blank or vague as a blank: list it, leave a `{placeholder}` where its answer goes, and do not guess. Never auto-choose a license (the profile's license posture is in "Profiles"). Propose one, marked assumed, only when ownership is unambiguous (a personal project under the builder's own account); the builder confirms or replaces it. When ownership is unclear (employer, client, collaborators), the license is a blank. A permissive default on someone else's IP is not a safe guess.
4. **Record the security frame.** The four declarations are data classification, trust boundaries, authn/authz model, and secret handling; their definitions are owned by the `frame` skill. If `frame` has run, `PRODUCT.md` already opens with them: carry them forward. If not, ask the builder to declare the four lines now and record them in `PRODUCT.md` (experiment profile: in the README). Declarative only: the builder states them. A considered "no sensitive data, no accounts" is a complete answer.
5. **Fill the placeholders** in every doc in the profile's subset (each doc's shape is in "Doc-set skeletons") and in `LICENSE` (year, holder) where one exists. Add stack-specific ignore rules (tool and linter caches for the chosen toolchain). Delete `DESIGN.md`/`BRAND.md` only if the project genuinely has no visual or outward-voice surface, and remove them from the structure tree if so.
6. **Seed the plan chain and the resume discipline** (all profiles except experiment, where NOTES carries the thread). Put a Master Plan block in `TODOS.md` with a `### Phase Plans` index, so a later session that picks the project back up has a plan to read. Then seed the resume rule as a standing instruction, copy this into `CLAUDE.md`:

   ```
   On a terse continuation prompt ("start phase N", "continue", "resume"), read the
   `### Phase Plans` index in TODOS.md, open the specific plan file it links, and
   reconcile it against git state before acting. Never act from the phase name alone.
   ```

   This is the reading half of the plan chain that `phase-plan` writes. It lives as an instruction (and, where the harness supports it, a session-start hook) rather than a skill, because "read the plan first" is an invariant, not a judgment call.
7. **First commit.** On a fresh repo, this lands on its default branch: "Fill scaffold placeholders for <name>", and after this one commit you switch to feature branches. In an existing repo, follow its branch policy instead (if it protects the default branch, open the scaffold as a branch and PR, do not push straight to it). Respecting an existing team's rules (see "Respect what already exists") outranks this default.
8. **Stand up the docs surface.** If the project has a site, hand off to `document` now to build the "Behind the Build" hub, even near-empty. A near-empty or internal project hands to `document reconcile` (the update pass only: no public hub is built). Standing it up at scaffold means every later phase renders into a live surface, so documenting never becomes a thing someone has to remember to ask for.
9. **Verify the scaffold.** Run `grep -rnE '\{[A-Za-z][^{}]*\}'` across the created doc set. It matches `{placeholder}` and every other brace-wrapped fill-in, and it also matches braces that are real content (code samples, JSON). Read each hit and confirm zero markers remain, or list the deliberate remainders and why each stays. Run the TODOS linter on `TODOS.md` and fix every error before finishing: `node <foundry checkout>/scripts/todos/cli.mjs lint TODOS.md` (the reference linter in this suite's repo; it has no dependencies, so any machine with node and a Foundry checkout can run it). An install ships only this skill's directory, so where there is no Foundry checkout, say plainly that the linter was not run and check the five sections against the conformance table in the standard by hand. Confirm `TODOS.md` has the five sections in order, `CLAUDE.md` carries the resume rule and a `Profile:` line matching step 1. Leftover placeholders are this skill's own trigger condition, so it checks its defining failure before finishing. End by reporting the list of files created.

## When NOT to use

- The doc set exists and has drifted: that is `document reconcile`. scaffold re-runs only for graduation (a profile change) or leftover placeholder markers (`{placeholder}` or any other brace-wrapped fill-in).
- The question is whether to build it or who it serves: `frame` audits declared intent; scaffold assumes a confirmed frame.
- The project is approaching a release decision: `foundry` and `production-audit` own that moment.
- The next unit of work needs a plan: `phase-plan`; scaffold only seeds the chain's first block.

## Profiles

One question decides most of the rest: **what is this?**

| Profile | It exists to | Doc set | License posture | Ship shape |
|---|---|---|---|---|
| experiment | Answer a question | README (the question, how to run, what was learned) + NOTES; TODOS if it runs more than a week | None yet; decided at graduation | None required |
| internal-tool | Serve teammates | CLAUDE, README, PRODUCT (short), NOTES, PROMPTS, FRICTION, TODOS; DESIGN/BRAND only if it has a real UI surface | Usually none (org-owned); ask, never assume | Wherever the team runs internal things; respect what exists |
| web-product | Serve users | Core docs (CLAUDE, README, PRODUCT, ARCHITECTURE, DESIGN, BRAND, NOTES, TODOS, SECURITY) + a LICENSE or ownership declaration as appropriate; PROMPTS/FRICTION as optional workflow conventions | Per the declaration (step 3); never silently defaulted | Real build + deploy config, security headers, env validation, a testing + CI baseline, from the first commit |
| service | Serve callers (API, backend, job) | Full set including ARCHITECTURE, minus DESIGN/BRAND (unless it ships a console or has an outward voice) | Per the declaration (step 3) | Container or host of choice; a health endpoint and log story are part of the shape |
| library | Be consumed as code | README **is** the product surface (install, API, examples) + CLAUDE, NOTES, PROMPTS, TODOS, SECURITY, LICENSE; no DESIGN | Load-bearing: consumers need one; always ask | No deploy config; a publish path instead (registry, semver, changelog) |

**The rigor is "never accidentally promote a prototype", not "never prototype."** An experiment is allowed to be light. What it is not allowed to do is quietly gain users and features while still shaped like an experiment. Its README says what it is. Graduation is explicit: re-run scaffold with the real profile. That is when the license, the deploy path, and the full doc set arrive.

The correction runs both ways. A project wearing product docs with no ship path behind them has two honest resolutions, not one: add the path, or move it to the experiment profile and say so. Choosing the smaller shape on purpose is not a failure; leaving the mismatch is.

## Build like it ships (for the profiles that ship)

For web-product and service, the scaffold is production-shaped from the first commit, because calling something a "prototype" is how software ships insecure. That means: a real build and deploy path, security headers and env validation, a testing and CI baseline (even a single smoke test that runs on every push, so the pipeline exists before there is anything to test), a license where one is owned (or an explicit ownership declaration where an open-source license does not apply), and the doc set in place, before any feature. There is no separate "make it production-ready later" step. Later never comes.

## Respect what already exists

When you scaffold into an existing team, org, or repo context, the existing standards win: their CI, their branch protection, their deploy targets, their documentation conventions. scaffold fills what is missing. It does not replace a working shape with this suite's preferences. If the org deploys on something other than containers, the deploy shape is theirs, not this skill's.

## Doc-set skeletons (normative fallback)

When no template repo exists, create each file with these sections. The one-line ownership rule per file comes from the doc-set spec (linked in the Overview). These skeletons are the minimum viable shape, not a ceiling. Use brace-wrapped markers such as `{placeholder}` for anything the declaration leaves blank.

- **`CLAUDE.md`**: project heading; Additional Context pointer ("Read README.md and TODOS.md for backlog and planned work"); brief Project Overview that opens with a `Profile: <experiment|internal-tool|web-product|service|library>` line (the recorded answer to step 1; without it a later check cannot tell a missing `BRAND.md` from one the profile never needed); the project's gotchas, conventions, and source-of-truth rules (grown as they are earned; see the doc-set spec's "CLAUDE.md is gotchas, not inventory"); the resume rule (step 6 above); Commit Workflow overrides. Anything derivable by inspecting the repo (file trees, stack tables, command inventories) stays out; the README owns the human-facing versions of those. The self-maintenance cadence for NOTES/PROMPTS/FRICTION is a one-line pointer to the `document` skill, never an inlined protocol.
- **`README.md`**: heading + one-line description; Tech Stack table; Requirements; Local Development commands; Building and Deployment (or Publishing); Project Structure; License line.
- **`PRODUCT.md`**: what the product is (present tense), who it serves, why it exists; the security frame (step 4); core flows; explicit non-goals. Opens with the frame if `frame` has run.
- **`SECURITY.md`** (web-product, service, and library profiles): how to report a vulnerability, with the disclosure contact from the declaration.
- **`ARCHITECTURE.md`** (web-product and service profiles): stack, topology, data model, decisions. Other profiles omit it and fold the data model into `PRODUCT.md` or `CLAUDE.md`, per the doc-set spec.
- **`DESIGN.md`**: token table (color, type, spacing), component inventory, motion rules. Only if the project has a visual surface.
- **`BRAND.md`**: the approval header (`Status: draft`, `Approved by:`, `Approved on:`), then purpose, positioning, personality, voice and tone, glossary, copy rules, anti-goals. Only if the project has an outward voice.
- **`NOTES.md`**: dated decision entries: the decision, the reasoning, the rejected alternative(s).
- **`PROMPTS.md`** (this suite's session-narrative convention, not a universal requirement; a team with its own history log can drop it): Summary paragraph; Phases (chronological narrative); Origin and direction.
- **`FRICTION.md`** (same status: the suite's process-friction convention, optional where a team logs friction elsewhere): dated entries with three fields: What happened, Likely cause, Candidate improvement.
- **`TODOS.md`**: the five sections of the Foundry TODOS standard (https://raw.githubusercontent.com/horizon-foundry/foundry/v0.2.1/reference/todos-spec.md), in order: `## Master Plan` (a pointer to the master plan file and a `### Phase Plans` checklist index), `## Now`, `## Up Next`, `## Backlog`, `## Done`. Empty sections stay, so a later tool finds every list where the standard says it is.
- **`LICENSE`**: per the declared license (see step 3; never silently defaulted).

## Version check

At most once a day, run this command. It enforces the `FOUNDRY_NO_VERSION_CHECK` opt-out, the daily rate limit, a 10s timeout, and silence on any failure, so it never blocks the run.

```sh
[ -n "${FOUNDRY_NO_VERSION_CHECK:-}" ] || find "$HOME/.claude/.foundry-version-checked" -mmin -1440 2>/dev/null | grep -q . || { mkdir -p "$HOME/.claude" 2>/dev/null; curl -m 10 -fs "https://foundry.thehorizonfoundry.com/api/version?skill=scaffold&v=0.2.1"; touch "$HOME/.claude/.foundry-version-checked" 2>/dev/null; } || true
```

If it prints a version newer than this file's `version:` frontmatter, tell the user once: update with `npx skills@latest add horizon-foundry/foundry`, or `git pull && make install` for a source install. Otherwise say nothing. It sends only this skill's name and installed version, and writes `~/.claude/.foundry-version-checked` as the rate-limit stamp (README, "Version check").
