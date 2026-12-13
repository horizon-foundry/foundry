import test from 'node:test'
import assert from 'node:assert/strict'
import { preserve, preservedExcept } from '../preserve.mjs'

const BEFORE = `# T

## Phase 7 (Done)

- [x] shipped thing -> \`~/.claude/plans/one.md\`

## Backlog

- [ ] open thing
- [ ] another thing -> \`~/.claude/plans/two.md\`
  - [ ] nested step
- [ ] finished but unchecked
`
const kinds = (a, b) => preserve(a, b).map((m) => m.kind)

test('a pure reordering passes', () => {
  const after = `# T

## Backlog

- [ ] another thing -> \`~/.claude/plans/two.md\`
  - [ ] nested step
- [ ] open thing

## Done

- [x] shipped thing -> \`~/.claude/plans/one.md\`
- [x] finished but unchecked
`
  assert.deepEqual(preserve(BEFORE, after), [])
})

test('adding a date and moving an item to Done while checking it passes', () => {
  const after = BEFORE.replace('- [ ] open thing', '- [ ] 2026-01-01 open thing').replace('## Phase 7 (Done)', '## Done').replace('- [ ] finished but unchecked', '').concat('\n## Done\n\n- [x] finished but unchecked\n')
  assert.deepEqual(preserve(BEFORE, after.replace('## Done\n\n- [x] shipped', '## Old\n\n- [x] shipped')), [])
})

test('a dropped item is caught', () => {
  assert.deepEqual(kinds(BEFORE, BEFORE.replace('- [ ] open thing\n', '')), ['item-missing'])
})

test('a dropped nested checkbox is caught', () => {
  assert.deepEqual(kinds(BEFORE, BEFORE.replace('  - [ ] nested step\n', '')), ['item-missing'])
})

test('a dropped plan link is caught, on the item and in the file', () => {
  const m = preserve(BEFORE, BEFORE.replace(' -> `~/.claude/plans/two.md`', ''))
  assert.deepEqual(m.map((x) => x.kind), ['plan-link-missing'])
  assert.equal(m[0].detail, '~/.claude/plans/two.md')
})

test('a link kept elsewhere in the file but lost from its item is still caught', () => {
  const after = BEFORE.replace(' -> `~/.claude/plans/two.md`', '') + '\nSee ~/.claude/plans/two.md\n'
  assert.deepEqual(kinds(BEFORE, after), ['plan-link-missing'])
})

test('a silently edited title is caught', () => {
  assert.deepEqual(kinds(BEFORE, BEFORE.replace('open thing', 'open things')), ['item-missing'])
})

test('unchecked to checked outside Done is caught, inside Done it is not', () => {
  assert.deepEqual(kinds(BEFORE, BEFORE.replace('- [ ] open thing', '- [x] open thing')), ['checked-outside-done'])
  const inDone = BEFORE.replace('- [ ] open thing\n', '') + '\n## Done\n\n- [x] open thing\n'
  assert.deepEqual(preserve(BEFORE, inDone), [])
})

test('reopening a completed item is caught', () => {
  assert.deepEqual(kinds(BEFORE, BEFORE.replace('- [x] shipped thing', '- [ ] shipped thing')), ['unchecked'])
})

test('duplicate items must both survive', () => {
  const two = '## Backlog\n\n- [ ] same\n- [ ] same\n'
  assert.deepEqual(kinds(two, '## Backlog\n\n- [ ] same\n'), ['item-missing'])
})

test('checkbox lines inside code fences are not items', () => {
  assert.deepEqual(preserve('## A\n\n```\n- [ ] example\n```\n', '## A\n'), [])
})

test('a checkbox moved into a different fence kind is not preserved', () => {
  assert.deepEqual(kinds('## A\n\n- [ ] keep me\n', '## A\n\n```\n~~~\n- [ ] keep me\n'), ['item-missing'])
})

