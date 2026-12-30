# Skill Authoring

How the Foundry skills are written so they resist being ignored. This is a suite standard: every skill here follows it, and any skill added to the suite must. It is the companion to `doc-set-spec.md`, that one governs the docs, this one governs the skills.

## The problem it solves

A skill is easy to bypass. Told to "run /foundry" or "do an audit," an agent can read it two ways: *invoke this skill* or *produce something like its output*. The second path throws away the exact thing the skill exists for, its protocol, its gates, its guardrails, and reproduces a hollow version of the outcome. A skill whose worth lives only in its output is one shortcut away from being useless.

So the standard has two halves: a rule for the caller, and a construction rule for the author.

## For the caller: a named skill is invoked, not reproduced

When a user names a skill or slash command ("run /harden", "do an X audit", "/foo"), invoking it and following it exactly, including its mandatory prep and gates, is required. A named skill is a command to run that skill, never a description of an outcome to hand-reproduce. If several are named, invoke each. Announce "Using [skill]", work through its steps in order, and report any step you skipped and why.

This rule ships with the suite (stated in the README and installable into an adopter's config) so an adopting agent inherits it. But a rule the model can rationalize past is not enough on its own, which is why the author's half exists.

## For the author: make the worth require the process

Author every skill so it cannot be satisfied by jumping to the output. Three mechanisms, used together:

1. **An observable opening gate, anchored to something real.** The skill opens by making itself visible: announce "Using [skill]", work through the numbered steps in the skill's `## Steps` section in order, and report any step skipped and why. The report is the tell, because a tool for making to-do items is not present in every harness. The anchor matters: a gate that says "work through the steps" while the skill has no step list is ceremony, because the agent invents its own decomposition and the tell proves nothing. The strongest gates bind the report to an artifact the skill itself resolves ("account for every gate the resolved policy names"). Every suite skill therefore carries a numbered procedure section (`## Steps`, or `## Phases` where the procedure is a staged pipeline), and the gate points at it by name.

2. **A required early artifact.** The skill's value is bound to an artifact the shortcut cannot fake: the audit's scored report and authz matrix, `document`'s truth-checklist run reported against the actual files, `phase-plan`'s written-and-indexed plan file. No artifact, skill not run.

3. **A confirmation gate before expensive or irreversible work.** For skills whose misfire is costly, require a user decision before acting: `brand-voice` drafts `BRAND.md` but it binds only after the human signs off; `foundry` states a full audit's cost before it runs one, stops before an audit the user's words did not ask for, and changes files only on a go-ahead that names the fixes. The gate is a hard stop the outcome-shortcut cannot cross.

A skill with none of these is a suggestion. A skill with all three is hard to fake and cheap to verify.

## Steps end in evidence, and gates bind the contract, not the path

Two construction rules keep a step list honest without strangling judgment:

- **Every step ends in a named check or artifact.** A step that ends in an activity ("review the copy") cannot be verified from the transcript; a step that ends in evidence ("report each surface against the four checks, pass or violation") can. Where the expected outcome is observable, state it, so the executing agent can confirm it is on track instead of drifting. A step whose completion nobody could dispute is the unit this suite is built from.

- **Gate the contract, not the path.** The mandatory parts of a skill are its entry contract (what must be declared or resolved before work starts) and its exit contract (the artifact and checks the run must leave behind). The middle, the diagnosis, the drafting, the judgment, stays adaptive: a step list that scripts every move overfits one path and makes the worker refuse sensible exceptions. When a section is judgment, say what the judgment must produce, not how to think it.

## Degraded runs are declared, never silent

When a run lacks a capability the skill prefers (no sub-agent tool, no way to ask the user, a missing helper or schema fetch), it degrades along the path the skill names, and it says so: the run's artifact or closing report opens with a declaration line naming the degradation and its reason. A silent degraded run is a failed run, because the reader prices the output as if the full process ran. "Unavailable" means the capability is not exposed in this session; it never means inconvenient.

## Retrieval honesty: present is not retrieved, retrieved is not used

A doc or instruction existing in the repo is not evidence it shaped behavior. Available, retrieved, invoked, and relevant are four separate facts, and a claim about any of them is verified in a session that did not inherit the authoring context. When a skill's worth depends on a future cold session finding something (a plan index, a standing instruction, a template), the skill verifies the finding path, not just the artifact's existence.

## Requalify when the worker changes

A skill is calibrated against the models and harnesses it actually ran on. When the underlying model or harness changes, re-run a representative journey (this repo's is the self-audit) before trusting prior calibration, and retire scaffolding the new worker no longer needs. Calibration is evidence, and evidence expires when the worker does.

## Honest limits: gates improve compliance, they do not guarantee it

An opening gate is a strong prompt, and a prompt can be rationalized past. Do not oversell it. The invariants that must *never* break get **deterministic enforcement** outside the prompt: a schema the artifact must validate against, a check that fails the build or the run (`make validate`, CI, or a script the skill itself bundles and numbers as a step), a hook that runs regardless of what the model decided. This suite practices it on its own contract: the report schema is enforced by ajv, and the cross-field hard rules (no unverified verdict-driving finding, scope honesty, stats accuracy, no personal paths, no em dashes) are enforced by a checker that ships inside the skill (`skills/production-audit/validate-report-invariants.mjs`, a bundled copy of `scripts/validate-report-invariants.mjs`) and runs as a numbered step in Phase 4, and again in the repo's `make validate`, not by trusting that Phase 3 was honored. When you author a skill, sort each rule: judgment calls live in the prompt; invariants get a machine check. A hard rule that only exists as prose is a hope.

## Independent evaluation beats self-grading

An agent grades its own work generously; no one lets their kid mark their own homework. A skill that judges quality, a review, a critique, a ship decision, does not evaluate in the same pass that produced the thing. It hands the judgment to an independent reviewer and synthesizes. The audit practices this: every critical, high, and verdict-driving finding goes to a fresh skeptic whose only job is to refute it against the code, and a blocking finding that cannot survive is dropped or downgraded. Two blind reads beat one confident guess. A related trap when a skill mixes deterministic checks with model judgment: do not prime the judge with the detector's raw output. A noisy detector makes the model condemn a sound result over fixable nits; a silent one makes it rubber-stamp a weak one. Run the mechanical checks and the judgment independently, then weave the two, rather than letting one anchor the other.

## Portability: name the capability, design for the weakest model

A skill that leans on a harness capability names the assumption and degrades when it is absent. Two bite in practice: spawning sub-agents (some harnesses require explicit user permission, or cannot in the current mode) and asking the user a structured question (not every harness can, outside a planning mode). A skill that fans out or asks should state what it needs and what to do without it, run the passes sequentially in one context, or stop and ask, rather than failing silently or skipping the work. And weaker models compress multi-step flows and skip steps a frontier model would infer are mandatory, so a step that must happen is written as a hard stop, not a suggestion, and an invariant that must hold is machine-enforced (see Honest limits), never left to the model's discretion. Author for the weakest model the skill will actually run on, not the one you tested with.

## Artifact value: every artifact earns its existence

A skill that emits artifacts must be able to say what each one is *for*. The test: an artifact supports a **decision** (the audit report feeds ship/no-ship), an **execution handoff** (the plan file a next session resumes from), an **operational responsibility** (the event plan a named owner reviews), or a **user outcome**. An artifact that supports none of these is ceremony, not output; cut it. And artifacts that outlive their moment carry a lifecycle: plan files open with `Status: active | completed | superseded | abandoned`, so a stale artifact reads as closed instead of ambiently authoritative.

## The pattern every suite skill opens with

Each SKILL.md carries this near the top, so the gate is the first thing read:

> **Using this skill:** announce "Using [name]" (and the mode, where the skill has modes), then work through the numbered steps in `## Steps` in order, and report any step you skipped and why.

The gate carries only what changes behavior after the skill loads. An argument against bypassing the skill reads only once the skill is already invoked, so it cannot prevent the bypass; it lives in the caller's rule above, not in the gate.

Two suite-wide fixtures ride alongside the gate, and every skill carries both. The frontmatter includes a `version:` key, stamped from the repo-root `VERSION` file by `make sync-version` and enforced by `make validate`; never hand-edit it. And the file ends with the standard `## Version check` section (copy it from any shipped skill, with this skill's name in the URL's `skill=` param): the disclosed, rate-limited, opt-out-enforced update check. The section holds three things only: the command, the one instruction (a newer version is told to the user once, anything else is silence), and the disclosure of what it sends and writes. The command enforces the rest of the contract, so the prose does not restate it. The gate itself stays one paragraph; the check lives in its own section so the gate reads as the gate.

## Each meaning lives in one place

A step holds the action and its check; a reference section holds the definition the step points at. A rule stated in both drifts, and the copy inflates its weight. Two consequences for the suite:

- **A Red flags section carries only tripwires the body does not state** (a symptom the agent can observe, such as "a frame longer than a page"). A bullet that restates a step is cut. A section with no such bullet is omitted.
- **Content one branch reaches lives in a sibling file**, behind a pointer in the step that reaches it. A step that every run reads stays inline. The sibling file lives inside the skill's own directory, because an install ships only that directory.

A hard prohibition is stated once, next to the positive target it protects ("audit what is written; a blank is a finding"), never repeated across sections.

Where a skill resolves its own work list (gates from a policy, entries from a frame), the gate binds the report to that resolved list instead, which is stronger: the agent cannot account for a list unless the resolution step ran.

## Every skill names its boundary (the "When NOT to use" section)

A trigger without a boundary invites skill creep: adjacent requests get absorbed because they superficially pattern-match, and the wrong skill produces a confident artifact for a question it was never designed to answer. A misroute is worse than a miss, because the output looks legitimate. So the boundary is as load-bearing as the trigger, and it is declared in two places:

1. **The frontmatter description names at least one refusal.** Routing happens at the description, before the skill body is ever read, so the strongest anti-trigger belongs there ("Not for backend-only or non-UI tasks").
2. **The body carries a `## When NOT to use` section**: two to five bullets, each naming an adjacent request the skill must refuse and where that request goes instead (another suite skill, a doc's owner, or "out of scope by design"). A refusal without a destination just strands the user; name the right home. Skills whose identity boundary needs more than routing (what the skill philosophically is not) may carry a fuller non-goals section as well; the routing bullets still exist.

The section also serves the run, not just the router: mid-execution, it is the check against scope creep ("this request drifted into territory the boundary refuses; stop and name the right skill"). A skill that cannot say what it refuses does not yet know what it is.

## "Gate" has four senses here (glossary)

The suite uses one word for four distinct mechanisms; when authoring, say which you mean:

1. **Opening gate**: the announce-and-account line at the top of every SKILL.md, the anti-bypass tell.
2. **Release gate**: a pre-ship requirement a project's release policy names (mobile, instrumentation, the audit), read by `foundry` and weighed by the audit's verdict.
3. **Confirmation gate**: a required human decision before expensive or binding work (a fix applied only on a go-ahead that names it, `BRAND.md` signed off before it binds).
4. **Access gate**: an authenticated surface (the Foundry site's `/reports` sign-in), which is about who may see something, not about process.

## Deeper method

For a full test-driven method of writing and hardening a skill (baseline the failure, write the minimal skill, close the loopholes), the `superpowers` skill collection's `writing-skills` is a good companion if you use it; it is an optional reference, not a dependency of this suite. This standard is the suite's house rule: it fixes the specific failure of skills being bypassed when named.
