Read when Phase 0 resolves the release policy: the gates the project declares and how each one weighs the verdict.

## The release policy: gates are project-specific

There is no universal gate list. A CLI has no mobile surface; a privacy-sensitive tool must not carry in-product telemetry; an internal dashboard for five colleagues does not need what a public launch needs. So the gates come from a **release policy** the project declares, not from this file.

The policy lives in the project's `PRODUCT.md` as a short block:

```
## Release policy
project_type: web-product        # scaffold profile: experiment | internal-tool | web-product | service | library
risk_tier: standard              # low | standard | high (regulated data, payments, safety)
launch_audience: public          # personal | internal | invite | public
commitments: []                  # human-declared, only those in force; each: requirement (SSO, EU residency...), evidence
recovery:                        # human-declared; production-audit checks the built system against it
  rto:                           # hours, blank until stated
  rpo:
gates:
  document: required
  mobile: required               # or: waived (<reason>, <owner>, <revisit date>) | optional
  instrumentation: required
  production-audit: required     # the authoritative verdict; required for any real audience
```

**Resolving the policy is the first step of a release decision.** If the block exists, run against it. If it does not, derive a proposal from what the project is (its scaffold profile, its surfaces, its audience; the profile informs the header fields and never a gate's disposition), with `commitments:` and `recovery:` blank (contracts are not in the repo), proceed against the derived proposal and stamp the first line of the run output "policy: proposed, unconfirmed"; a run against an unconfirmed policy is provisional, never silently authoritative. The run output always reproduces the policy block it ran against, verbatim, so persisting the policy into `PRODUCT.md` is a paste, not a reconstruction; the human writes it, copying `commitments:` and `recovery:` unchanged; the audit never asks for, suggests, or fills in their values, and a blank `recovery:` is `production-audit`'s finding. The proposal marks each gate whose surface exists as required, so a proposal only tightens. Never skip a gate the policy requires.

Higher risk tiers and wider audiences tighten the policy. They never loosen it. A `high` risk tier or `public` audience makes `production-audit` and its runtime pass hard requirements. A `personal` experiment may legitimately run with everything optional.

Policy strength governs how a gate weighs. A **required** gate that is `not-met` makes the verdict do-not-ship, and one that is `not-assessed` makes it cannot-certify (`verdict-rules.md`). An **optional** gate is assessed and reported the same way, but a failing optional gate does not by itself cap the verdict; it is information the human weighs, not a stop. **waived** and **not-applicable** are settled before scoring and are left alone. Past its revisit date a waiver lapses: score the gate from its record as a required gate (met, not-met, or not-assessed).
