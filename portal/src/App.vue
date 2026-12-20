<script setup>
import { ref } from 'vue'
import { state, goHome } from './store.js'
import { data } from './data.js'
import HomeView from './components/HomeView.vue'
import SessionView from './components/SessionView.vue'
import ResultsView from './components/ResultsView.vue'
import ModalDialog from './components/ModalDialog.vue'
import MarkdownBlock from './components/MarkdownBlock.vue'
import PrintView from './components/PrintView.vue'

const modal = ref(null) // 'cheatsheet' | 'scale'
</script>

<template>
  <header class="topbar">
    <button class="brand" @click="goHome">☕ Java Interview <span>тренажёр собеседований</span></button>
    <nav>
      <button class="btn ghost" @click="modal = 'scale'">Шкала оценки</button>
      <button class="btn ghost" @click="modal = 'cheatsheet'">Шпаргалка</button>
    </nav>
  </header>

  <main class="container">
    <HomeView v-if="state.view === 'home'" />
    <SessionView v-else-if="state.view === 'session' && state.active" />
    <ResultsView v-else-if="state.view === 'results'" />
    <HomeView v-else />
  </main>

  <PrintView />

  <ModalDialog v-if="modal === 'cheatsheet'" title="Шпаргалка" @close="modal = null">
    <MarkdownBlock :source="data.cheatsheet" />
  </ModalDialog>
  <ModalDialog v-if="modal === 'scale'" title="Шкала оценки" @close="modal = null">
    <MarkdownBlock :source="data.scale" />
  </ModalDialog>
</template>
