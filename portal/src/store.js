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
  state.active.paused = state.active.index >= 0
}

watch(() => state.active, (v) => save(KEY_ACTIVE, v), { deep: true })
watch(() => state.history, (v) => save(KEY_HISTORY, v), { deep: true })

const newItem = (code, added = false, started = true) => ({
  code,
  started, // в режиме интервьюера таймер стартует вручную, после того как вопрос озвучен
  reveal: false, // ответ, открытый интервьюером (не считается подсказкой)
  byColleague: false, // вопрос задал коллега: таймера нет, но карточку можно заполнить
  notes: '',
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
  if (item && item.started !== false && !item.byColleague && !item.answered && !session.paused && !item.runningSince) {
    item.runningSince = Date.now()
  }
}

export const currentItem = () => state.active?.items[state.active.index] ?? null

export function startSession({ routeId, title, codes, mode = 'route' }) {
  state.active = {
    id: `s-${Date.now()}`,
    mode, // route | free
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

/** Режим интервьюера: вопросы выбираются вручную из всей базы. */
export function startFreeSession() {
  startSession({ routeId: 'free', title: 'Режим интервьюера', codes: [], mode: 'free' })
  state.active.index = -1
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
  if (s.index >= 0) stopTimer(s.items[s.index])
  // выбранный, но не заданный вопрос не держим в сессии
  const before = s.items.length
  const leaving = s.index
  dropUntouchedCurrent()
  if (s.items.length < before && index > leaving) index--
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
  if (!item || item.answered) return
  if (state.active.mode === 'free') item.reveal = true
  else item.hint = true
}

/** Режим интервьюера: выбрать вопрос (таймер не запускается). */
export function selectQuestion(code) {
  const s = state.active
  if (!s) return
  const existing = s.items.findIndex((i) => i.code === code)
  if (existing !== -1) return goTo(existing)
  dropUntouchedCurrent()
  s.items.push(newItem(code, false, false))
  goTo(s.items.length - 1)
}

const isUntouched = (i) => !i.started && !i.answered && i.rating == null && !i.notes?.trim()

/** Выбранный, но ещё не заданный вопрос убираем, чтобы он не попал в итог. */
function dropUntouchedCurrent() {
  const s = state.active
  const item = currentItem()
  if (s.mode !== 'free' || !item || item.byColleague || !isUntouched(item)) return
  s.items.splice(s.index, 1)
  s.index = s.items.length ? Math.min(s.index, s.items.length - 1) : -1
}

/** Вопрос озвучен: запускаем таймер. */
export function startAsking() {
  const item = currentItem()
  if (!item || item.started || item.byColleague) return
  item.started = true
  startTimer(state.active)
}

/**
 * Отметить вопрос как заданный коллегой (или снять отметку).
 * Такой вопрос не рекомендуется повторно, а его карточку (оценку и заметки) можно заполнить.
 */
export function toggleColleague(code) {
  const s = state.active
  if (!s) return
  const idx = s.items.findIndex((i) => i.code === code)
  if (idx === -1) {
    const item = newItem(code, false, false)
    item.byColleague = true
    s.items.push(item)
    return
  }
  const item = s.items[idx]
  if (!item.byColleague) {
    if (item.started || item.answered) return // уже задавали мы сами
    item.byColleague = true
    if (idx === s.index) stopTimer(item)
    return
  }
  item.byColleague = false
  if (isUntouched(item) && idx !== s.index) {
    s.items.splice(idx, 1)
    if (s.index > idx) s.index--
  }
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
  item.started = true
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
  if (s.index >= 0) stopTimer(s.items[s.index])
  const result = {
    id: s.id,
    mode: s.mode ?? 'route',
    routeId: s.routeId,
    title: s.title,
    startedAt: s.startedAt,
    finishedAt: Date.now(),
    items: s.items
      .filter((i) => i.answered || i.hint || i.timeMs > 0 || i.byColleague || i.notes?.trim())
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
  const answered = items.filter((i) => i.answered && !i.skipped && !i.byColleague)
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
    colleague: items.filter((i) => i.byColleague).length,
    byLevel,
  }
}

// Перед закрытием вкладки останавливаем таймер, чтобы не копить «мёртвое» время.
window.addEventListener('pagehide', () => {
  if (state.active && !state.active.paused && state.active.index >= 0) {
    setPaused(true)
    save(KEY_ACTIVE, state.active)
  }
})
