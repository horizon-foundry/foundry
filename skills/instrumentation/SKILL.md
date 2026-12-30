---
name: instrumentation
version: 0.2.1
description: Use when adding analytics or event tracking, instrumenting a funnel or an activation flow, wiring a product-analytics tool (PostHog, etc.), or when you need to measure whether a feature works. Not for system observability (errors, latency, alerting); that is a different discipline.
---

# instrumentation

> **Using this skill:** announce "Using instrumentation", then work through the numbered steps in `## Steps` in order, and report any step you skipped and why.

## Overview

This is a ship gate, and its weight follows the project's declared release policy. `release-policy.md` in production-audit owns what required, optional, and waived each do to a release; this skill produces the record they are scored against.

Most instrumentation is added after the fact, as scattered `capture()` calls that never answer a real question. The discipline: decide what you need to learn first, instrument the whole path to it on one identity, make the capture reliable. Analytics that silently drops events or splits a user across two identities is worse than none: it produces confident, wrong funnels.

## When NOT to use

- System observability (errors, latency, saturation, alerting): a different question with its own discipline, assessed by `production-audit`'s operability dimension; never folded into the event plan (see "Product analytics is not observability").
- Choosing the product's success measure: the frame declares it; this skill derives activation from it and instruments the path.
- Building or reviewing the surface that DISPLAYS the numbers (a dashboard, a report, an experiment read-out): `readout`. This skill ends when reliable events exist; whether a reader can act on them without being misled is a separate discipline with its own failure mode.
- Scoring the instrumentation gate or issuing a ship verdict: `foundry` cites the records; `production-audit` judges.

## Steps

Each topic section below is the reference a step points at; the steps carry the order and the evidence.

1. **Name the funnel and the activation moment**, and the guardrail metric beside the activation target (see "Define the events" and its guardrail rule). Check: activation and guardrail are named before any code is written.
2. **Write the event plan table into the project's working-conventions doc**, columns: stage, event name, where it fires, properties, identity key. Beneath it add one `Guardrail:` line, one `Owner and cadence:` line (see "Operate it like production code"), and one `Consent:` line (where consent applies, and the code gate that enforces it). Check: the table plus all three lines exist in the doc.
3. **State the identity model as a short block above the table**: which entities exist, which entity keys each event (see "One identity model, everywhere"). Check: every event row's identity key names one of the declared entities.
4. **Wire capture** per "Capture reliably on the server" and "Env-gate and stay out of the way". Check: the build passes and capture no-ops without a key.
5. **Stitch QA**: fire one client stage and one server stage for the same actor and confirm the analytics tool shows one actor, not two, and, where the plan's `Consent:` line applies, that nothing fires before consent. Check: the run report states the result.
6. **Hand the display side to `readout`.** Name the surface the funnel will be read on and hand it off, rather than assembling a dashboard here. Check: the closing report names the surface and the handoff, or records that no surface is planned yet.
7. **Close with what remains unverified**, each item with the exact check to run. Check: the closing report lists them explicitly.

## Define the events before you build the feature

A funnel is the common shape, not the only one: some activation is a loop (retention, re-engagement) or a multi-path graph, not a straight line. Model whatever actually leads to value. When it is a funnel, name it first, from first touch to value:

- **view -> intent -> signup -> activation -> value -> retention**

For each stage, one event with a small, stable property set. The most important one is **activation**: the moment the product's value first lands (the "aha"), not signup. Activation does not always live on a user. Depending on the product, it lands on an account, a workspace, a project, a transaction, a provider/consumer pair, or a device. Name the entity whose activation you are measuring. Then instrument it so any path that reaches the value fires the same event. That way you measure the outcome, not one route to it.

