# Verdict rules

Read this before Phase 4 writes the verdict. The level is computed from the evidence by the rules below. It is never chosen, and a justification cannot argue it up or down. The bundled `validate-report-invariants.mjs` recomputes it and fails a report whose `verdict.level` differs.

## Terms

- **The release** is `meta.auditedCommit`, deployed to the audience the release policy names, with every flow that commit enables. A flow nobody has used yet (the first report owner, the first paying customer) is still a flow. A path is reachable when nobody walked it today.
- **Settled** is a verification status of `confirmed`, `upgraded` or `downgraded`. **Unsettled** is `inconclusive` (the skeptic ran and could not decide) or `not-verified` (no skeptic ran).
- **A weighing risk** is a finding with `kind: risk` and severity Critical, High or Medium. Critical and High findings are risks and Low and Informational findings are improvements by binding, so only a Medium's kind is a judgment, made with one question: is a harm path reachable in the release this verdict authorizes? A finding filed as an improvement never weighs, whatever its severity.
- **A gate's effective disposition.** A `waived` gate whose `waiver.revisit` is before `meta.date` counts as `required`. Under a proposed policy every gate is `required`. Otherwise the declared `disposition` applies.
- **A gate's effective status.** A gate missing from `shipGates` reads as `not-assessed`. A `met` gate with no `record` dated on or before `meta.date` reads as `at-risk`. An `at-risk` gate that cites no finding and no strengths entry for what did run reads as `not-assessed`. Only `optional` gates, in-date `waived` gates and `not-applicable` gates do not weigh.
- **A dimension's effective state.** A dimension in `scope.dimensions` that no finding and no strengths entry names reads as `not-assessed`.
- **Dates.** Every date comparison (waiver revisit, acceptance, record) is against `meta.date`, never the clock, so a committed report never changes level on a later run.

## The level

On a **full** run, the first row that matches wins.

| Level | When |
|---|---|
| `do-not-ship` | A settled weighing Critical risk exists; or a settled weighing High risk exists without a valid acceptance; or a required gate is `not-met`. |
| `cannot-certify` | A weighing Critical or High risk is unsettled; or a required gate is not-assessed; or an `excludedDimensions` entry has status `not-assessed`; or an in-scope dimension is not-assessed. |
| `ship-with-known-risks` | Any weighing Medium risk exists, whatever its status; or a settled weighing High risk has a valid acceptance; or a required gate is at-risk. |
| `safe-to-ship` | Otherwise. |

On a **dimension** run: `do-not-ship` when a weighing Critical risk is settled, or a weighing High risk is settled without a valid acceptance; otherwise `cannot-certify`. A **quick** run runs no skeptic, so its findings are unsettled and it computes `cannot-certify`. A scoped run can say no from verified evidence and never says yes. Its gates are `not-assessed`, each with a `notAssessed` entry tagged with the gate.

`cannot-certify` is a verdict on the evidence, not on the product: the run could not settle enough to say yes and found nothing settled to say no.

## What do-not-ship means

Exactly the first row above on a full run, or its first clause on a scoped run. Medium risks alone never produce it: for a release with reachable Medium risks, the worst honest outcome is "Ready to ship, risks noted". A required gate that is `not-met` holds the release, as the `foundry` skill defines.

## The blocking set

`verdict.blockingFindingIds` is exactly the union of two sets: every weighing risk, whatever its status, and every finding tagged `gate: G` for each required gate G that is `not-met`. An unverified Critical is listed. A `cannot-certify` verdict that comes only from gates or dimensions can have an empty list: the reasons are the not-assessed gates, the not-assessed dimensions and the unsettled Critical or High findings.

## Acceptance

An acceptance is valid only on a settled High risk. A Critical can never be accepted. It needs `acceptedBy`, a `date` on or before `meta.date`, a `revisit` on or after `meta.date`, and a `record` (a file and line, or a URL) that a human wrote. For a High risk on a waived gate, the waiver line in the release policy block may serve as the record. A lapsed acceptance counts as none, and the finding then reads as an unaccepted High. Never invent an acceptance.

## The burden of proof sits on yes

A no needs a settled finding or a failed required gate. A yes (`safe-to-ship`) needs all of these:

- every dimension accounted for, once, in `scope.dimensions` or `excludedDimensions`;
- the four core dimensions (security, concurrency, reliability, infra) applicable on a full run;
- every in-scope dimension evidenced by at least one finding or strengths entry;
- every `met` gate citing a record;
- no unsettled Critical or High.

The checks confirm that a cited record exists and is dated, and that a strengths entry exists. They cannot confirm that a cited record is genuine or that a strengths entry reflects work that was done. Those two stay asserted by the run.

## Gate status definitions

| Status | Meaning | Must cite |
|---|---|---|
| `met` | The gate's checks ran and passed, or a current record is cited. | `shipGates[].record` with a `ref` and a `date` on or before `meta.date` |
| `at-risk` | Every check that ran passed, and a named part did not run. | A `notAssessed` entry tagged `gate: G` for what did not run, and a finding or strengths entry tagged `gate: G` for what did |
| `not-met` | A check failed. | At least one finding of any kind tagged `gate: G`; its severity stays independent of the gate |
| `not-assessed` | No check ran. | A `notAssessed` entry tagged `gate: G` |
| `not-applicable` | The gate has no surface here. | A one-line reason in `note` |

## The finding rules

The bundled `validate-report-invariants.mjs` checks each rule below and names it when a report breaks it.

| Rule | What it requires |
|---|---|
| `severity-kind` | Critical and High findings are `risk`. Low and Informational findings are `improvement`. Medium is the one band where kind is a judgment: "Is a harm path reachable in the release this verdict authorizes?" A Critical filed as an improvement weighs nothing, so only this rule catches it. |
| `verification-floor` | On a full or dimension run, every risk, every Critical or High, and every Medium improvement is verified: none is `not-verified`. A quick run settles nothing, so the floor does not bind it. |
| `kind-basis` | A Medium improvement carries `kindBasis`, the reason no harm path is reachable in the release. |
| `kind-settled` | A Medium improvement is settled (`confirmed`, `upgraded` or `downgraded`). If the skeptic is `inconclusive` on a Medium kind call, record the finding as `kind: risk` with status `inconclusive`: it then weighs as a Medium risk and the blocking set lists it. |
| `verification-notes` | A `downgraded`, `upgraded` or `inconclusive` finding carries `verification.refutationNotes`. |
| `evidence-scope` | `runtime-reproduced` confidence and a `reproduction` appear only when `scope.runtimePass` is true. |
| `evidence-anchored` | A `code-traced`, `runtime-reproduced` or `high-confidence` finding carries `location.line`, and its `evidence` names the `location.file`. |
| `stats` | `stats.bySeverity`, `stats.byDimension` and the `confirmed`, `downgraded`, `upgraded` and `inconclusive` counts equal what `findings[]` contains. `confirmed` counts every severity. `refuted` is not reconciled, because a refuted finding is not in `findings[]`. |

## The release policy

Absent a declared release policy, the run proposes one: each gate whose surface exists is required, and the report and the scorecard say 'policy: proposed, unconfirmed', so a result against it is provisional and never silently authoritative. Record it as `meta.releasePolicy.source: proposed`. A proposal only tightens: under it no gate is optional or waived.
