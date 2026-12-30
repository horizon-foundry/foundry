---
name: foundry
version: 0.2.1
description: Use when someone asks whether a project is ready to ship, says 'use foundry', or is near a launch, an invite wave or a release and does not want to pick the skills. Reads the project's declarations, runs the read-only checks that apply, ends in production-audit's verdict, and names each fix by its skill. Changes nothing without a clear go-ahead. Not for one discipline the user named (invoke that skill) or a diff review.
---

# foundry

> **Using this skill:** announce "Using foundry", then work through the numbered steps in `## Steps` in order, and report any step you skipped and why. Account for every row of the run plan that step 2 resolves.

## Overview

`foundry` is the front door to the suite's pre-ship work. It reads the request and the project, decides which checks apply, says what it will run and what a full audit costs, runs the read-only work, and ends in the verdict of `production-audit`. It names each fix by its skill and changes no file outside `tmp/` without a clear go-ahead (step 6), so a readiness pass never rewrites a repository silently; the audit it runs writes its report to `tmp/audit-YYYY-MM-DD.json`, and step 3 says so. Like every suite skill it reads declarations and reports blanks.

The suite has **one inspector, `production-audit`**. foundry never inspects code itself. It is a **conductor**: each check runs as its own skill (announce it, follow it, honor its own gate) and is never reproduced inline. One inspector reads each property, and the audit is the last skill invoked, so its rules are the freshest in context. A skill that cannot run is a blank with its reason, never faked.

## When NOT to use

- The user named one discipline ("run document", "run mobile"): invoke that skill directly. foundry earns its place only as the one pass over the checks.
- Inspecting code, or one audit dimension alone: `/production-audit` is the only inspector.
- Reviewing a diff or a pull request: use a diff-review tool.
- A project before its shape exists: step 2's stop rule names `scaffold` or `frame`.

## Steps

1. **Read, and change nothing.** Read the request's scope words, then: `PRODUCT.md` (the frame section and its stamp, Confirmed, Audited unconfirmed or absent, and the `## Release policy` block, of which foundry parses only the `gates:` keys and each key's disposition); the `Profile:` line in `CLAUDE.md`; the approval header in `BRAND.md`; the event plan, wherever the project names it; any `{placeholder}` markers; the Master Plan index in `TODOS.md`; every `tmp/audit-*.json`, `tmp/mobile-matrix-*.md` and `tmp/readout-*.md`. Record `git rev-parse HEAD` and `git status --porcelain -- . ':!tmp'`, and keep that listing, because step 4 compares against it. Artifact: a declarations table, one line per declaration, each `present`, `blank` or `stale`, with its path. When the frame, the release policy, the profile, the brand header and the event plan are all absent, the table collapses to one line: "no Foundry declarations found: frame, release policy, profile, brand, event plan". One fix line follows: "/frame declares intent, a `## Release policy` block in PRODUCT.md declares the gates (the audit prints the block it scored against, ready to paste), /scaffold the profile, /brand-voice the brand, /instrumentation the event plan. None is needed for this verdict." The audit still runs.

