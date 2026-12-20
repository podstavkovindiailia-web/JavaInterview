// Разбор markdown-файла с вопросами (java-interview-questions-junior-senior.md).
// Файл остаётся единственным источником правды: портал ничего не дублирует.

const LEVELS = {
  Junior: { prefix: 'J', name: 'Junior' },
  Middle: { prefix: 'M', name: 'Middle' },
  Senior: { prefix: 'S', name: 'Senior' },
}

const CODE_RE = /([JMS]-\d+)(?:\s*\(([^)]*)\))?/g

const unescapeMd = (s) => s.replace(/\\([~*_#[\]()`>-])/g, '$1').trim()

/** Разбирает строку «➜ **Далее:** уверенно → J-5 (…) · плавает → J-2 (…)». */
export function parseNext(line) {
  const text = line.replace(/^➜\s*\*\*Далее:\*\*\s*/, '').trim()
  const links = []
  for (const part of text.split('·')) {
    const kindMatch = part.match(/^\s*(уверенно|плавает)\s*→/)
    const kind = kindMatch ? kindMatch[1] : null
    for (const m of part.matchAll(CODE_RE)) {
      links.push({ code: m[1], label: m[2] ? m[2].trim() : '', kind })
    }
  }
  return { text, links }
}

function finishQuestion(q) {
  if (!q) return null
  const lines = q.lines
  // убираем пустые строки по краям
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  let next = null
  const nextIdx = lines.findIndex((l) => l.startsWith('➜'))
  if (nextIdx !== -1) {
    next = parseNext(lines[nextIdx])
    lines.splice(nextIdx, 1)
  }
  // «Уточняющие» — отдельный абзац, вне блоков кода
  let followups = null
  let inCode = false
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('```')) inCode = !inCode
    if (!inCode && lines[i].startsWith('*Уточняющие:*')) {
      let end = i
      while (end + 1 < lines.length && lines[end + 1].trim()) end++
      followups = lines
        .slice(i, end + 1)
        .join('\n')
        .replace(/^\*Уточняющие:\*\s*/, '')
        .trim()
      lines.splice(i, end - i + 1)
      break
    }
  }
  return {
    code: q.code,
    level: q.level,
    num: q.num,
    topic: q.topic,
    title: q.title,
    answer: lines.join('\n').trim(),
    followups,
    next,
  }
}

function parseRoutes(lines) {
  const routes = []
  const intro = []
  let tips = null
  let custom = null
  let route = null
  let section = 'intro'

  for (const raw of lines) {
    const line = raw.trimEnd()
    const h2 = line.match(/^## (.+)$/)
    if (h2) {
      const title = unescapeMd(h2[1])
      const rm = title.match(/^(\d+)\.\s*(.+?)\s*\((\d+) вопрос\D*?(\d+)\s*мин\)\s*$/)
      if (rm) {
        route = {
          id: `route-${rm[1]}`,
          num: Number(rm[1]),
          title: rm[2],
          minutes: Number(rm[4]),
          goal: '',
          codes: [],
          labels: {},
          reserve: [],
          notes: [],
        }
        routes.push(route)
        section = 'route'
      } else if (/Как идти/.test(title)) {
        section = 'tips'
        tips = { title, lines: [] }
      } else if (/свой маршрут/i.test(title)) {
        section = 'custom'
        custom = { title, lines: [] }
      } else {
        section = 'other'
      }
      continue
    }
    if (section === 'intro') intro.push(line)
    else if (section === 'tips') tips.lines.push(line)
    else if (section === 'custom') custom.lines.push(line)
    else if (section === 'route') {
      if (!line.trim()) continue
      const goal = line.match(/^Цель:\s*(.+)$/)
      const item = line.match(/^\d+\.\s*\*\*([JMS]-\d+)\*\*\s*(.*)$/)
      const reserve = line.match(/^Резерв:\s*(.+)$/)
      if (goal) route.goal = goal[1].trim()
      else if (item) {
        route.codes.push(item[1])
        route.labels[item[1]] = item[2].trim()
      } else if (reserve) {
        // «Резерв: M-15, M-38. Если M-21 уверенно, …» — коды до первой точки
        const [list, ...rest] = reserve[1].split(/\.\s+/)
        route.reserve = [...list.matchAll(/[JMS]-\d+/g)].map((m) => m[0])
        const note = rest.join('. ').trim()
        if (note) route.notes.push(note)
      } else route.notes.push(line.trim())
    }
  }
  return {
    intro: intro.join('\n').trim(),
    tips: tips ? tips.lines.join('\n').trim() : '',
    customHint: custom ? custom.lines.join('\n').trim() : '',
    routes,
  }
}

export function parseInterviewMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const questions = []
  const topics = { J: [], M: [], S: [] }
  let part = 'main' // main | routes | cheatsheet
  let level = null
  let topic = null
  let current = null
  let scaleLines = null
  let inCode = false
  const routeLines = []
  const cheatLines = []

  const flush = () => {
    const q = finishQuestion(current)
    if (q) questions.push(q)
    current = null
  }

  for (const line of lines) {
    if (line.startsWith('```')) inCode = !inCode
    const h1 = !inCode && line.match(/^# (.+)$/)
    if (h1) {
      flush()
      level = null
      if (/Маршруты/.test(h1[1])) part = 'routes'
      else if (/Шпаргалка/.test(h1[1])) part = 'cheatsheet'
      else part = 'main'
      continue
    }
    if (part === 'routes') {
      routeLines.push(line)
      continue
    }
    if (part === 'cheatsheet') {
      cheatLines.push(line)
      continue
    }
    if (inCode && current) {
      current.lines.push(line)
      continue
    }
    const h2 = line.match(/^## (.+)$/)
    if (h2) {
      flush()
      const name = h2[1].trim()
      level = LEVELS[name] || null
      topic = null
      scaleLines = /Шкала/.test(name) ? [] : null
      continue
    }
    const h3 = line.match(/^### (.+)$/)
    if (h3 && level) {
      flush()
      topic = unescapeMd(h3[1])
      if (!topics[level.prefix].includes(topic)) topics[level.prefix].push(topic)
      continue
    }
    const qm = line.match(/^\*\*(\d+)\.\s+(.+)\*\*\s*$/)
    if (qm && level) {
      flush()
      current = {
        code: `${level.prefix}-${qm[1]}`,
        level: level.prefix,
        num: Number(qm[1]),
        topic,
        title: unescapeMd(qm[2]),
        lines: [],
      }
      continue
    }
    if (current) current.lines.push(line)
    else if (scaleLines) scaleLines.push(line)
  }
  flush()

  const byCode = Object.fromEntries(questions.map((q) => [q.code, q]))
  const routeData = parseRoutes(routeLines)
  // в маршрутах оставляем только существующие вопросы
  for (const r of routeData.routes) {
    r.missing = r.codes.filter((c) => !byCode[c])
    r.codes = r.codes.filter((c) => byCode[c])
    r.reserve = r.reserve.filter((c) => byCode[c])
  }

  return {
    questions,
    byCode,
    topics,
    scale: scaleLines ? scaleLines.join('\n').trim() : '',
    cheatsheet: cheatLines.join('\n').trim(),
    ...routeData,
  }
}

export const LEVEL_NAMES = { J: 'Junior', M: 'Middle', S: 'Senior' }
