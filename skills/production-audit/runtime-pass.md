# Runtime pass

Read when the run has `--runtime`, before the browser opens. The pass drives the running product through a fixed set of scenarios, derived from the flow inventory, and records what it saw. It changes data only in a test target, never the code.

## Target and test accounts

Before any scenario, name the target origin and establish its kind: non-production, production, or unknown. The origin's name is never the evidence, because a host called `staging` can serve production data. A target is non-production only when one of two bases holds:

- **repo-documented.** The repo documents the origin as non-production, AND its data store differs from production's by an identifier visible without opening a secret: a project ref or a database host in committed config. Quote both in the basis.
- **operator-named.** The operator names the target as non-production for this run. Record the statement verbatim in the basis.

A test-mode publishable key (for example `pk_test_`) is never a basis. A pre-launch product often serves one on its production origin with real invited users in the database. A test-mode key is only a necessary condition for payment scenarios: a payment scenario runs only when `paymentKeyMode` is `test`, and never otherwise.

Two overrides settle the kind whatever the basis says. A served live-mode key, or a data-store identifier equal to production's, makes the target production whatever its name. A kind the run cannot establish is `unknown`, and `unknown` is treated as production.

Write the result to `meta.scope.runtime`: `target`, `targetKind`, `basisKind` (`repo-documented` or `operator-named`), `basis`, `paymentKeyMode` (`test`, `live`, `none` or `unknown`), `engines`, and `testAccounts`. That object is the record behind the readiness row `runtime-pass-on-safe-target`.

Production, or a target whose kind is not non-production, gets only the scenario rows the table marks `yes` under "On production". Every other row goes to `notAssessed` with its exact steps.

A scenario that writes (a submit, a double submit, a refresh or a disconnect during a write, an upload, a payment) runs only on a non-production target, signed in as a test account, and a payment scenario also needs `paymentKeyMode` `test`. Without that target or those accounts, each writing scenario goes to `notAssessed` with its exact steps. A scenario that did not run is never reported as passed.

The operator supplies the test accounts as named environment variables (for example `AUDIT_USER_EMAIL` and `AUDIT_USER_PASSWORD`). The pass refers to them by name only: the values never appear in chat, a subagent prompt, or the report. The pass never opens a secret file to find credentials.

## Scenarios

Apply each scenario to every inventory flow it fits. Record a failure as a finding with confidence `runtime-reproduced` and a `reproduction` that holds the steps and what was observed. Anchor it to code like any other finding: `location` is the entry point that the flow's inventory row names (the handler, action, or page that served the request), and the evidence quotes that line. When the observation points at a narrower line (the missing guard, the cache header), cite that line instead. A failure that the run cannot tie to any line in the repo is reported as a question, not a finding, under the quote rule in `subagent-brief.md`. Record a pass as one `strengths` entry per scenario, listing every flow the scenario passed on.

| Scenario | Applies to | Fails when | On production |
|---|---|---|---|
| Empty submit | Every form, submitted with no input | The server accepts it, writes a record, or answers 500; or no error names the field | no |
| Double submit | Every mutating flow: the submit control activated twice in quick succession, and the flow in two tabs where it allows that | More than one effect (two records, two charges, two emails) | no |
| Refresh mid-flow | Each step of a multi-step flow, and the moment after a submit before it completes | The flow dead-ends, loses entered input, or repeats an effect | no |
| Disconnect mid-action | Each mutating flow: the browser goes offline after the request starts, then reconnects | No visible failure state, a half-written result shown as complete, or a retry that repeats the effect | no |
| Slow network | Each primary route under a throttled profile (for example 400 kbps and 400 ms latency) | A hang with no loading state, or a control that can fire twice while waiting | read-only routes only |
| Back after sign-out | Sign in, open a private page, sign out, press back | Private content renders from the browser cache, or a reload shows it without signing in again | no (needs a test account) |
| Missing and invalid URLs | An unknown route, a malformed ID, and the ID of a deleted record. The deleted-record ID is a writing sub-scenario: it creates a record and deletes it first | Anything other than a not-found state: a 500, a blank page, a stack trace, or internal detail | the unknown route and the malformed ID only; the deleted-record ID is a writing sub-scenario and does not run |
| Long text | Every text and name field, and each place that shows the value. Enter a 5,000-character string and a 200-character unbroken token | The layout breaks or a control is hidden, the server stores more than its limit, or the page answers 500 | no (it writes) |
| Keyboard only | Each primary flow, completed with the keyboard alone | A control that cannot be reached or operated, a focus trap, or focus that is not visible | navigation only, never completing a flow that writes |
| Images off | Each primary route with image requests blocked | Content or a control that cannot be understood without its image | yes |
| Rendered accessibility and visuals | The shared primitives and each primary route | Contrast, focus visibility, or the accessibility tree and axe results that fail WCAG 2.2 AA | yes |

## Browser engines

Write each engine the pass exercised (`chromium`, `webkit`, `firefox`) into `meta.scope.runtime.engines`, and name them in the verdict justification. Each engine it did not exercise is one `notAssessed` entry. An engine the pass did not open is never reported as covered.

## What the pass does not prove

The pass reads the accessibility tree and runs axe. It does not run a screen reader, so how a reader announces output stays `not-assessed`. Real-device behavior, infrastructure state, capacity, backup and restore, and migration behavior stay `not-assessed` unless separately exercised. A browser on a laptop is not a phone, and the mobile gate's device checks stay with the `mobile` skill's matrix.