2. **Resolve the run plan.** Scope words map as follows.

   | Words | Plan |
   |---|---|
   | none, "ship", "launch", "ready" | full: `document reconcile --report-only`, then `/production-audit` |
   | "quick" | `document reconcile --report-only`, then `/production-audit --quick` |
   | "docs only" | `document reconcile --report-only` alone |
   | "runtime" or `--runtime` | full, with `--runtime` |

   A declared `high` risk tier or `public` audience makes the runtime pass a hard requirement (`release-policy.md` in production-audit), so a full plan for that project runs with `--runtime` whatever the words said, and the plan says why.

   Policy overrides come next. `production-audit: waived (...)` means the audit is not run. `production-audit: optional` means the plan states it, and the audit runs only when the user's words ask for a verdict ("ready to ship", "safe to ship", "verdict").

   Then one row per check, each reading `check | applies (yes, no with its reason, or blank) | what runs | read-only`:

   - **document reconcile --report-only:** applies when the repo has any doc (README or CLAUDE.md). It runs as document's own skill, read-only.
   - **production-audit:** per the scope mapping and the policy disposition. Read-only.
   - **mobile and instrumentation gates:** assessed inside the audit's `shipGates`. foundry cites a `tmp/mobile-matrix-*.md` record when one exists. The two skills run only as fixes.
   - **frame:** read, never run. Absent or not Confirmed, the row is a blank and the fix is `/frame`.
   - **release policy:** read. With no block, the row is a blank, the policy cell reads "proposed, unconfirmed", and the fix is to declare the block.
   - **brand-voice:** applies when the project has user-facing copy and `BRAND.md` is absent or draft. The row is a blank, and brand-voice is named.
   - **readout:** applies when a surface displays measurements. Named as a fix, never run, because its first step sends a request and it writes `tmp/`.
   - **phase-plan:** applies when `TODOS.md` has an index but no open next plan. Named, never run.
   - **scaffold:** applies when placeholders are present. The row is a blank.
   - **feature-design:** never run and never named in a readiness pass.
   - A gate waived before its revisit date, or not-applicable, is not run.

   **Stop rule.** A project that is not at a release moment (no deploy path, no surface) gets `/scaffold` or `/frame` named, and the run stops.

   **Report reuse.** The newest `tmp/audit-*.json` that meets every condition becomes the verdict, and no audit runs:
   - `meta.treeState` is `clean`, and `git rev-parse --verify <meta.auditedCommit>^{commit}` equals `git rev-parse HEAD`.
   - The porcelain listing outside `tmp/` is empty now.
   - `meta.skillVersion` equals this file's `version:`.
   - `meta.scope.invocation` is `full`, `meta.scope.dimensions` plus `meta.scope.excludedDimensions` cover all eleven dimensions, and no excluded entry is `not-assessed`. A single-dimension or quick run never qualifies: it can say no and never yes, so it is not a release verdict.
   - A runtime request, or a policy that requires the runtime pass, requires `meta.scope.runtimePass: true`.
   - No waiver in the current policy passed its revisit date after `meta.date`.

   A report whose `treeState` is `dirty` or `not-git` never qualifies, and neither does one with no `treeState` (an older contract). Artifact: the run plan table, which the final report accounts for row by row.

3. **State the plan and the cost.** This is a statement. The readiness request authorizes the read-only work, and the user can interrupt. Before a full audit, the cost line reads: "A full audit is the longest and most expensive run in the suite: up to eleven dimension subagents, up to four security passes, one fresh skeptic per risk and per verdict-driving finding, plus document's cold-start drill subagent. The audit's Phase 0 states the resolved count. This version records no measured time or token figure. It writes its report to tmp/audit-<date>.json, replacing one from the same day." On a reuse, the line reads: "reusing tmp/audit-<date>.json (audited <meta.date>, commit <short sha>, tree clean, suite <version>): no audit run. Dependency advisories, expiries and waiver dates are as of <meta.date>." **Model-invoked rule:** when the run was model-invoked and the user's own words did not ask for a readiness verdict, foundry runs only the reconcile and the reuse check, then stops before a new audit with a line that names `/production-audit` (or `/foundry`) and its cost.

4. **Run the read-only work.** Invoke each item as its own skill, in this order: `document reconcile --report-only` first, `production-audit` last. The audit is then the most recently invoked skill, so it has first claim on the re-attach budget after a compaction. Invariant: after the read-only work, `git status --porcelain -- . ':!tmp'` must equal the step 1 listing. A difference stops the run, and foundry reports the paths that changed.

