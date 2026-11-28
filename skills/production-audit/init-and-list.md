# Init and list

Read only when invoked as `production-audit init` or `production-audit list`; neither runs an audit.

Reports are the artifact, so the skill that emits them also owns their attribution and history. The auth model, stated plainly: **the skills never require an account.** Sign-in exists for exactly one thing, viewing your published reports on the Foundry site, where each report is visible only to the email it belongs to.

- **Connect an owner (`production-audit init`, optional, once).** Read `~/.claude/foundry.json`; if it already holds an `owner` email, report "connected as <email>" and stop (idempotent; switch only when asked). Otherwise ask for the email (one question), normalize to lowercase, write `{"owner": "<email>"}` to `~/.claude/foundry.json`. From then on every report stamps `meta.owner` with it. Then point at the site's `/unlock` for the one-time magic link, but never block on it: sign-in is not part of `init` succeeding, and no owner file just means no stamp.
- **List local history (`production-audit list`, no sign-in).** Run this from the project root and relay its output as printed: every `tmp/audit-YYYY-MM-DD.json`, newest first, with project, date, verdict, critical and high counts, and path. These files are readable right here without any account; the web rendering is the only surface behind the magic link.

  ```sh
  node -e 'const fs=require("fs");const d="tmp";const fs2=fs.existsSync(d)?fs.readdirSync(d).filter(x=>/^audit-\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().reverse():[];for(const f of fs2){try{const r=JSON.parse(fs.readFileSync(d+"/"+f,"utf8")),s=r.stats.bySeverity;console.log([r.meta.project,r.meta.date,r.verdict.level,"critical "+s.critical,"high "+s.high,d+"/"+f].join("\t"))}catch(e){console.log("unreadable\t"+d+"/"+f)}}if(!fs2.length)console.log("no local audit reports in tmp/")'
  ```
