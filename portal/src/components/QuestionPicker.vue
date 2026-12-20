<script setup>
import { computed, ref } from 'vue'
import { data } from '../data.js'
import { LEVEL_NAMES } from '../parser.js'
import { state, selectQuestion, toggleColleague } from '../store.js'

const search = ref('')
const level = ref('')
const hideAsked = ref(false)

const itemsByCode = computed(() => Object.fromEntries(state.active.items.map((i) => [i.code, i])))
const currentCode = computed(() => state.active.items[state.active.index]?.code)

function status(code) {
  const item = itemsByCode.value[code]
  if (!item) return null
  if (item.byColleague) return { cls: 'colleague', text: item.rating != null ? `коллега · ${item.rating}` : 'коллега' }
  if (item.rating != null) return { cls: `r${item.rating}`, text: String(item.rating) }
  if (item.answered) return { cls: 'answered', text: 'отвечен' }
  if (item.started) return { cls: 'asked', text: 'задан' }
  return null
}

const groups = computed(() => {
  const q = search.value.trim().toLowerCase()
  const result = []
  for (const question of data.questions) {
    if (level.value && question.level !== level.value) continue
    if (hideAsked.value && itemsByCode.value[question.code] && question.code !== currentCode.value) continue
    if (q && !`${question.code} ${question.title} ${question.topic}`.toLowerCase().includes(q)) continue
    const key = `${question.level}|${question.topic}`
    let group = result.find((g) => g.key === key)
    if (!group) {
      group = { key, title: `${LEVEL_NAMES[question.level]} · ${question.topic}`, questions: [] }
      result.push(group)
    }
    group.questions.push(question)
  }
  return result
})

const askedCount = computed(() => state.active.items.length)
</script>

<template>
  <aside class="picker card">
    <div class="picker-filters">
      <input v-model="search" class="search" type="search" placeholder="Поиск: HashMap, M-21, транзакции…" />
      <div class="row">
        <button class="chip" :class="{ active: !level }" @click="level = ''">Все</button>
        <button
          v-for="(name, l) in LEVEL_NAMES"
          :key="l"
          class="chip"
          :class="{ active: level === l }"
          @click="level = l"
        >
          {{ name }}
        </button>
      </div>
      <label class="check small">
        <input v-model="hideAsked" type="checkbox" /> скрыть заданные ({{ askedCount }})
      </label>
    </div>

    <div class="picker-list">
      <section v-for="g in groups" :key="g.key">
        <h4 class="picker-group">{{ g.title }}</h4>
        <div
          v-for="q in g.questions"
          :key="q.code"
          class="picker-row"
          :class="{ current: q.code === currentCode, done: status(q.code) }"
        >
          <button class="picker-q" @click="selectQuestion(q.code)">
            <span class="code">{{ q.code }}</span>
            <span class="picker-title">{{ q.title }}</span>
          </button>
          <span v-if="status(q.code)" class="badge" :class="status(q.code).cls">{{ status(q.code).text }}</span>
          <button
            class="colleague-btn"
            :class="{ on: itemsByCode[q.code]?.byColleague }"
            :title="itemsByCode[q.code]?.byColleague ? 'Снять отметку «задал коллега»' : 'Отметить: этот вопрос задал коллега'"
            :aria-label="`Задал коллега: ${q.code}`"
            @click="toggleColleague(q.code)"
          >
            👥
          </button>
        </div>
      </section>
      <p v-if="!groups.length" class="muted small">Ничего не найдено.</p>
    </div>
  </aside>
</template>
