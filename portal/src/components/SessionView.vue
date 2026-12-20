<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import {
  state,
  itemElapsed,
  goTo,
  setPaused,
  showHint,
  showFollowups,
  finishAnswer,
  rate,
  skip,
  next,
  insertAfterCurrent,
  appendCodes,
  finishSession,
  goHome,
} from '../store.js'
import { formatDuration } from '../format.js'
import MarkdownBlock from './MarkdownBlock.vue'

// мягкие ориентиры: на вопрос закладывается 4–5 минут
const WARN_MS = 4 * 60 * 1000
const LIMIT_MS = 5 * 60 * 1000

const RATINGS = [
  { value: 0, label: 'Не знаю', hint: 'ответа нет или он неверный' },
  { value: 1, label: 'Определение', hint: 'дал верное определение' },
  { value: 2, label: 'Глубоко', hint: 'объяснил «почему», компромиссы, пример, справился с уточняющими' },
]

const now = ref(Date.now())
let timerId
onMounted(() => {
  window.scrollTo(0, 0)
  timerId = setInterval(() => (now.value = Date.now()), 250)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearInterval(timerId)
  window.removeEventListener('keydown', onKey)
})

const session = computed(() => state.active)
const item = computed(() => session.value.items[session.value.index])
const question = computed(() => data.byCode[item.value.code])
const isLast = computed(() => session.value.index === session.value.items.length - 1)
const route = computed(() => data.routes.find((r) => r.id === session.value.routeId))
const unusedReserve = computed(() =>
  (route.value?.reserve ?? []).filter((c) => !session.value.items.some((i) => i.code === c)),
)

const elapsed = computed(() => itemElapsed(item.value, now.value))
const totalElapsed = computed(() =>
  session.value.items.reduce((sum, i) => sum + itemElapsed(i, now.value), 0),
)
const timerClass = computed(() => {
  if (elapsed.value >= LIMIT_MS) return 'over'
  if (elapsed.value >= WARN_MS) return 'warn'
  return ''
})
const showAnswer = computed(() => item.value.hint || item.value.answered)
const answeredCount = computed(() => session.value.items.filter((i) => i.answered).length)

const nextLinks = computed(() =>
  (question.value.next?.links ?? []).map((l) => ({
    ...l,
    title: data.byCode[l.code]?.title ?? l.label,
    inSession: session.value.items.some((i) => i.code === l.code),
  })),
)

const flash = ref('')
function addBranch(code) {
  flash.value = insertAfterCurrent(code) ? `${code} добавлен следующим вопросом` : ''
}

watch(
  () => session.value.index,
  async () => {
    flash.value = ''
    await nextTick()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  },
)

function dotClass(i) {
  if (i.skipped) return 'skipped'
  if (i.rating != null) return `r${i.rating}`
  if (i.answered) return 'answered'
  return ''
}

function finish() {
  const left = session.value.items.length - answeredCount.value
  if (left > 0 && !confirm(`Осталось ${left} без ответа. Завершить и посмотреть итог?`)) return
  finishSession()
}

function onKey(e) {
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return
  if (session.value.paused) {
    if (e.key === 'p' || e.key === 'з' || e.code === 'Space') {
      e.preventDefault()
      setPaused(false)
    }
    return
  }
  const k = e.key.toLowerCase()
  if (k === 'h' || k === 'р') showHint()
  else if (k === 'p' || k === 'з') setPaused(true)
  else if (e.code === 'Space' && !item.value.answered) {
    e.preventDefault()
    finishAnswer()
  } else if (['0', '1', '2'].includes(k) && item.value.answered && !item.value.skipped) rate(Number(k))
  else if ((k === 'enter' || k === 'arrowright') && item.value.rating != null) {
    if (isLast.value) finish()
    else next()
  } else if (k === 'arrowleft') goTo(session.value.index - 1)
}
</script>

