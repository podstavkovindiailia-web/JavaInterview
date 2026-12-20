<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import { recommendNext } from '../recommend.js'
import {
  state,
  itemElapsed,
  goTo,
  setPaused,
  showHint,
  showFollowups,
  finishAnswer,
  startAsking,
  selectQuestion,
  toggleColleague,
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
import QuestionPicker from './QuestionPicker.vue'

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
const free = computed(() => session.value.mode === 'free')
const item = computed(() => session.value.items[session.value.index] ?? null)
const question = computed(() => (item.value ? data.byCode[item.value.code] : null))
const isLast = computed(() => session.value.index === session.value.items.length - 1)
const route = computed(() => data.routes.find((r) => r.id === session.value.routeId))
const unusedReserve = computed(() =>
  (route.value?.reserve ?? []).filter((c) => !session.value.items.some((i) => i.code === c)),
)

const elapsed = computed(() => (item.value ? itemElapsed(item.value, now.value) : 0))
const totalElapsed = computed(() =>
  session.value.items.reduce((sum, i) => sum + itemElapsed(i, now.value), 0),
)
const timerClass = computed(() => {
  if (elapsed.value >= LIMIT_MS) return 'over'
  if (elapsed.value >= WARN_MS) return 'warn'
  return ''
})
const timerLabel = computed(() => {
  const i = item.value
  if (session.value.paused) return 'пауза'
  if (i.answered) return 'время ответа'
  if (i.started === false) return 'таймер не запущен'
  return 'идёт ответ'
})
const notStarted = computed(
  () => item.value && item.value.started === false && !item.value.byColleague && !item.value.answered,
)
const showAnswer = computed(() => item.value && (item.value.hint || item.value.reveal || item.value.answered))
const showRating = computed(
  () => item.value && ((item.value.answered && !item.value.skipped) || item.value.byColleague),
)

// ---- рекомендации следующего вопроса ----
const excluded = computed(() => new Set(session.value.items.map((i) => i.code)))
const recommendations = computed(() =>
  item.value ? recommendNext(data, item.value.code, item.value.rating, excluded.value).slice(0, 4) : [],
)
const preferredKind = computed(() => {
  const r = item.value?.rating
  return r == null ? null : r >= 2 ? 'уверенно' : 'плавает'
})
const nextLinks = computed(() =>
  (question.value?.next?.links ?? []).map((l) => ({
    ...l,
    title: data.byCode[l.code]?.title ?? l.label,
    inSession: excluded.value.has(l.code),
    recommended: !!preferredKind.value && l.kind === preferredKind.value,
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
  const left = session.value.items.filter((i) => !i.answered && !i.byColleague).length
  if (left > 0 && !confirm(`Без ответа: ${left}. Завершить и посмотреть итог?`)) return
  finishSession()
}

function onKey(e) {
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key.toLowerCase()
  if (session.value.paused) {
    if (k === 'p' || k === 'з' || e.code === 'Space') {
      e.preventDefault()
      setPaused(false)
    }
    return
  }
  if (!item.value) return
  if (k === 'h' || k === 'р') showHint()
  else if (k === 'p' || k === 'з') setPaused(true)
  else if (e.code === 'Space') {
    e.preventDefault()
    if (notStarted.value) startAsking()
    else if (!item.value.answered && !item.value.byColleague) finishAnswer()
  } else if (['0', '1', '2'].includes(k) && showRating.value) rate(Number(k))
  else if ((k === 'enter' || k === 'arrowright') && !free.value && item.value.rating != null) {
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
        <span v-if="free">Вопросов: <b>{{ session.items.length }}</b></span>
        <span v-else>Вопрос <b>{{ session.index + 1 }}</b> из {{ session.items.length }}</span>
        <span>Всего на ответы: <b>{{ formatDuration(totalElapsed) }}</b></span>
        <button class="btn" :disabled="!item" @click="setPaused(!session.paused)">
          {{ session.paused ? 'Продолжить' : 'Пауза' }}
        </button>
        <button class="btn" @click="finish">Завершить</button>
      </div>
    </div>

    <ol v-if="session.items.length" class="dots" aria-label="Прогресс">
      <li v-for="(it, idx) in session.items" :key="it.code">
        <button
          class="dot"
          :class="[dotClass(it), { current: idx === session.index, added: it.added, colleague: it.byColleague, wide: free }]"
          :title="`${it.code}: ${data.byCode[it.code].title}${it.byColleague ? ' (задал коллега)' : ''}`"
          @click="goTo(idx)"
        >
          {{ free ? it.code : idx + 1 }}
        </button>
      </li>
    </ol>

    <div :class="{ 'free-layout': free }">
      <QuestionPicker v-if="free" />

      <div class="session-main">
        <article v-if="!item" class="card question empty">
          <h2>Выберите вопрос в списке</h2>
          <p class="muted">
            Таймер не запустится сам: сначала озвучьте вопрос и нажмите «Озвучил вопрос». Если вопрос уже задал
            коллега, отметьте его кнопкой 👥: он не будет рекомендоваться, а карточку ответа можно заполнить.
          </p>
        </article>

        <article v-else class="card question" :class="{ paused: session.paused && !item.byColleague }">
          <div class="question-meta">
            <span class="code">{{ question.code }}</span>
            <span class="tag">{{ LEVEL_NAMES[question.level] }}</span>
            <span class="muted">{{ question.topic }}</span>
            <span v-if="item.added" class="tag soft">добавлен по ветке</span>
            <span v-if="item.byColleague" class="tag colleague">👥 задал коллега</span>
          </div>

          <div class="question-main">
            <h2 class="question-title">{{ question.title }}</h2>
            <div v-if="!item.byColleague" class="timer" :class="timerClass" title="Ориентир: 4–5 минут на вопрос">
              <span class="timer-value">{{ formatDuration(elapsed) }}</span>
              <span class="timer-label">{{ timerLabel }}</span>
            </div>
          </div>

          <div v-if="item.byColleague" class="actions">
            <span class="muted">Вопрос задал коллега, таймер не нужен. Заполните карточку ответа ниже.</span>
            <button v-if="!item.reveal" class="btn" @click="item.reveal = true">Показать ответ</button>
            <button class="btn ghost" @click="toggleColleague(item.code)">Снять отметку</button>
          </div>

          <div v-else-if="session.paused" class="paused-note">
            Сессия на паузе. Нажмите «Продолжить» или пробел, чтобы запустить таймер.
          </div>

          <div v-else-if="notStarted" class="actions">
            <button class="btn primary big" @click="startAsking">▶ Озвучил вопрос <kbd>Пробел</kbd></button>
            <button class="btn big" :disabled="item.reveal" @click="showHint">Ответ <kbd>H</kbd></button>
            <button class="btn ghost" @click="toggleColleague(item.code)">👥 Уже задал коллега</button>
          </div>

          <div v-else-if="!item.answered" class="actions">
            <button class="btn primary big" @click="finishAnswer">
              {{ free ? 'Кандидат ответил' : 'Я ответил' }} <kbd>Пробел</kbd>
            </button>
            <button class="btn big" :disabled="item.hint || item.reveal" @click="showHint">
              {{ free ? 'Ответ' : '💡 Подсказка' }} <kbd>H</kbd>
            </button>
            <button v-if="!free" class="btn ghost" @click="skip">Пропустить</button>
          </div>

          <div v-if="showAnswer" class="answer">
            <div class="answer-head">
              <h3>Ответ</h3>
              <span v-if="item.hint" class="tag warn">подсказка использована</span>
            </div>
            <MarkdownBlock :source="question.answer" />

            <div v-if="question.followups" class="followups">
              <button v-if="!item.followups" class="btn ghost" @click="showFollowups">Уточняющие вопросы</button>
              <template v-else>
                <h3>Уточняющие</h3>
                <MarkdownBlock :source="question.followups" />
              </template>
            </div>
          </div>

          <div v-if="showRating" class="rating">
            <h3>Карточка ответа</h3>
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
            <textarea
              v-model="item.notes"
              class="notes"
              rows="2"
              placeholder="Заметки: что сказал кандидат, где поплыл, что спросить ещё…"
            />
          </div>

          <div v-if="item.skipped" class="muted">Вопрос пропущен.</div>

          <!-- режим интервьюера: рекомендация следующего вопроса -->
          <div v-if="free && (item.answered || item.byColleague) && recommendations.length" class="recommend">
            <h3>Рекомендуем дальше</h3>
            <button class="btn primary recommend-main" @click="selectQuestion(recommendations[0].code)">
              <span class="code light">{{ recommendations[0].code }}</span>
              {{ data.byCode[recommendations[0].code].title }}
            </button>
            <p class="muted small">
              {{ recommendations[0].reason }}<template v-if="item.rating == null">
                · поставьте оценку, чтобы выбрать ветку «уверенно» или «плавает»</template>
            </p>
            <div v-if="recommendations.length > 1" class="branches">
              <span class="muted small">Или:</span>
              <button
                v-for="r in recommendations.slice(1)"
                :key="r.code"
                class="chip"
                :title="r.reason"
                @click="selectQuestion(r.code)"
              >
                {{ r.code }} {{ data.byCode[r.code].title }}
              </button>
            </div>
          </div>

          <!-- маршрут: ветки «Далее» и навигация -->
          <div v-if="!free && item.answered" class="after">
            <div v-if="nextLinks.length" class="branches">
              <span class="muted">➜ Далее:</span>
              <button
                v-for="l in nextLinks"
                :key="l.code"
                class="chip"
                :class="[
                  l.kind === 'плавает' ? 'weak' : l.kind === 'уверенно' ? 'strong' : '',
                  { recommended: l.recommended && !l.inSession },
                ]"
                :disabled="l.inSession"
                :title="l.inSession ? 'Уже есть в сессии' : 'Добавить следующим вопросом'"
                @click="addBranch(l.code)"
              >
                <template v-if="l.recommended && !l.inSession">★ </template>
                <template v-if="l.kind">{{ l.kind }} → </template>{{ l.code }} {{ l.title }}
              </button>
            </div>
            <p v-else-if="question.next" class="muted">➜ Далее: {{ question.next.text }}</p>
            <p v-if="flash" class="flash">{{ flash }}</p>

            <div class="nav">
              <button class="btn" :disabled="session.index === 0" @click="goTo(session.index - 1)">← Назад</button>
              <button
                v-if="!isLast"
                class="btn primary"
                :disabled="item.rating == null && !item.skipped"
                @click="next"
              >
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
          Клавиши:
          <template v-if="free"><kbd>Пробел</kbd> озвучил / ответил · <kbd>H</kbd> ответ ·</template>
          <template v-else><kbd>Пробел</kbd> ответил · <kbd>H</kbd> подсказка ·</template>
          <kbd>0</kbd><kbd>1</kbd><kbd>2</kbd> оценка ·
          <template v-if="!free"><kbd>Enter</kbd> дальше ·</template>
          <kbd>←</kbd> назад · <kbd>P</kbd> пауза
        </p>
      </div>
    </div>
  </section>
</template>
