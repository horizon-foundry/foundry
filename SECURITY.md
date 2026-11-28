# Security Policy

Foundry is a security and quality auditing suite, so its own security is held
to the bar it sets. If you find a vulnerability, please report it privately.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting: open the **Security** tab of this
repository and choose **Report a vulnerability**. That creates a private
advisory only the maintainers can see, so the issue is never exposed before it
is fixed.

Please do not open a public issue for a security problem.

Include what you found, where (a file and line, or a URL), and how to reproduce
it. We aim to acknowledge within a few days.

## Scope

- **The skills** run locally inside your own Claude Code. They read your code
  and report on it, and require no account. They make one call to Foundry's own
  server, a disclosed, rate-limited version check: at most daily, the skill name
  and its installed version, nothing else, opt out with `FOUNDRY_NO_VERSION_CHECK`
  (the README's "Version check" section is the full contract). Some skills also
  read a named rules file from this repository on raw.githubusercontent.com,
  on the `main` branch, so it always matches the skill text you installed from
  `main`. Some steps run ordinary tools that reach other
  hosts, only when that step runs: `production-audit` runs your dependency audit
  (`npm audit` sends dependency names and versions to your registry), checks
  registry resolution, may read repository settings through the GitHub API with
  your `gh` login, validates its report with `npx ajv-cli` (the npm registry,
  with the package kept in npm's cache, `~/.npm` by default), and on a
  `--runtime` run drives your app in a browser; `scaffold` checks a template's
  CI with `gh run list` and clones the template when you name one. Outside your project, the skills write the
  version-check stamp at `~/.claude/.foundry-version-checked`,
  `~/.claude/foundry.json` when you run `production-audit init`, and that npm
  cache. Run records go to your project's `tmp/` folder. Like any HTTPS
  request, the connection itself carries your IP address to our server; we do
  not record it or attach it to the event.
- **The site** hosts published audit reports. A report is private to its owner
  behind Supabase magic-link sign-in; only the public example reports are
  ungated, and non-owner report URLs return 404.

Generally out of scope: issues that require an already-compromised machine or a
self-inflicted action, and missing hardening with no demonstrated impact (a
note is still welcome).

## Supported versions

This is an early release (v0.2.1). The latest `main` is the supported version,
and fixes land there.
