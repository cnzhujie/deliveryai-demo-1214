import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseStoredTheme, resolveInitialTheme } from '../src/lib/theme.ts'

test('parseStoredTheme: 仅接受 true/false，其他值视为无记录', () => {
  assert.equal(parseStoredTheme('true'), true)
  assert.equal(parseStoredTheme('false'), false)
  assert.equal(parseStoredTheme(null), null)
  assert.equal(parseStoredTheme(undefined), null)
  assert.equal(parseStoredTheme(''), null)
  assert.equal(parseStoredTheme('1'), null)
  assert.equal(parseStoredTheme('TRUE'), null)
})

test('resolveInitialTheme: 无记录时跟随系统，且不视为手动选择', () => {
  assert.deepEqual(resolveInitialTheme(null, true), { dark: true, manual: false })
  assert.deepEqual(resolveInitialTheme(null, false), { dark: false, manual: false })
})

test('resolveInitialTheme: 有记录时手动选择优先于系统偏好', () => {
  assert.deepEqual(resolveInitialTheme(true, false), { dark: true, manual: true })
  assert.deepEqual(resolveInitialTheme(false, true), { dark: false, manual: true })
})
