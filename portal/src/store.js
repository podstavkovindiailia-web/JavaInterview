// Состояние приложения. Бэкенда нет: активная сессия и история хранятся в localStorage.
import { reactive, watch } from 'vue'

const KEY_ACTIVE = 'java-interview.active-session'
const KEY_HISTORY = 'java-interview.history'
const HISTORY_LIMIT = 50

function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    return value ?? fallback
  } catch {
    return fallback
  }
}

function save(key, value) {
  try {
    if (value == null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // переполнено хранилище или приватный режим: работаем без сохранения
  }
}

export const state = reactive({
  view: 'home', // home | session | results
  active: load(KEY_ACTIVE, null),
  history: load(KEY_HISTORY, []),
  resultId: null,
})

// Сессия, восстановленная после перезагрузки, ставится на паузу:
// время, пока вкладка была закрыта, в ответ не засчитываем.
if (state.active) {
  for (const item of state.active.items) item.runningSince = null
  state.active.paused = true
}

watch(() => state.active, (v) => save(KEY_ACTIVE, v), { deep: true })
watch(() => state.history, (v) => save(KEY_HISTORY, v), { deep: true })

const newItem = (code, added = false) => ({
  code,
  timeMs: 0,
  runningSince: null,
  hint: false,
  followups: false,
  answered: false,
  rating: null,
  skipped: false,
  added,
})

export const itemElapsed = (item, now = Date.now()) =>
  item.timeMs + (item.runningSince ? now - item.runningSince : 0)

function stopTimer(item) {
  if (item?.runningSince) {
    item.timeMs += Date.now() - item.runningSince
    item.runningSince = null
  }
}

function startTimer(session) {
  const item = session.items[session.index]
  if (item && !item.answered && !session.paused && !item.runningSince) {
    item.runningSince = Date.now()
  }
}

export const currentItem = () => state.active?.items[state.active.index] ?? null

export function startSession({ routeId, title, codes }) {
  state.active = {
    id: `s-${Date.now()}`,
    routeId,
    title,
    startedAt: Date.now(),
    finishedAt: null,
    index: 0,
    paused: false,
    items: codes.map((c) => newItem(c)),
  }
  startTimer(state.active)
  state.view = 'session'
}

export function resumeActive() {
  state.view = 'session'
}

export function discardActive() {
  state.active = null
}

export function goTo(index) {
  const s = state.active
  if (!s || index < 0 || index >= s.items.length || index === s.index) return
  stopTimer(s.items[s.index])
  s.index = index
  startTimer(s)
}

export function setPaused(paused) {
  const s = state.active
  if (!s) return
  s.paused = paused
  if (paused) stopTimer(s.items[s.index])
  else startTimer(s)
}

export function showHint() {
  const item = currentItem()
  if (item && !item.answered) item.hint = true
}

export function showFollowups() {
  const item = currentItem()
  if (item) item.followups = true
}

/** Кандидат закончил отвечать: таймер останавливается, открывается эталонный ответ для самопроверки. */
export function finishAnswer() {
  const item = currentItem()
  if (!item || item.answered) return
  stopTimer(item)
  item.answered = true
  item.skipped = false
}

export function rate(value) {
  const item = currentItem()
  if (!item) return
  if (!item.answered) finishAnswer()
  item.rating = value
}

export function skip() {
  const item = currentItem()
  if (!item) return
  stopTimer(item)
  item.answered = true
  item.skipped = true
  item.rating = null
  next()
}

export function next() {
  const s = state.active
  if (!s) return
  if (s.index < s.items.length - 1) goTo(s.index + 1)
}

/** Добавляет вопрос сразу после текущего (ветки «➜ Далее» и резерв). */
export function insertAfterCurrent(code) {
  const s = state.active
  if (!s || s.items.some((i) => i.code === code)) return false
  s.items.splice(s.index + 1, 0, newItem(code, true))
  return true
}

export function appendCodes(codes) {
  const s = state.active
  if (!s) return
  for (const code of codes) {
    if (!s.items.some((i) => i.code === code)) s.items.push(newItem(code, true))
  }
}

export function finishSession() {
  const s = state.active
  if (!s) return
  stopTimer(s.items[s.index])
  const result = {
    id: s.id,
    routeId: s.routeId,
    title: s.title,
    startedAt: s.startedAt,
    finishedAt: Date.now(),
    items: s.items
      .filter((i) => i.answered || i.hint || i.timeMs > 0)
      .map(({ runningSince, ...rest }) => rest),
  }
  state.history = [result, ...state.history.filter((h) => h.id !== result.id)].slice(0, HISTORY_LIMIT)
  state.active = null
  openResult(result.id)
}

export function openResult(id) {
  state.resultId = id
  state.view = 'results'
}

export function deleteResult(id) {
  state.history = state.history.filter((h) => h.id !== id)
}

export function goHome() {
  state.view = 'home'
  window.scrollTo(0, 0)
}

/** Итоги сессии: баллы, время, подсказки. */
export function summarize(items) {
  const rated = items.filter((i) => i.rating != null)
  const score = rated.reduce((sum, i) => sum + i.rating, 0)
  const totalMs = items.reduce((sum, i) => sum + i.timeMs, 0)
  const answered = items.filter((i) => i.answered && !i.skipped)
  const byLevel = {}
  for (const i of rated) {
    const level = i.code[0]
    byLevel[level] ??= { score: 0, max: 0, count: 0 }
    byLevel[level].score += i.rating
    byLevel[level].max += 2
    byLevel[level].count += 1
  }
  return {
    count: items.length,
    rated: rated.length,
    score,
    max: rated.length * 2,
    percent: rated.length ? Math.round((score / (rated.length * 2)) * 100) : 0,
    totalMs,
    avgMs: answered.length ? totalMs / answered.length : 0,
    hints: items.filter((i) => i.hint).length,
    skipped: items.filter((i) => i.skipped).length,
    byLevel,
  }
}

// Перед закрытием вкладки останавливаем таймер, чтобы не копить «мёртвое» время.
window.addEventListener('pagehide', () => {
  if (state.active && !state.active.paused) {
    setPaused(true)
    save(KEY_ACTIVE, state.active)
  }
})