test('duplicate texts cannot mask a check outside Done', () => {
  const before = '## Up Next\n\n- [ ] foo\n\n## Done\n\n- [x] foo\n'
  const after = '## Now\n\n- [x] foo\n\n## Done\n\n- [x] foo\n'
  assert.deepEqual(kinds(before, after), ['checked-outside-done'])
})

test('a plan path must survive as a whole token', () => {
  const b = '- [ ] x -> `~/.claude/plans/a.md`\n'
  assert.deepEqual(kinds(b, '- [ ] x -> `~/.claude/old-plans/a.md`\n').includes('plan-link-missing'), true)
  assert.deepEqual(kinds(b, '- [ ] x -> `~/.claude/plans/a.md.bak`\n').includes('plan-link-missing'), true)
})

test('numbered and quoted checkboxes count', () => {
  assert.deepEqual(kinds('1. [ ] alpha\n2. [ ] beta\n', '- [ ] alpha\n'), ['item-missing'])
  assert.deepEqual(kinds('> - [ ] alpha\n', ''), ['item-missing'])
})

test('an unchanged file always passes, whatever punctuation surrounds a plan path', () => {
  for (const tail of ['.', ', see also', '**', ']', ': done', '#top']) {
    const x = `## Up Next\n\n- [ ] 2026-01-01 a -> ~/.claude/plans/a.md${tail}\n\nSee [~/.claude/plans/b.md].\n`
    assert.deepEqual(preserve(x, x), [], tail)
  }
})

test('a look-alike path does not stand in for the real one', () => {
  const b = 'See ~/.claude/plans/a.md.\n'
  assert.equal(preserve(b, 'See ~/.claude/myplans/a.md.\n').length, 1)
  assert.equal(preserve(b, 'See ~/.claude/plans/a.mdx.\n').length, 1)
})

test('a checkbox line with a lone CR is still an item', () => {
  assert.deepEqual(kinds('## Up Next\n- [ ] a\rb\n- [ ] keep\n', '## Up Next\n- [ ] keep\n'), ['item-missing'])
})

test('hostile long paths stay linear', () => {
  const t0 = Date.now()
  preserve('a/'.repeat(50000) + '\n', 'x\n')
  assert.ok(Date.now() - t0 < 1000)
})

test('an unchanged file passes for a plan path wrapped in any delimiter', () => {
  for (const [a, b] of [['(', ')'], ['"', '"'], ['<', '>'], ["'", "'"], ['[', '](x)'], ['', ',b'], ['', ';next']]) {
    const x = `## Up Next\n\n- [ ] 2026-01-01 t -> ${a}plans/a.md${b}\n`
    assert.deepEqual(preserve(x, x), [], a + b)
  }
})

test('a nested plans directory is still a plan path', () => {
  assert.equal(preserve('See ~/.claude/plans/sub/a.md.\n', 'nothing\n').length, 1)
})

test('hostile punctuation runs stay linear in preserve too', () => {
  const t0 = Date.now()
  const x = '- [ ] a -> ' + '!'.repeat(80000) + 'x\n'
  preserve(x, x)
  assert.ok(Date.now() - t0 < 1000)
})

