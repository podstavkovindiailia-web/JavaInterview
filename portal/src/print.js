// Экспорт в PDF через печать браузера: текст остаётся текстом, кириллица и подсветка кода сохраняются.
import { reactive, nextTick } from 'vue'

export const printState = reactive({ job: null })

/**
 * @param {object} job
 * @param {string} job.title       заголовок документа (он же имя PDF-файла по умолчанию)
 * @param {string} [job.subtitle]
 * @param {object[]} [job.summary] плитки итога: { value, label }
 * @param {object[]} job.entries   { code, rating?, timeMs?, notes?, byColleague?, hint?, skipped? }
 * @param {boolean} [job.grouped]  группировать по уровню и теме
 */
export async function exportPdf(job) {
  printState.job = job
  await nextTick()
  const previousTitle = document.title
  document.title = job.title
  const cleanup = () => {
    document.title = previousTitle
    printState.job = null
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
}
