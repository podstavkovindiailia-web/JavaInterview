<script setup>
import { computed, ref } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import { state, summarize, startSession, goHome } from '../store.js'
import { formatDate, formatDuration } from '../format.js'
import ModalDialog from './ModalDialog.vue'
import MarkdownBlock from './MarkdownBlock.vue'
import { exportPdf } from '../print.js'

const result = computed(() => state.history.find((h) => h.id === state.resultId))
const summary = computed(() => summarize(result.value.items))
const weak = computed(() =>
  result.value.items.filter((i) => i.skipped || i.rating == null || i.rating < 2).map((i) => i.code),
)
const opened = ref(null)
const free = computed(() => result.value?.mode === 'free')

const openedItem = computed(() => result.value?.items.find((i) => i.code === opened.value))

function ratingText(i) {
  if (i.skipped) return 'пропущен'
  return i.rating == null ? '—' : String(i.rating)
}

function exportResult() {
  const s = summary.value
  const tiles = [
    { value: `${s.score} / ${s.max} (${s.percent}%)`, label: 'баллов' },
    { value: formatDuration(s.totalMs), label: 'чистое время ответов' },
    { value: formatDuration(s.avgMs), label: 'в среднем на вопрос' },
  ]
  if (!free.value) tiles.push({ value: s.hints, label: 'подсказок' })
  if (s.colleague) tiles.push({ value: s.colleague, label: 'задали коллеги' })
  if (s.skipped) tiles.push({ value: s.skipped, label: 'пропущено' })
  exportPdf({
    title: `Итог собеседования: ${result.value.title}`,
    subtitle: `${formatDate(result.value.startedAt)} – ${formatDate(result.value.finishedAt)}`,
    summary: tiles,
    entries: result.value.items,
  })
}

function confirmReplace() {
  return !state.active || confirm('Незавершённая сессия будет сброшена. Начать новую?')
}

function repeatWeak() {
  if (!confirmReplace()) return
  startSession({ routeId: 'weak', title: `Работа над ошибками: ${result.value.title}`, codes: weak.value })
}

function repeatAll() {
  if (!confirmReplace()) return
  startSession({
    routeId: result.value.routeId,
    title: result.value.title,
    codes: result.value.items.map((i) => i.code),
  })
}
</script>

<template>
  <section v-if="result" class="results">
    <button class="link" @click="goHome">← Маршруты</button>
    <h1>Итог: {{ result.title }}</h1>
    <p class="muted">{{ formatDate(result.startedAt) }} – {{ formatDate(result.finishedAt) }}</p>

    <div class="tiles">
      <div class="tile">
        <span class="tile-value">{{ summary.score }} / {{ summary.max }}</span>
        <span class="tile-label">баллов ({{ summary.percent }}%)</span>
      </div>
      <div class="tile">
        <span class="tile-value">{{ formatDuration(summary.totalMs) }}</span>
        <span class="tile-label">чистое время ответов</span>
      </div>
      <div class="tile">
        <span class="tile-value">{{ formatDuration(summary.avgMs) }}</span>
        <span class="tile-label">в среднем на вопрос</span>
      </div>
      <div v-if="!free" class="tile">
        <span class="tile-value">{{ summary.hints }}</span>
        <span class="tile-label">подсказок</span>
      </div>
      <div v-if="summary.colleague" class="tile">
        <span class="tile-value">{{ summary.colleague }}</span>
        <span class="tile-label">задали коллеги</span>
      </div>
      <div v-if="summary.skipped" class="tile">
        <span class="tile-value">{{ summary.skipped }}</span>
        <span class="tile-label">пропущено</span>
      </div>
    </div>

    <div v-if="Object.keys(summary.byLevel).length > 1" class="levels-summary">
      <div v-for="(v, level) in summary.byLevel" :key="level" class="level-bar">
        <span class="level-name">{{ LEVEL_NAMES[level] }}</span>
        <div class="bar"><div class="bar-fill" :style="{ width: `${(v.score / v.max) * 100}%` }" /></div>
        <span>{{ v.score }} / {{ v.max }}</span>
      </div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>#</th>
          <th>Вопрос</th>
          <th>Время</th>
          <th v-if="!free">Подсказка</th>
          <th>Оценка</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(i, idx) in result.items" :key="i.code" class="clickable" @click="opened = i.code">
          <td>{{ idx + 1 }}</td>
          <td>
            <span class="code">{{ i.code }}</span> {{ data.byCode[i.code]?.title ?? 'вопрос удалён из базы' }}
            <span v-if="i.byColleague" class="tag colleague">👥 коллега</span>
            <div v-if="i.notes?.trim()" class="result-notes">{{ i.notes }}</div>
          </td>
          <td>{{ i.byColleague ? '—' : formatDuration(i.timeMs) }}</td>
          <td v-if="!free">{{ i.hint ? '💡 да' : '' }}</td>
          <td><span class="score" :class="i.skipped ? 'skipped' : `r${i.rating}`">{{ ratingText(i) }}</span></td>
        </tr>
      </tbody>
    </table>

    <p class="muted small">
      Уровень определяется не суммой баллов, а тем, на какие вопросы ответ уверенно на 2. Подробнее в «Шкале оценки».
    </p>

    <div class="row">
      <button v-if="weak.length" class="btn primary" @click="repeatWeak">
        Повторить слабые ({{ weak.length }})
      </button>
      <button class="btn" @click="exportResult">Экспорт в PDF</button>
      <button class="btn" @click="repeatAll">Пройти заново</button>
      <button class="btn ghost" @click="goHome">К маршрутам</button>
    </div>

    <ModalDialog
      v-if="opened && data.byCode[opened]"
      :title="`${opened}. ${data.byCode[opened].title}`"
      @close="opened = null"
    >
      <p v-if="openedItem?.notes?.trim()" class="result-notes"><b>Заметки:</b> {{ openedItem.notes }}</p>
      <MarkdownBlock :source="data.byCode[opened].answer" />
      <template v-if="data.byCode[opened].followups">
        <h3>Уточняющие</h3>
        <MarkdownBlock :source="data.byCode[opened].followups" />
      </template>
    </ModalDialog>
  </section>
  <section v-else>
    <p>Результат не найден.</p>
    <button class="btn" @click="goHome">К маршрутам</button>
  </section>
</template>