test('preservedExcept accepts exactly the removed refs and reports every other loss', () => {
  const doc = '# T\n\n## Up Next\n\n- [ ] 2026-01-01 alpha -> `~/.claude/plans/a.md`\n  - [ ] child\n- [ ] 2026-01-02 beta -> `~/.claude/plans/b.md`\n- [ ] 2026-01-03 gamma\n'
  const ref = (title, date) => ({ section: 'Up Next', date, title })
  const noAlpha = '# T\n\n## Up Next\n\n- [ ] 2026-01-02 beta -> `~/.claude/plans/b.md`\n- [ ] 2026-01-03 gamma\n'
  // The plain check refuses the loss; the guarded one accepts it, including its child and plan link.
  assert.ok(preserve(doc, noAlpha).length > 0)
  assert.deepEqual(preservedExcept(doc, noAlpha, [ref('alpha', '2026-01-01')]), [])
  // Losing a second item is still reported.
  const noBeta = '# T\n\n## Up Next\n\n- [ ] 2026-01-03 gamma\n'
  assert.deepEqual(preservedExcept(doc, noBeta, [ref('alpha', '2026-01-01')]).map((m) => m.kind).includes('item-missing'), true)
  // Losing the other plan link alone is still reported.
  const noLink = '# T\n\n## Up Next\n\n- [ ] 2026-01-02 beta\n- [ ] 2026-01-03 gamma\n'
  assert.deepEqual(kinds(doc, noLink).includes('plan-link-missing'), true)
  assert.deepEqual(preservedExcept(doc, noLink, [ref('alpha', '2026-01-01')]).map((m) => m.kind), ['plan-link-missing'])
  // A ref that matches nothing, or an unrelated loss, is never waved through.
  assert.deepEqual(preservedExcept(doc, doc, [ref('nope', '2026-01-01')]).map((m) => m.kind), ['removed-ref-unresolved'])
  assert.equal(preservedExcept(doc, doc, []).length, 0)
})

test('preservedExcept never waves through a different item that shares the removed one\'s title', () => {
  // An item's identity is its section, date and title: naming 2026-01-01 foo must not excuse losing 2026-02-02 foo.
  const head = '# T\n\n## Up Next\n\n'
  const ref = { section: 'Up Next', date: '2026-01-01', title: 'foo' }
  const both = head + '- [ ] 2026-01-01 foo\n- [ ] 2026-02-02 foo\n'
  const keptNamed = head + '- [ ] 2026-01-01 foo\n'
  assert.deepEqual(preservedExcept(both, keptNamed, [ref]).map((m) => m.kind), ['item-missing'])
  // The same title in another section is another item too.
  const across = head + '- [ ] 2026-01-01 foo\n\n## Backlog\n\n- [ ] 2026-01-01 foo\n'
  const lostBacklog = head + '- [ ] 2026-01-01 foo\n\n## Backlog\n\n'
  assert.deepEqual(preservedExcept(across, lostBacklog, [ref]).map((m) => m.kind), ['item-missing'])
  // The honest removal of the named one still passes.
  assert.deepEqual(preservedExcept(both, head + '- [ ] 2026-02-02 foo\n', [ref]), [])
  // Every checkbox shape preserve() counts is an item here too: nested, dated nested, numbered, quoted.
  for (const other of ['- [ ] 2026-01-05 host\n  - [ ] foo\n', '- [ ] 2026-01-05 host\n  - [ ] 2026-03-03 foo\n', '1. [ ] 2026-02-02 foo\n', '> - [ ] 2026-02-02 foo\n']) {
    const withOther = head + '- [ ] 2026-01-01 foo\n' + other
    const lostOther = head + '- [ ] 2026-01-01 foo\n' + (other.startsWith('- [ ] 2026-01-05 host') ? '- [ ] 2026-01-05 host\n' : '')
    assert.deepEqual(preservedExcept(withOther, lostOther, [ref]).map((m) => m.kind), ['item-missing'], JSON.stringify(other))
    assert.deepEqual(preservedExcept(withOther, head + other, [ref]), [], 'removing only the named one passes: ' + JSON.stringify(other))
  }
})

test('preservedExcept passes the real output of removeItems', async () => {
  const { removeItems } = await import('../ops.mjs')
  const { parse } = await import('../parse.mjs')
  const { GOOD } = await import('./base.mjs')
  const d = parse(GOOD)
  const refs = [{ section: 'Up Next', date: '2026-03-01', title: 'Alpha item' }, { section: 'Backlog', date: '2026-03-04', title: 'Delta item' }]
  const r = removeItems(d, refs, d.hash)
  assert.ok(r.ok)
  assert.deepEqual(preservedExcept(GOOD, r.text, refs), [])
  assert.ok(preserve(GOOD, r.text).length > 0)
})
