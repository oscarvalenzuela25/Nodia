import assert from 'node:assert/strict'
import test from 'node:test'
import { Linter } from 'eslint'
import { changedTestPaths, testQualityConfig } from '../lint-changed-tests.mjs'

test('selects new and changed Client test files and excludes deleted, unchanged and out-of-scope files', () => {
  const diff = Buffer.from([
    'M', 'nodia-client/src/test/changed.test.ts',
    'A', 'nodia-client/src/test/new test.test.tsx',
    'D', 'nodia-client/src/test/deleted.test.ts',
    'R100', 'nodia-client/src/test/old.test.ts', 'nodia-client/src/test/moved.test.ts',
    'R100', 'nodia-client/other.test.ts', 'nodia-client/src/test/moved-in.test.ts',
    'R090', 'nodia-client/src/test/old-name.test.ts', 'nodia-client/src/test/renamed.test.ts',
    'M', 'nodia-client/src/test/helper.ts',
    'M', 'nodia-server/src/test/server.test.ts',
    '',
  ].join('\0'))
  assert.deepEqual(changedTestPaths(diff, [
    'nodia-client/src/test/untracked.test.ts',
    'nodia-client/src/test/changed.test.ts',
    'nodia-db/src/test/untracked.test.ts',
  ]), [
    'src/test/changed.test.ts', 'src/test/moved-in.test.ts', 'src/test/new test.test.tsx',
    'src/test/renamed.test.ts', 'src/test/untracked.test.ts',
  ])
  assert.deepEqual(changedTestPaths(Buffer.alloc(0)), [])
})

test('warns on the reviewed static CSS, DOM order and catalog markup patterns', () => {
  const messages = new Linter().verify(`
    import { it, test as check } from 'vitest'
    it.each(['dark', 'light'])('checks colors', mode => {
      renderPanel(mode)
      expect(getComputedStyle(panel).borderRadius).toBe('0px')
    })
    it('checks order', () => {
      expect(filter.compareDocumentPosition(search)).toBe(4)
    })
    check('counts headers', () => {
      expect(table.querySelectorAll('th')).toHaveLength(4)
    })
  `, [testQualityConfig], 'src/test/regressions.test.tsx')
  assert.equal(messages.length, 3)
  assert.ok(messages.every(({ severity, ruleId }) => severity === 1 && ruleId === 'nodia/prefer-observable-ui-test'))
})

test('allows layout assertions alongside keyboard or loading behavior and ignores pure units', () => {
  const messages = new Linter().verify(`
    import { test } from 'vitest'
    test('search follows filter by keyboard', async () => {
      await user.tab()
      expect(search).toHaveFocus()
      expect(filter.compareDocumentPosition(search)).toBe(4)
    })
    test('shows the placeholder until a response', () => {
      expect(loading).toHaveStyle({ borderRadius: '0px' })
      view.rerender(loaded)
      expect(results).toBeVisible()
    })
    test('paginates', () => {
      expect(paginate(items)).toHaveLength(5)
    })
  `, [testQualityConfig], 'src/test/behavior.test.ts')
  assert.deepEqual(messages, [])
})
