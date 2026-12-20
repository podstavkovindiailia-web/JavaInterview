<script setup>
import { computed, reactive, ref } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import {
  state,
  startSession,
  startFreeSession,
  resumeActive,
  discardActive,
  openResult,
  deleteResult,
  summarize,
} from '../store.js'
import { formatDate, formatDuration, plural } from '../format.js'
import MarkdownBlock from './MarkdownBlock.vue'
import { exportPdf } from '../print.js'

const withReserve = reactive({})
const expanded = reactive({})
const showTips = ref(false)

const activeInfo = computed(() => {
  const s = state.active
  if (!s) return null
  const done = s.items.filter((i) => i.answered).length
  return { title: s.title, done, total: s.items.length }
})

function startFree() {
  if (state.active && !confirm('Незавершённая сессия будет сброшена. Начать новую?')) return
  startFreeSession()
}

function exportRoute(route) {
  exportPdf({
    title: `Маршрут ${route.num}. ${route.title}`,
    subtitle: [route.goal, `${route.codes.length} вопросов, ~${route.minutes} мин`].filter(Boolean).join(' · '),
    entries: [...route.codes, ...route.reserve].map((code) => ({ code })),
  })
}

function exportAll() {
  exportPdf({
    title: 'Вопросы к собеседованию Java-разработчика',
    subtitle: `Junior, Middle, Senior · ${data.questions.length} вопросов с ответами`,
    entries: data.questions.map((q) => ({ code: q.code })),
    grouped: true,
  })
}

function startRoute(route) {
  if (state.active && !confirm('Незавершённая сессия будет сброшена. Начать новую?')) return
  const codes = withReserve[route.id] ? [...route.codes, ...route.reserve] : route.codes
  startSession({ routeId: route.id, title: route.title, codes })
}

// ---- свой маршрут ----
const custom = reactive({
  levels: { J: true, M: false, S: false },
  topics: {}, // "J|Тема": false — выключенные темы
  count: 12,
  shuffle: true,
})

const topicKey = (level, topic) => `${level}|${topic}`

const pool = computed(() =>
  data.questions.filter(
    (q) => custom.levels[q.level] && custom.topics[topicKey(q.level, q.topic)] !== false,
  ),
)

function toggleTopic(level, topic) {
  const key = topicKey(level, topic)
  custom.topics[key] = custom.topics[key] === false
}

function startCustom() {
  if (state.active && !confirm('Незавершённая сессия будет сброшена. Начать новую?')) return
  let list = [...pool.value]
  if (custom.shuffle) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }
  list = list.slice(0, Math.max(1, custom.count))
  const levels = Object.keys(custom.levels)
    .filter((l) => custom.levels[l])
    .map((l) => LEVEL_NAMES[l])
  startSession({
    routeId: 'custom',
    title: `Свой маршрут: ${levels.join(' + ')}`,
    codes: list.map((q) => q.code),
  })
}

const history = computed(() =>
  state.history.map((h) => ({ ...h, summary: summarize(h.items) })),
)

function removeResult(id) {
  if (confirm('Удалить результат из истории?')) deleteResult(id)
}
</script>