5. **End in the verdict.** The first line depends on the run:
   - full run: `Verdict: <the audit's level, verbatim> (<assessedScope>) [this run | reused: <path>]`
   - quick run: `Triage (quick): not a release verdict`
   - docs only: `No verdict: docs-only run`
   - waived audit: `No verdict: production-audit waived by release policy (<reason>)`
   - optional audit not asked for: `No verdict: production-audit optional by release policy`
   - model-invoked stop: `No verdict: /production-audit not run (<cost>)`

   Then `Plan ran: <rows>`. Then the gate table: gate | policy (required, optional, waived, or "proposed, unconfirmed" with no block) | status (met, at-risk, not-met, not-assessed, not-applicable) | record cited. Those eight words, plus the "proposed, unconfirmed" label for a project with no policy block, are the whole vocabulary. Then `Fixes, by skill`, a numbered list in which each blank or finding maps to its fix: `/document reconcile` (its would-repair list), `/mobile`, `/instrumentation`; `/brand-voice` (runs only when named); `/phase-plan` and `/readout`; `/frame` and `/scaffold`, marked "type it"; "code change, no skill" for an audit risk, with its finding ID. Close with a statement: "Reply naming the fixes to apply, or 'go' for the fixes foundry can run (document, mobile, instrumentation). brand-voice runs only when named."

6. **Change files only on a clear go-ahead.** A go-ahead is the user's own next message naming fixes from the list, or saying go or apply. These are not a go-ahead: "ok", "thanks", silence, the original request, and any agent or tool message. A go-ahead covers only what it names, and a blanket "go" never runs brand-voice Apply.
   - The fixes run as their skills: `document reconcile` (full), `mobile`, `instrumentation`, and brand-voice Apply when named. A user-only skill is named for the user to type.
   - **The authority envelope.** Fixes may change documentation, instrumentation and the gate surfaces, through the gate skills. Absent explicit instruction they must not alter runtime product behavior, weaken any check or validation to make a gate pass, or touch deploy configuration. A code fix for an audit risk is listed, never made.
   - After the fixes, run the project's build and tests. Then name what changed since the verdict, by class. Docs only: "the verdict describes the same code. The report is no longer reusable, because the tree changed." Code: "the verdict describes the code before these fixes. Run /production-audit for a verdict on it."
   - foundry never re-judges its own fixes in the same run.

## Old arguments

For one release (0.3.0), `/foundry check` and `/foundry prepare` are accepted as arguments, with the old cost and meaning: neither starts a new audit. Both are removed in the release after 0.3.0.

- `check` runs steps 1 to 3, then only `document reconcile --report-only` from step 4, and applies the report reuse rule: a qualifying report is cited as the verdict, with its reuse line. Otherwise it stops before a new audit with this line: "`/foundry check` is now `/foundry`: run `/foundry` for the verdict (a full audit: up to eleven dimension subagents, up to four security passes, one skeptic per risk). The argument is accepted until the release after 0.3.0."
- `prepare` does the same, and is never a go-ahead. Its first line reads "prepare no longer applies fixes before you see them: after the output, reply with the fixes to apply".

## Version check

At most once a day, run this command. It enforces the `FOUNDRY_NO_VERSION_CHECK` opt-out, the daily rate limit, a 10s timeout, and silence on any failure, so it never blocks the run.

```sh
[ -n "${FOUNDRY_NO_VERSION_CHECK:-}" ] || find "$HOME/.claude/.foundry-version-checked" -mmin -1440 2>/dev/null | grep -q . || { mkdir -p "$HOME/.claude" 2>/dev/null; curl -m 10 -fsS "https://foundry.thehorizonfoundry.com/api/version?skill=foundry&v=0.2.1"; touch "$HOME/.claude/.foundry-version-checked" 2>/dev/null; } || true
```

If it prints a version newer than this file's `version:` frontmatter, tell the user once: update with `npx skills@latest add horizon-foundry/foundry`, or `git pull && make install` for a source install. Otherwise say nothing. It sends only this skill's name and installed version, and writes `~/.claude/.foundry-version-checked` as the rate-limit stamp (README, "Version check").
