<script setup>
import { computed } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import { printState } from '../print.js'
import { formatDuration } from '../format.js'
import MarkdownBlock from './MarkdownBlock.vue'

const job = computed(() => printState.job)

const sections = computed(() => {
  const entries = job.value.entries.filter((e) => data.byCode[e.code])
  if (!job.value.grouped) return [{ key: 'all', title: null, entries }]
  const result = []
  for (const e of entries) {
    const q = data.byCode[e.code]
    const key = `${q.level}|${q.topic}`
    let s = result.find((x) => x.key === key)
    if (!s) result.push((s = { key, title: `${LEVEL_NAMES[q.level]} · ${q.topic}`, entries: [] }))
    s.entries.push(e)
  }
  return result
})

const hasResults = computed(() => job.value.entries.some((e) => 'rating' in e))

function ratingText(e) {
  if (e.skipped) return 'пропущен'
  return e.rating == null ? '—' : `${e.rating} из 2`
}
</script>

<template>
  <div v-if="job" class="print-doc">
    <header class="print-head">
      <h1>{{ job.title }}</h1>
      <p v-if="job.subtitle" class="muted">{{ job.subtitle }}</p>
      <div v-if="job.summary?.length" class="print-summary">
        <div v-for="s in job.summary" :key="s.label">
          <b>{{ s.value }}</b> <span>{{ s.label }}</span>
        </div>
      </div>
    </header>

    <table v-if="hasResults" class="print-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Вопрос</th>
          <th>Время</th>
          <th>Оценка</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(e, idx) in job.entries" :key="e.code">
          <td>{{ idx + 1 }}</td>
          <td>
            {{ e.code }}. {{ data.byCode[e.code]?.title }}
            <template v-if="e.byColleague"> (задал коллега)</template>
            <template v-if="e.hint"> (с подсказкой)</template>
          </td>
          <td>{{ e.byColleague ? '—' : formatDuration(e.timeMs ?? 0) }}</td>
          <td>{{ ratingText(e) }}</td>
        </tr>
      </tbody>
    </table>

    <section v-for="s in sections" :key="s.key">
      <h2 v-if="s.title" class="print-section">{{ s.title }}</h2>
      <article v-for="(e, idx) in s.entries" :key="e.code" class="print-q">
        <h3>
          <span class="code">{{ e.code }}</span>
          <template v-if="!job.grouped">{{ idx + 1 }}. </template>{{ data.byCode[e.code].title }}
        </h3>
        <p v-if="hasResults" class="print-meta">
          Оценка: <b>{{ ratingText(e) }}</b>
          <template v-if="!e.byColleague"> · время: {{ formatDuration(e.timeMs ?? 0) }}</template>
          <template v-if="e.byColleague"> · 👥 задал коллега</template>
          <template v-if="e.hint"> · 💡 подсказка использована</template>
        </p>
        <p v-if="e.notes?.trim()" class="print-notes"><b>Заметки:</b> {{ e.notes }}</p>
        <template v-if="job.withAnswers !== false">
          <MarkdownBlock :source="data.byCode[e.code].answer" />
          <div v-if="data.byCode[e.code].followups" class="print-followups">
            <b>Уточняющие:</b>
            <MarkdownBlock :source="data.byCode[e.code].followups" />
          </div>
        </template>
      </article>
    </section>
  </div>
</template>
