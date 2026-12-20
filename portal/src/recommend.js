// Рекомендация следующего вопроса по веткам «➜ Далее» и оценке ответа.

const LEVEL_ORDER = ['J', 'M', 'S']

/**
 * @param {object} data      разобранный markdown (questions, byCode)
 * @param {string} code      текущий вопрос
 * @param {number|null} rating оценка 0–2 (null, если ещё не оценён)
 * @param {Set<string>} excluded вопросы, которые уже заданы (нами или коллегами)
 * @returns {{ code: string, reason: string }[]} первый элемент — основная рекомендация
 */
export function recommendNext(data, code, rating, excluded) {
  const question = data.byCode[code]
  if (!question) return []
  const result = []
  const add = (c, reason) => {
    if (data.byCode[c] && !excluded.has(c) && c !== code && !result.some((r) => r.code === c)) {
      result.push({ code: c, reason })
    }
  }

  const links = question.next?.links ?? []
  const preferred = rating == null ? null : rating >= 2 ? 'уверенно' : 'плавает'
  const other = preferred === 'уверенно' ? 'плавает' : 'уверенно'
  const reasonFor = (kind) =>
    !preferred && kind
      ? `ветка «${kind}»`
      : kind === 'уверенно' ? 'ответ уверенный: идём глубже' : kind === 'плавает' ? 'ответ плавает: проверяем базу рядом' : 'следующий по ветке'

  if (preferred) links.filter((l) => l.kind === preferred).forEach((l) => add(l.code, reasonFor(l.kind)))
  links.filter((l) => !l.kind).forEach((l) => add(l.code, reasonFor(null)))
  if (!preferred) links.filter((l) => l.kind).forEach((l) => add(l.code, reasonFor(l.kind)))
  else links.filter((l) => l.kind === other).forEach((l) => add(l.code, reasonFor(l.kind)))

  // запасной вариант: та же тема, затем соседний уровень по оценке
  const sameTopic = data.questions.filter((q) => q.level === question.level && q.topic === question.topic)
  const after = sameTopic.filter((q) => q.num > question.num)
  const before = sameTopic.filter((q) => q.num < question.num)
  for (const q of [...after, ...before]) add(q.code, 'та же тема')

  const li = LEVEL_ORDER.indexOf(question.level)
  const shift = rating == null ? 0 : rating >= 2 ? 1 : rating === 0 ? -1 : 0
  const level = LEVEL_ORDER[Math.min(2, Math.max(0, li + shift))]
  for (const q of data.questions.filter((x) => x.level === level)) add(q.code, `следующий вопрос уровня ${level}`)

  return result
}