**The event plan has a fixed home and a fixed shape** (Steps 2 and 3 write it, in the project's working-conventions doc). Capture code conforms to the table, never the other way around. Retrofitting the plan loses the early funnel forever.

**Name a guardrail alongside the activation target.** An activation number optimized in isolation is a trap: you can raise "reached value" by cheapening what counts as value, at the cost of retention, quality, support load, error rate, or unwanted behavior you were not watching. The guardrail is what must not get worse while activation goes up, instrumented in the same pass. A funnel with no guardrail measures motion, not health.

## One identity model, everywhere

The single most common instrumentation bug is a broken identity. It splits one actor across anonymous and authenticated, or across client and server, so every funnel silently under-counts. The fix is not "one distinct id" but **one identity model**. Name the entities that exist (user, account/workspace, project, device), how they relate, and which entity keys which event. Then apply that model everywhere.

- Every event's key is chosen deliberately from the model: funnel events on the actor moving through the funnel; cost and usage events on the account/tenant where the spend lands; fleet or device health on the device.
- Within one funnel, every stage uses the same key, or the stages will not stitch. A funnel whose client stages key on the user and server stages key on the tenant is the classic self-inflicted split.
- On login, stitch the pre-login anonymous events to the authenticated actor (the **identify/alias** calls in PostHog-style SDKs). The exact call and its merge semantics are vendor-specific, and getting them wrong can permanently corrupt identity history: use your tool's documented merge, alias an anonymous id into an identified one rather than the reverse, and never merge two already-identified actors.
- Step 5's stitch QA verifies this end to end; re-run it whenever auth or session code changes.

## Capture reliably on the server

Server SDKs batch too (`posthog-node` queues events and sends them when `flushAt` or `flushInterval` is reached), so an event waiting in the buffer is lost if the process halts first. Reliability breaks at the process boundary, and the host decides the mechanism:

- **A host that idles before it stops** (an auto-stopping machine): send each event at once and never await it (PostHog: `flushAt: 1, flushInterval: 0`).
- **A runtime that freezes right after the response, with an after-response hook** (Vercel functions, Cloudflare Workers): register the flush with the hook, so the platform keeps the process alive until the send ends (PostHog: pass the platform's `waitUntil` as the client's `waitUntil` option).
- **A runtime that freezes right after the response, with no such hook** (AWS Lambda): the send must finish before the handler returns. Await the flush as the handler's last step, raced against the time the invocation has left, and keep about 100 ms to return (PostHog: `flush`, which does not reject on a delivery failure).
- **A short-lived script or worker:** call the SDK's shutdown before the process exits.
- Success-path growth events can lose an occasional event. **Error and billing events must go through the flush mechanism above on every path, the failure path included**, never wait in a default batch.
- For events you genuinely cannot lose (billing, payments, entitlement changes), a flush is still best-effort: the process can die or the network can fail before it completes. Route those through a **durable outbox or queue** (write the event in the same transaction as the state change, deliver it reliably), not a fire-and-forget capture. Analytics accuracy and financial correctness are different bars.
- Never `await` an analytics round-trip in the hot path of a user action. The immediate send and the after-response hook send without holding the response. The one awaited flush, on a host with no hook, runs once at the end of the handler, bounded by the time left, never in the middle of the work. Blocking on a send (such as `captureImmediate`) is for a script that has no response to hold.

## Env-gate and stay out of the way

- Analytics **no-ops when its key is unset** (local, preview, tests). The product never depends on the analytics backend being up; a failed capture never breaks a user flow.
- Send only the properties the event plan names, and scrub error payloads and full URLs. Honor the browser's Global Privacy Control signal (`Sec-GPC: 1`, `navigator.globalPrivacyControl`) as an opt-out, and where the plan's `Consent:` line applies, fire nothing until the consent gate passes. Do-Not-Track is deprecated in favor of Global Privacy Control, so it is not a signal to rely on.

## Operate it like production code

Instrumentation that nobody owns rots into confident, wrong dashboards. The plan carries its own governance:

- **Schema and versioning.** Property sets are stable contracts. A breaking change to an event's meaning gets a new event name (or an explicit version property), never a silent redefinition; downstream funnels keep working and the history stays interpretable.
- **Dedup and idempotency.** Server retries and at-least-once delivery double-fire events. Where a double-fire would corrupt a metric (billing, activation counts), carry an idempotency key or dedup on a stable event id.
- **Data-quality checks.** After any release touching instrumented flows, confirm the funnel still emits end to end; a silently dead stage is worse than no stage.
- **A named owner and a review cadence.** The dashboard or saved funnel has an owner who looks at it on a stated cadence. An unread funnel is decoration, and the moment to notice a dead stage is the review, not the quarterly retro.

## Product analytics is not observability

Two different questions, two disciplines. Product analytics answers **"did the intended actor reach the intended value"** (this skill). System observability answers **"is the system behaving"**: errors, latency, saturation, dead jobs. Do not fold observability into the event plan, or the reverse. A p95 latency alert does not belong in a funnel. Activation does not belong in a metrics dashboard. Observability has its own bar, assessed by `production-audit`'s operability dimension.

## Measure activation, not vanity

Pageviews and raw signups have their uses (traffic mix, reach, channel comparison), but they do not answer whether the feature works. For that, instrument the drop-offs: where does the funnel leak between intent and activation? What fraction of new actors reach value in the first session?

## The gate demands a decision, not necessarily telemetry

The gate is "you can answer whether it is working and you decided how", not "every product emits events". Some products must not carry in-product telemetry: a dev tool that runs in the user's environment, a library, a privacy-sensitive surface. Phoning home from those is a trust violation, not instrumentation. For them, instrument up to the boundary you rightfully control (your site, your registry, the distribution funnel) and waive the rest deliberately.

One shape earns a narrow exception: a version or update check that exists for the user's benefit. It qualifies only when it clears every bar at once: the check does something for the user (tells them they are behind), the disclosure is part of the feature (what is sent, when, where it is written down), the opt-out is enforced in the command that runs the check rather than promised in prose, no user, machine, or install identity is ever attached, and a failed check never blocks or degrades the product. The byproduct counts are the only telemetry such a tool should carry.

**The waiver has a fixed home**: the release policy block in the project's PRODUCT.md, as the instrumentation gate's entry, `instrumentation: waived (<reason>, <owner>, <revisit date>)`. That is exactly where `production-audit` reads it. A waiver written there is the gate answered until its revisit date; a waiver stated nowhere is not a waiver, it is an undocumented gap, and the gate fails.

## Version check

At most once a day, run this command. It enforces the `FOUNDRY_NO_VERSION_CHECK` opt-out, the daily rate limit, a 10s timeout, and silence on any failure, so it never blocks the run.

```sh
[ -n "${FOUNDRY_NO_VERSION_CHECK:-}" ] || find "$HOME/.claude/.foundry-version-checked" -mmin -1440 2>/dev/null | grep -q . || { mkdir -p "$HOME/.claude" 2>/dev/null; curl -m 10 -fs "https://foundry.thehorizonfoundry.com/api/version?skill=instrumentation&v=0.2.1"; touch "$HOME/.claude/.foundry-version-checked" 2>/dev/null; } || true
```

If it prints a version newer than this file's `version:` frontmatter, tell the user once: update with `npx skills@latest add horizon-foundry/foundry`, or `git pull && make install` for a source install. Otherwise say nothing. It sends only this skill's name and installed version, and writes `~/.claude/.foundry-version-checked` as the rate-limit stamp (README, "Version check").