<template>
  <section class="session">
    <div class="session-bar">
      <div>
        <button class="link" @click="goHome">← Маршруты</button>
        <h1>{{ session.title }}</h1>
      </div>
      <div class="session-stats">
        <span>Вопрос <b>{{ session.index + 1 }}</b> из {{ session.items.length }}</span>
        <span>Всего на ответы: <b>{{ formatDuration(totalElapsed) }}</b></span>
        <button class="btn" @click="setPaused(!session.paused)">
          {{ session.paused ? 'Продолжить' : 'Пауза' }}
        </button>
        <button class="btn" @click="finish">Завершить</button>
      </div>
    </div>

    <ol class="dots" aria-label="Прогресс">
      <li v-for="(it, idx) in session.items" :key="it.code">
        <button
          class="dot"
          :class="[dotClass(it), { current: idx === session.index, added: it.added }]"
          :title="`${it.code}: ${data.byCode[it.code].title}`"
          @click="goTo(idx)"
        >
          {{ idx + 1 }}
        </button>
      </li>
    </ol>

    <article class="card question" :class="{ paused: session.paused }">
      <div class="question-meta">
        <span class="code">{{ question.code }}</span>
        <span class="tag">{{ LEVEL_NAMES[question.level] }}</span>
        <span class="muted">{{ question.topic }}</span>
        <span v-if="item.added" class="tag soft">добавлен по ветке</span>
      </div>

      <div class="question-main">
        <h2 class="question-title">{{ question.title }}</h2>
        <div class="timer" :class="timerClass" :title="'Ориентир: 4–5 минут на вопрос'">
          <span class="timer-value">{{ formatDuration(elapsed) }}</span>
          <span class="timer-label">
            {{ session.paused ? 'пауза' : item.answered ? 'время ответа' : 'идёт ответ' }}
          </span>
        </div>
      </div>

      <div v-if="session.paused" class="paused-note">
        Сессия на паузе. Нажмите «Продолжить» или пробел, чтобы запустить таймер.
      </div>

      <div v-else-if="!item.answered" class="actions">
        <button class="btn primary big" @click="finishAnswer">Я ответил <kbd>Пробел</kbd></button>
        <button class="btn big" :disabled="item.hint" @click="showHint">
          💡 Подсказка <kbd>H</kbd>
        </button>
        <button class="btn ghost" @click="skip">Пропустить</button>
      </div>

      <div v-if="showAnswer" class="answer">
        <div class="answer-head">
          <h3>Ответ</h3>
          <span v-if="item.hint" class="tag warn">подсказка использована</span>
        </div>
        <MarkdownBlock :source="question.answer" />

        <div v-if="question.followups" class="followups">
          <button v-if="!item.followups" class="btn ghost" @click="showFollowups">
            Уточняющие вопросы
          </button>
          <template v-else>
            <h3>Уточняющие</h3>
            <MarkdownBlock :source="question.followups" />
          </template>
        </div>
      </div>

      <div v-if="item.answered && !item.skipped" class="rating">
        <h3>Оцените ответ</h3>
        <div class="rating-buttons">
          <button
            v-for="r in RATINGS"
            :key="r.value"
            class="rating-btn"
            :class="[`r${r.value}`, { selected: item.rating === r.value }]"
            @click="rate(r.value)"
          >
            <span class="rating-value">{{ r.value }}</span>
            <span class="rating-label">{{ r.label }}</span>
            <span class="rating-hint">{{ r.hint }}</span>
          </button>
        </div>
      </div>

      <div v-if="item.skipped" class="muted">Вопрос пропущен.</div>

      <div v-if="item.answered" class="after">
        <div v-if="nextLinks.length" class="branches">
          <span class="muted">➜ Далее:</span>
          <button
            v-for="l in nextLinks"
            :key="l.code"
            class="chip"
            :class="l.kind === 'плавает' ? 'weak' : l.kind === 'уверенно' ? 'strong' : ''"
            :disabled="l.inSession"
            :title="l.inSession ? 'Уже есть в сессии' : 'Добавить следующим вопросом'"
            @click="addBranch(l.code)"
          >
            <template v-if="l.kind">{{ l.kind }} → </template>{{ l.code }} {{ l.title }}
          </button>
        </div>
        <p v-else-if="question.next" class="muted">➜ Далее: {{ question.next.text }}</p>
        <p v-if="flash" class="flash">{{ flash }}</p>

        <div class="nav">
          <button class="btn" :disabled="session.index === 0" @click="goTo(session.index - 1)">← Назад</button>
          <button v-if="!isLast" class="btn primary" :disabled="item.rating == null && !item.skipped" @click="next">
            Следующий вопрос <kbd>Enter</kbd>
          </button>
          <template v-else>
            <button v-if="unusedReserve.length" class="btn" @click="appendCodes(unusedReserve)">
              + Резерв ({{ unusedReserve.length }})
            </button>
            <button class="btn primary" :disabled="item.rating == null && !item.skipped" @click="finish">
              Завершить и посмотреть итог
            </button>
          </template>
        </div>
      </div>
    </article>

    <p class="shortcuts muted">
      Клавиши: <kbd>Пробел</kbd> ответил · <kbd>H</kbd> подсказка · <kbd>0</kbd><kbd>1</kbd><kbd>2</kbd> оценка ·
      <kbd>Enter</kbd> дальше · <kbd>←</kbd> назад · <kbd>P</kbd> пауза
    </p>
  </section>
</template>
