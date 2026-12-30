# Foundry repo tasks

SKILLS_DIR := $(CURDIR)/skills
CLAUDE_SKILLS := $(HOME)/.claude/skills

.PHONY: install uninstall validate sync-bundled sync-version og-card check-kit

# Symlink every skill in skills/ into the user-global skills directory. The
# symlinks (not copies) keep the installed skills tracking git. Refuses to
# clobber a real directory that isn't already one of our symlinks.
install:
	@for dir in $(SKILLS_DIR)/*/; do \
		name=$$(basename "$$dir"); \
		target="$(CLAUDE_SKILLS)/$$name"; \
		if [ -e "$$target" ] && [ ! -L "$$target" ]; then \
			echo "ERROR: $$target exists and is not a symlink; refusing to replace it."; exit 1; \
		fi; \
		ln -sfn "$$dir" "$$target"; \
		echo "Installed: $$target -> $$dir"; \
	done

# Remove only the symlinks we created (those pointing back into this repo's
# skills/). Leaves any unrelated skill in ~/.claude/skills untouched.
uninstall:
	@for dir in $(SKILLS_DIR)/*/; do \
		name=$$(basename "$$dir"); \
		target="$(CLAUDE_SKILLS)/$$name"; \
		if [ -L "$$target" ]; then \
			link=$$(readlink "$$target"); \
			case "$$link" in "$(SKILLS_DIR)"/*) rm "$$target"; echo "Removed: $$target";; esac; \
		fi; \
	done

# Installs ship ONLY the skill's own directory (make install symlinks
# skills/<name>/), so anything a skill tells the agent to read must live inside
# it. Four files are therefore bundled copies of canonical originals (the report
# schema, the report invariant checker, and two templates), and this target
# re-copies all of them after any change to one.
sync-bundled:
	cp schema/audit-report.schema.json skills/production-audit/audit-report.schema.json
	cp scripts/validate-report-invariants.mjs skills/production-audit/validate-report-invariants.mjs
	cp reference/templates/BRAND.md skills/brand-voice/BRAND.template.md
	cp reference/templates/plan.md skills/phase-plan/plan.template.md
	@echo "Synced bundled copies into skills/production-audit/, skills/brand-voice/, skills/phase-plan/."

# Re-render the share card from its source and record both digests. The card
# is a PNG, so nothing downstream can read what it says; scripts/og/rendered.json
# is how `make validate` knows the PNG is the render of the committed source and
# not something restored, replaced or deleted. Needs network (Google Fonts, for
# IBM Plex Mono; Zalando Sans is the repo's own file) and, on a fresh machine,
# `npx --yes playwright install chromium-headless-shell`.
og-card:
	npx --yes playwright screenshot --viewport-size=1200,630 \
		--wait-for-timeout=2500 "file://$(CURDIR)/scripts/og/card.html" public/og.png
	@node -e 'const c=require("crypto"),f=require("fs");const h=p=>c.createHash("sha256").update(f.readFileSync(p)).digest("hex");const r={source:h("scripts/og/card.html"),render:h("public/og.png")};f.writeFileSync("scripts/og/rendered.json",JSON.stringify(r,null,2)+"\n");console.log("Recorded. Point og:image at /og.png?v="+r.render.slice(0,8)+" in lib/page-metadata.ts.")'

# Check the pin against a real checkout of the Horizon Foundry company repo,
# which holds the brand handoff this repo copies (docs/rebrand/assets). CI
# cannot do this (that repo is on nobody's CI disk), so it is a named target
# and not a silent part of validate: the default `make validate` compares this
# repo to a file in this repo, and only this target compares that file to the
# handoff. Run it whenever the company's mark, icons or font change.
check-kit:
	@test -n "$(KIT)" || { echo "usage: make check-kit KIT=<path to the Horizon Foundry company repo>"; exit 2; }
	node scripts/check-brand-assets.mjs --kit "$(KIT)"

# VERSION (repo root) is the suite version's single source of truth, bumped in
# the release roll-up commit. This stamps it into every surface that carries
# it; validate fails on drift, so the copies cannot diverge silently.
sync-version:
	sh scripts/sync-version.sh

# Runs in four parts. First, the scripts' own tests (the TODOS grammar, and the
# brand rules, which must fail on the retired identity), every skill visible
# on every public surface with every count claim matching
# (scripts/check-skill-surfaces.mjs), and the readiness map parsing with valid
# owners and evidence (scripts/check-readiness-map.mjs).
# Then the identity: the copies of the company's brand handoff against the
# pin, and the BUILT output against the retired mark, the retired display
# face and amber type (scripts/check-brand-assets.mjs,
# scripts/check-built-mark.mjs). Then the schema example and any published
# reports against the contract, routed by each file's schemaVersion
# (scripts/validate-reports.mjs: v5 to the current schema and invariants, the
# two published v4 reports to the frozen pair by path and sha256), and every
# private-audit summary in
# reports/summaries/ against its numbers-and-enums-only shape
# (scripts/check-summaries.mjs). Last, the version markers, so a stamped copy
# cannot drift from VERSION.
#
# The built-output sweep means `npm run build` has to precede this target, and
# it FAILS rather than skipping when .next/ is missing or stale: a gate that
# quietly skips is a gate that is green for the wrong reason.
# Also fails if any bundled skill copy has diverged from its canonical original
# (a fork in the schema would split the report contract between the installed
# skill and the site renderer; a fork in the invariant checker would let the
# checker an adopter runs disagree with the one that gates the repo; a fork in a template would hand adopters a
# different artifact shape than the repo documents), enforces the cross-field
# report invariants JSON Schema cannot express (the computed verdict level, the
# blocking set, scope honesty, gate evidence, stats accuracy, no em dashes, no
# personal paths) and runs the fixture tests that prove each rule rejects its
# port (scripts/test/), and enforces the
# version marker: VERSION agrees with every SKILL.md frontmatter and check
# URL, lib/site.ts, and SECURITY.md, and SKILL_SLUGS matches skills/ exactly.
validate:
	node --test 'scripts/todos/test/*.test.mjs' 'scripts/test/*.test.mjs'
	node scripts/check-skill-frontmatter.mjs
	node scripts/check-skill-surfaces.mjs
	node scripts/check-readiness-map.mjs
	node scripts/check-brand-assets.mjs
	node scripts/check-built-mark.mjs
	@cmp -s schema/audit-report.schema.json skills/production-audit/audit-report.schema.json || { \
		echo "ERROR: skills/production-audit/audit-report.schema.json is out of sync with schema/audit-report.schema.json. Run 'make sync-bundled'."; exit 1; }
	@cmp -s scripts/validate-report-invariants.mjs skills/production-audit/validate-report-invariants.mjs || { \
		echo "ERROR: skills/production-audit/validate-report-invariants.mjs is out of sync with scripts/validate-report-invariants.mjs. Run 'make sync-bundled'."; exit 1; }
	@cmp -s reference/templates/BRAND.md skills/brand-voice/BRAND.template.md || { \
		echo "ERROR: skills/brand-voice/BRAND.template.md is out of sync with reference/templates/BRAND.md. Run 'make sync-bundled'."; exit 1; }
	@cmp -s reference/templates/plan.md skills/phase-plan/plan.template.md || { \
		echo "ERROR: skills/phase-plan/plan.template.md is out of sync with reference/templates/plan.md. Run 'make sync-bundled'."; exit 1; }
	node scripts/validate-reports.mjs
	node scripts/check-summaries.mjs
	@v=$$(tr -d '[:space:]' < VERSION); ok=1; \
	[ -n "$$v" ] || { echo "ERROR: VERSION is empty."; exit 1; }; \
	for f in skills/*/SKILL.md; do \
		fv=$$(perl -ne 'if (/^version:\s*(\S+)/) { print $$1; exit }' "$$f"); \
		[ "$$fv" = "$$v" ] || { echo "ERROR: $$f frontmatter version ($$fv) != VERSION ($$v). Run 'make sync-version'."; ok=0; }; \
		uv=$$(perl -ne 'if (m{api/version\?skill=[a-z-]+&v=([0-9A-Za-z.\-]*)}) { print $$1; exit }' "$$f"); \
		[ "$$uv" = "$$v" ] || { echo "ERROR: $$f version-check URL carries v=$$uv, not $$v (a missing check section fails too). Run 'make sync-version', or add the standard Version check section."; ok=0; }; \
	done; \
	grep -q "early release (v$$v)" SECURITY.md || { echo "ERROR: SECURITY.md supported-versions line != VERSION ($$v). Run 'make sync-version'."; ok=0; }; \
	slugs=$$(perl -ne 'if (/SKILL_SLUGS/) { print "$$1\n" while /"([a-z-]+)"/g }' lib/site.ts | sort); \
	for d in $$(ls skills/); do echo "$$slugs" | grep -qx "$$d" || { echo "ERROR: skills/$$d missing from SKILL_SLUGS in lib/site.ts (its version checks would be dropped from capture)."; ok=0; }; done; \
	for s in $$slugs; do [ "$$s" = "SKILL_SLUGS" ] || [ -d "skills/$$s" ] || { echo "ERROR: SKILL_SLUGS entry '$$s' has no skills/ directory."; ok=0; }; done; \
	[ $$ok -eq 1 ] || exit 1; \
	echo "Version marker in sync at $$v."
