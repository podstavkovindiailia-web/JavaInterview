import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseInterviewMarkdown, parseNext } from '../src/parser.js'

const md = readFileSync(new URL('../../java-interview-questions-junior-senior.md', import.meta.url), 'utf8')
const data = parseInterviewMarkdown(md)

test('разбирает все вопросы трёх уровней', () => {
  const count = (l) => data.questions.filter((q) => q.level === l).length
  assert.ok(data.questions.length > 100)
  assert.ok(count('J') > 0 && count('M') > 0 && count('S') > 0)
  assert.equal(new Set(data.questions.map((q) => q.code)).size, data.questions.length)
})

test('у вопроса есть ответ, тема и ветки «Далее»', () => {
  const q = data.byCode['J-4']
  assert.match(q.title, /autoboxing/)
  assert.equal(q.topic, 'Основы языка и платформы')
  assert.match(q.answer, /```java/)
  assert.match(q.followups, /-128 до 127/)
  assert.deepEqual(q.next.links.map((l) => [l.code, l.kind]), [['J-16', 'уверенно'], ['J-5', 'плавает']])
  assert.doesNotMatch(q.answer, /Уточняющие|➜/)
})

test('маршруты собраны полностью', () => {
  assert.equal(data.routes.length, 6)
  const r1 = data.routes[0]
  assert.equal(r1.codes.length, 12)
  assert.equal(r1.minutes, 45)
  assert.deepEqual(r1.reserve, ['J-4', 'J-24', 'J-26', 'J-38', 'J-31'])
  for (const r of data.routes) assert.deepEqual(r.missing, [], r.title)
})

test('шкала оценки и шпаргалка на месте', () => {
  assert.match(data.scale, /от 0 до 2/)
  assert.match(data.cheatsheet, /O-нотация/)
})

test('parseNext понимает ветку без «уверенно/плавает»', () => {
  assert.deepEqual(parseNext('➜ **Далее:** J-3 (примитивы)').links, [{ code: 'J-3', label: 'примитивы', kind: null }])
})
