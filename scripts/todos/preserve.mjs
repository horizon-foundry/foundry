// Content-preservation check for rewrites (migrations). preserve(before, after) -> Missing[].
// Reports; never repairs.
import { parse, items, section, normalizeTitle } from './parse.mjs'

const BOX = /^(\s*(?:>\s*)*)(?:[-*+]|\d+[.)])[ \t]+\[( |x|X)\](?:[ \t]+([\s\S]*))?$/
const FENCE = /^\s*(`{3,}|~{3,})([\s\S]*)$/
const DATE = /^\d{4}-\d{2}-\d{2}\s*/
const DELIM = /[\s`()<>,;"']+/
// Trim prose punctuation and fragments so a path at the end of a sentence still counts as itself.
const TRAIL = new Set('.,:;*_)]!?')
// Linear right trim: an unanchored `+$` regex is quadratic on a long run of punctuation.
export const trimTrail = (t) => {
  let e = t.length
  while (e > 0 && TRAIL.has(t[e - 1])) e--
  return t.slice(0, e)
}
const clean = (t) => trimTrail(t.replace(/^[*_[]+/, '').replace(/#.*$/, ''))
const PLAN_TOKEN = /(?:^|\/)plans\/.+\.md$/
const ARROW = '\u0001'
const split = (text) => text.replace(/(^|\s)->(?=\s)/g, ` ${ARROW} `).split(DELIM).filter(Boolean)

const norm = (s) => s.replace(/\s+/g, ' ').trim().toLowerCase()

function extract(text) {
  const lines = text.split('\n')
  const out = []
  let fence = null
  let sec = ''
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].replace(/\r$/, '')
    const f = FENCE.exec(l)
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2].trim()) fence = null
      continue
    }
    if (f && !(f[1][0] === '`' && f[2].includes('`'))) {
      fence = f[1]
      continue
    }
    const h = /^##[ \t]+(.*?)[ \t]*$/.exec(l)
    if (h) sec = h[1].toLowerCase()
    const m = BOX.exec(l)
    if (!m) continue
    let rest = m[3] ?? ''
    const dated = DATE.exec(rest)
    const date = dated ? dated[0].trim() : null
    rest = rest.replace(DATE, '')
    let plan = null
    const p = /^([\s\S]*?)\s->\s+`?([^\s`]+)/.exec(rest)
    if (p) {
      rest = p[1]
      plan = clean(split(p[2])[0] ?? '')
    }
    let span = l
    for (let j = i + 1; j < lines.length && /^[ \t]+\S/.test(lines[j]); j++) span += '\n' + lines[j]
    out.push({ line: i + 1, checked: m[2] !== ' ', date, key: norm(rest), plan, section: sec, span, text: rest.trim() })
  }
  return out
}

const tokensOf = (text) => new Set(split(text).map(clean).filter(Boolean))

function planPaths(text) {
  const raw = split(text)
  const s = new Set()
  raw.forEach((t, i) => {
    const c = clean(t)
    if (PLAN_TOKEN.test(c) || (raw[i - 1] === ARROW && c.endsWith('.md'))) s.add(c)
  })
  return s
}

export function preserve(before, after) {
  const missing = []
  const b = extract(before)
  const a = extract(after)
  const byKey = new Map()
  for (const x of a) byKey.set(x.key, [...(byKey.get(x.key) ?? []), x])
  const reported = new Set()

  const pairs = []
  const leftover = []
  for (const bi of b) {
    const cands = byKey.get(bi.key) ?? []
    let k = cands.findIndex((c) => c.checked === bi.checked && c.section === bi.section)
    if (k < 0) k = cands.findIndex((c) => c.checked === bi.checked)
    if (k >= 0) pairs.push([bi, cands.splice(k, 1)[0]])
    else leftover.push(bi)
  }
  for (const bi of leftover) {
    const cands = byKey.get(bi.key) ?? []
    if (!cands.length) {
      missing.push({ kind: 'item-missing', line: bi.line, text: bi.text, detail: 'no item with this text survives' })
      continue
    }
    const ai = cands.shift()
    if (!bi.checked && ai.checked && ai.section !== 'done') {
      missing.push({ kind: 'checked-outside-done', line: bi.line, text: bi.text, detail: `now checked under "${ai.section}"` })
    } else if (bi.checked && !ai.checked) {
      missing.push({ kind: 'unchecked', line: bi.line, text: bi.text, detail: 'completed item reopened' })
    }
    pairs.push([bi, ai])
  }
  for (const [bi, ai] of pairs) {
    if (bi.plan && !tokensOf(ai.span).has(bi.plan)) {
      reported.add(bi.plan)
      missing.push({ kind: 'plan-link-missing', line: bi.line, text: bi.text, detail: bi.plan })
    }
  }
  const afterTokens = tokensOf(after)
  for (const p of planPaths(before)) {
    if (!afterTokens.has(p) && !reported.has(p)) {
      missing.push({ kind: 'plan-link-missing', line: 0, text: '', detail: p })
    }
  }
  return missing.sort((x, y) => x.line - y.line)
}

// preservedExcept(before, after, removedRefs) -> Missing[]. Like preserve, but the items named by
// `removedRefs` ({section, date, title}) are allowed to be gone: their whole spans are cut from
// `before` first, so everything else must survive. A ref that names no item, or more than one, is
// reported as `removed-ref-unresolved` (a request that cannot be matched to the file is never accepted).
export function preservedExcept(before, after, removedRefs) {
  const doc = parse(before)
  const problems = []
  const gone = new Set()
  for (const ref of removedRefs) {
    const sec = section(doc, ref.section)
    const key = normalizeTitle(ref.title)
    const hits = sec ? items(sec).filter((it) => it.date === ref.date && it.key === key) : []
    if (hits.length !== 1) {
      problems.push({ kind: 'removed-ref-unresolved', line: 0, text: ref.title, detail: hits.length ? 'matches more than one item' : 'matches no item' })
      continue
    }
    for (let i = hits[0].start; i <= hits[0].end; i++) gone.add(i)
  }
  const kept = doc.lines.filter((_, i) => !gone.has(i)).join('\n')
  // preserve() pairs checkboxes by text alone, so it cannot tell two with one title apart. Here a
  // checkbox's identity is its section, date and title, over every checkbox shape preserve() counts
  // (top-level, nested, numbered, quoted): each one left in `kept` must survive in `after` as itself.
  // This identity check is the item-loss judgement, so preserve()'s own item-missing is not repeated.
  // It checks a removal alone: a move in the same diff changes a checkbox's section and reads as a loss.
  const id = (x) => `${x.section}\u0000${x.date}\u0000${x.key}`
  const have = new Map()
  for (const x of extract(after)) have.set(id(x), (have.get(id(x)) ?? 0) + 1)
  const lost = []
  for (const x of extract(kept)) {
    const n = have.get(id(x)) ?? 0
    if (n > 0) have.set(id(x), n - 1)
    else lost.push({ kind: 'item-missing', line: x.line, text: x.text, detail: 'this item (same section, date and title) does not survive' })
  }
  const found = preserve(kept, after).filter((f) => f.kind !== 'item-missing')
  return [...problems, ...found, ...lost].sort((x, y) => x.line - y.line)
}
