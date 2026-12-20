import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseInterviewMarkdown } from '../src/parser.js'
import { recommendNext } from '../src/recommend.js'

const md = readFileSync(new URL('../../java-interview-questions-junior-senior.md', import.meta.url), 'utf8')
const data = parseInterviewMarkdown(md)

test('уверенный ответ ведёт по ветке «уверенно», слабый — по «плавает»', () => {
  // J-4: уверенно → J-16 · плавает → J-5
  assert.equal(recommendNext(data, 'J-4', 2, new Set())[0].code, 'J-16')
  assert.equal(recommendNext(data, 'J-4', 0, new Set())[0].code, 'J-5')
  assert.equal(recommendNext(data, 'J-4', 1, new Set())[0].code, 'J-5')
})

test('уже заданные и отмеченные коллегами вопросы не рекомендуются', () => {
  const rec = recommendNext(data, 'J-4', 2, new Set(['J-16', 'J-5']))
  assert.ok(rec.length > 0)
  assert.ok(!rec.some((r) => ['J-16', 'J-5', 'J-4'].includes(r.code)))
})