<template>
  <section v-if="activeInfo" class="resume card">
    <div>
      <strong>Есть незавершённая сессия:</strong> {{ activeInfo.title }} ·
      {{ activeInfo.done }} из {{ activeInfo.total }}
    </div>
    <div class="row">
      <button class="btn primary" @click="resumeActive">Продолжить</button>
      <button class="btn ghost" @click="discardActive">Сбросить</button>
    </div>
  </section>

  <section class="intro">
    <h1>Выберите маршрут собеседования</h1>
    <p class="muted">
      Вопросы идут по одному. Таймер считает, сколько длится ответ. «Подсказка» открывает эталонный
      ответ, после ответа оцените себя по шкале 0–2. Всего в базе {{ data.questions.length }}
      {{ plural(data.questions.length, 'вопрос', 'вопроса', 'вопросов') }}.
    </p>
    <div class="row">
      <button class="link" @click="showTips = !showTips">
        {{ showTips ? 'Скрыть' : 'Как идти по маршруту' }}
      </button>
      <span class="muted">·</span>
      <button class="link" @click="exportAll">Все вопросы с ответами в PDF</button>
    </div>
    <MarkdownBlock v-if="showTips" class="tips" :source="data.tips" />
  </section>

  <section class="card interviewer">
    <div>
      <h2>🎙 Режим интервьюера</h2>
      <p class="muted">
        Свободный выбор вопросов из всей базы. Таймер запускается, когда вы озвучили вопрос. Ответ открывается по
        кнопке. После ответа кандидата портал рекомендует следующий вопрос. Вопросы коллег отмечаются 👥, чтобы не
        повторяться, и их карточку тоже можно заполнить.
      </p>
    </div>
    <button class="btn primary big" @click="startFree">Начать собеседование</button>
  </section>

  <section class="routes">
    <article v-for="route in data.routes" :key="route.id" class="card route">
      <div class="route-head">
        <span class="route-num">{{ route.num }}</span>
        <h2>{{ route.title }}</h2>
      </div>
      <p class="muted">{{ route.goal }}</p>
      <p class="meta">
        {{ route.codes.length }} {{ plural(route.codes.length, 'вопрос', 'вопроса', 'вопросов') }} ·
        ~{{ route.minutes }} мин
      </p>
      <button class="link" @click="expanded[route.id] = !expanded[route.id]">
        {{ expanded[route.id] ? 'Скрыть вопросы' : 'Показать вопросы' }}
      </button>
      <ol v-if="expanded[route.id]" class="route-list">
        <li v-for="code in route.codes" :key="code">
          <span class="code">{{ code }}</span> {{ data.byCode[code].title }}
        </li>
      </ol>
      <p v-for="note in route.notes" :key="note" class="note">{{ note }}</p>
      <div class="route-actions">
        <label v-if="route.reserve.length" class="check">
          <input v-model="withReserve[route.id]" type="checkbox" />
          + резерв ({{ route.reserve.join(', ') }})
        </label>
        <div class="row">
          <button class="btn ghost" title="Вопросы маршрута и резерва с ответами" @click="exportRoute(route)">PDF</button>
          <button class="btn primary" @click="startRoute(route)">Начать</button>
        </div>
      </div>
    </article>

    <article class="card route custom">
      <div class="route-head">
        <span class="route-num">+</span>
        <h2>Свой маршрут</h2>
      </div>
      <p class="muted">Выберите уровни и темы, вопросы подберутся случайно.</p>
      <div class="levels">
        <label v-for="(name, level) in LEVEL_NAMES" :key="level" class="check">
          <input v-model="custom.levels[level]" type="checkbox" /> {{ name }}
        </label>
      </div>
      <template v-for="(name, level) in LEVEL_NAMES" :key="level">
        <div v-if="custom.levels[level]" class="topics">
          <span class="topics-level">{{ name }}:</span>
          <button
            v-for="topic in data.topics[level]"
            :key="topic"
            class="chip"
            :class="{ off: custom.topics[topicKey(level, topic)] === false }"
            @click="toggleTopic(level, topic)"
          >
            {{ topic }}
          </button>
        </div>
      </template>
      <div class="route-actions">
        <label class="check">
          Вопросов:
          <input v-model.number="custom.count" class="num" type="number" min="1" :max="pool.length" />
          из {{ pool.length }}
        </label>
        <label class="check"><input v-model="custom.shuffle" type="checkbox" /> вперемешку</label>
        <button class="btn primary" :disabled="!pool.length" @click="startCustom">Начать</button>
      </div>
    </article>
  </section>

  <section v-if="history.length" class="history">
    <h2>История</h2>
    <table class="table">
      <thead>
        <tr>
          <th>Дата</th>
          <th>Маршрут</th>
          <th>Вопросов</th>
          <th>Баллы</th>
          <th>Время ответов</th>
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="h in history" :key="h.id" class="clickable" @click="openResult(h.id)">
          <td>{{ formatDate(h.finishedAt) }}</td>
          <td>{{ h.title }}</td>
          <td>{{ h.summary.count }}</td>
          <td>{{ h.summary.score }} / {{ h.summary.max }} ({{ h.summary.percent }}%)</td>
          <td>{{ formatDuration(h.summary.totalMs) }}</td>
          <td class="right">
            <button class="btn ghost icon" aria-label="Удалить" @click.stop="removeResult(h.id)">✕</button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
