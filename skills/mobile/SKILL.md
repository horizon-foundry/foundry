---
name: mobile
version: 0.2.1
description: Use when building or fixing a mobile, touch, or small-screen experience, when a layout breaks on a phone, or when a desktop-designed feature needs to hold up on a real device. Not for products with no mobile surface; that gate resolves not-applicable.
---

# mobile

> **Using this skill:** announce "Using mobile", then work through the numbered steps in `## Steps` in order, and report any step you skipped and why.

## Overview

This is a ship gate where a mobile surface exists, and its weight follows the project's declared release policy (`release-policy.md` in production-audit owns the required/optional/waived semantics). Absent a declared policy, required is the default for any real audience: a core flow that breaks on a phone holds the release.

Desktop-designed UI does not degrade gracefully to a phone. It breaks in specific, repeatable ways. The core discipline is not a list of CSS fixes. It is a loop (steps 1 to 4): **reproduce the exact reported state and instrument it before you change anything.** The most common mobile failure is not the bug itself. It is misdiagnosing the bug and fixing the wrong mechanism. Everything after the steps is a catalog of **diagnostic candidates**: the usual suspects the probe confirms or clears, never fixes to apply blind.

## When NOT to use

- A product with no mobile surface (a headless service, a CLI, a desktop-only internal tool): the honest gate status is `not-applicable` with a one-line reason (the same status `production-audit`'s shipGates carry). Do not invent work; declare the status and move on.
- General visual or interaction polish with no mobile defect or gate in play: that is design work, not this skill.
- Weighing mobile findings into a release verdict: the audit and the release policy own the weighing; this skill produces the filled matrix they cite.

## Steps

Two kinds of run reach this skill. A **bug run** starts from a reported defect: start at step 1, and end at step 6. A **gate-verification run** has no reported defect (this is how `foundry` invokes it after a go-ahead, to close a mobile gate): start at step 5, and end at step 6. A matrix row that fails during a gate run is a defect: take it through steps 1 to 4, then return to step 5.

1. **Reproduce the exact state, untouched, and instrument it before you change anything.** Load the surface at a real device width and look before you touch. If the report is "on first load X happens", capture first-load-untouched, not the state after you interact. Read the actual mechanism, not the symptom: `document.activeElement` (is something autofocused?), scroll position (did the page scroll to an input?), `getComputedStyle`, and `matchMedia('(pointer: coarse)').matches`. A white bar or a scrolled page has several possible causes. Confirm which one before fixing. Fixing the plausible cause instead of the real one is the biggest mobile time sink. Check: the observed mechanism is recorded before anything changes.
2. **Diagnose against the candidate catalog** ("The usual suspects"), naming the confirmed cause. Check: the cause is stated with its probe evidence, not assumed.
3. **Fix minimally at the confirmed cause.** Check: the change touches the confirmed mechanism, nothing speculative.
4. **Re-verify the original probe on the fixed state, at a real device width.** 393px (a Pixel-class width) is the working verification width. Check **zero horizontal overflow** on every state, including any fullscreen/overlay: `document.documentElement.scrollWidth <= document.documentElement.clientWidth`. Never compare against `innerWidth`: under Chromium mobile emulation it grows to fit the overflowing content, so the probe passes while the page scrolls sideways. Headless Chromium cannot emulate a real soft keyboard or a coarse pointer. Force `matchMedia` to exercise the coarse branches in automation. But treat anything involving the software keyboard, autofill, or touch gestures as unverified until a real device confirms it. A real-device screenshot only confirms a captured layout state; it cannot confirm a gesture, the software keyboard's behavior, autofill, or a focus transition, which need a real interaction pass. Match the evidence to the claim: say what a screenshot actually proved, and say what still needs hands on a device, rather than claiming it works. Check: the probe that showed the failure now shows it resolved, and overflow is zero on every state.
5. **Walk the verification matrix** through the core flows (see "The verification matrix"). Step 4's evidence rules bind every row, on a gate run too: zero overflow on every state including overlays, `matchMedia` forced for the coarse branches, a screenshot claimed only for the layout state it captured, and anything involving the software keyboard, autofill, or touch gestures unverified until a real device confirms it. Check: every matrix row has a result.
6. **Emit the filled matrix as the run's artifact**: report it in the closing output and write it to `<project>/tmp/mobile-matrix-<date>.md`. Before the first write, run `git -C <project> check-ignore -q tmp/mobile-matrix-<date>.md`. Exit 0 (ignored): write. Exit 1 (not ignored): say so in the closing output, write the file, do not commit it, and suggest adding `tmp/` to the project's `.gitignore`. Exit 128 (not a git repository): say so and write. Check: the file exists and every row reads pass, fail, unverified, or not-applicable, as the matrix section defines.

## Touch is not mouse

Branch behavior on input capability. Do not assume one input model. `(pointer: coarse)` is the working probe, with a caveat: it detects the primary pointer, not "a phone". Touch laptops and tablets with keyboards carry both input kinds. So treat it as "touch is likely", confirm with the step 1 instrumentation, and never use it to hide functionality:

- **Never grab focus unsolicited on a coarse pointer.** Autofocusing an input on mount pops the keyboard and autofill and scrolls the page before the user acts. On a coarse pointer, do not autofocus at all: let the keyboard open on the user's tap. `focus({ preventScroll: true })` stops the scroll jump but not the keyboard pop, so it is a mitigation for the rare justified autofocus, not a blanket rule.
- **Desktop-only event bindings silently break on touch.** `wheel`, `mouseenter`, `hover` never fire the same way (or at all) on touch. Prefer Pointer Events (`pointerdown`/`pointermove`), which unify mouse, touch, and pen so one path covers all of them. Where a legacy `wheel`/`mouse*` binding is unavoidable, add a parallel `touchstart`/`touchmove` path feeding the same logic and keep the two in sync.
- **Put hover states in CSS, not JS**, or touch devices get stuck in hover.
- **Gestures differ by input.** A precise pointer can afford a deliberate two-step gesture. A thumb wants a single decisive swipe. Tune per input type.

## The usual suspects (diagnose, then fix)

Each of these is a candidate cause to check against the probe, with its tradeoff named. None is a rule to apply unprompted:

- **Overscroll / rubber-band:** when an overlay or gesture surface misbehaves, suspect scroll chaining. The fix is `overscroll-behavior: none` on the relevant scroll container (plus a body-lock class during overlays). It has a real cost: on `html`/`body` it also kills pull-to-refresh, which users expect on content pages. Contain it to the surfaces that need it. Only go global deliberately.
- **The keyboard occluding bottom-docked controls:** prefer the no-JS path. Set `interactive-widget=resizes-content` in the viewport meta, so the keyboard shrinks the layout viewport and your `bottom: 0` controls ride above it. Reach for a `visualViewport` height sync only if that is not enough.
- **Treat `100vw` as a suspect, not an automatic bug.** It overflows when a classic scrollbar gutter exists (desktop, some Android settings), because it measures the viewport including the scrollbar. When the overflow probe fails, check for it. Where it is confirmed as the mechanism, `left: 0; right: 0` (or `100%`) is the fix.
- **Unbreakable inline tokens** (long URLs, hashes, code identifiers) have no break point, so one token wider than the line pushes the whole page sideways. Confirm by finding the widest element when the overflow probe fails. The fix is `overflow-wrap: break-word` on the prose container. It leaves min-content sizing alone, so tables keep scrolling inside their own box; use `anywhere` only where the container must shrink below the token.
- **Fixed heights clip content** on small screens. Prefer `height: auto` (or `min-height`) below your breakpoint.
- **Viewport height:** `100vh` is inconsistent on mobile (browser chrome is counted differently across browsers and scroll states). Where a full-viewport height is genuinely needed, use `100dvh`. Often the better fix is to not need a full-viewport height.
- **Safe areas:** on notched devices, pad with `env(safe-area-inset-*)` and set `viewport-fit=cover` when content goes edge to edge.
- **Touch targets too small:** the gate is WCAG 2.2 AA SC 2.5.8: every target is at least 24 by 24 CSS px, or a 24px circle centred on its bounding box meets no other target and no 24px circle centred on another undersized target (two adjacent 8px dots at an 18px pitch fail). The audit bar is the same standard. Primary controls aim higher, at 44 CSS px (iOS guidance, and WCAG 2.5.5 AAA) and 48dp (Android guidance). A target between 24 and those figures passes the gate: record it as a recommendation, not a fail. For a small visual glyph, keep the glyph small and expand the hit area with padding plus negative margin (or a `::before { position:absolute; inset:-N }`); the visible pixels stay small and it is snapshot-safe. The expanded hit areas of neighbours must never overlap: keep the pitch between adjacent centres at least the hit-area size, and where the layout cannot give that, enlarge the real box or the gap instead. A row of small dots that overlap sends the tap to the wrong neighbour.
- **A fix entangled with fragile code:** when the fix touches a surface with animation, FLIP, or gesture physics, prefer the CSS-only or declarative mechanism (a body-lock class, `interactive-widget`, `overscroll-behavior`) over JS that threads into the physics. The mobile fix should be additive and removable, not entangled.

## iOS Safari caveats

Where the product supports iOS, verify separately on it. Android + Chromium is not a proxy, so a product that ships to both platforms checks both; one scoped to a single managed platform checks that one and says so. Known differences: `overscroll-behavior` is Safari 16+; `body { overflow: hidden }` does not fully lock iOS (you may need a `position: fixed` body lock that preserves scroll position); `interactive-widget` support varies; `100dvh` and a `visualViewport` sync are often needed where Android was fine.

## The verification matrix

One width is a spot check, not verification. When mobile is a release gate, walk the **core flows** through:

| Axis | Check |
|---|---|
| Widths | Reflow (320px, the WCAG 2.2 AA 1.4.10 width the audit tests), narrow (~360px), standard (~393px), large (~430px); zero horizontal overflow at each |
| Orientation | Landscape on the standard width; nothing clipped, overlays still usable |
| Text zoom | OS/browser text size raised (~200%); layouts reflow, nothing truncates into meaninglessness |
| Software keyboard | Open on every input in the flow; the focused field and the submit affordance both visible |
| Keyboard-only | The flow completes without touch (external keyboard users, switch access) |
| Real devices | Follow the product's declared support matrix: for a product that supports both, one pass on real iOS Safari AND one on real Android Chrome; a product scoped to one managed platform verifies that one and records the scope. Emulators do not exercise the soft keyboard, autofill, or scroll physics |

**The filled matrix is the run's artifact** (step 6). One row per case (each width, landscape, text zoom, software keyboard, keyboard-only, iOS Safari, Android Chrome), per core flow. Each row is marked pass, fail, unverified (with the exact check to run), or not-applicable (with a one-line reason, such as a flow with no input having no software keyboard row). Never drop a row and never mark an unrun row pass. The file lets a later `foundry` run or audit cite a record instead of a claim. An unfilled matrix means the skill did not run.

Anything the run could not cover is reported as unverified, with the check to run. This is the same honesty rule the audit uses. "Works on mobile" with an untested matrix row is a claim, not a result.

## Version check

At most once a day, run this command. It enforces the `FOUNDRY_NO_VERSION_CHECK` opt-out, the daily rate limit, a 10s timeout, and silence on any failure, so it never blocks the run.

```sh
[ -n "${FOUNDRY_NO_VERSION_CHECK:-}" ] || find "$HOME/.claude/.foundry-version-checked" -mmin -1440 2>/dev/null | grep -q . || { mkdir -p "$HOME/.claude" 2>/dev/null; curl -m 10 -fs "https://foundry.thehorizonfoundry.com/api/version?skill=mobile&v=0.2.1"; touch "$HOME/.claude/.foundry-version-checked" 2>/dev/null; } || true
```

If it prints a version newer than this file's `version:` frontmatter, tell the user once: update with `npx skills@latest add horizon-foundry/foundry`, or `git pull && make install` for a source install. Otherwise say nothing. It sends only this skill's name and installed version, and writes `~/.claude/.foundry-version-checked` as the rate-limit stamp (README, "Version check").
