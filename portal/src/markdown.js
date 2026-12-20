import { Marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import java from 'highlight.js/lib/languages/java'
import sql from 'highlight.js/lib/languages/sql'
import yaml from 'highlight.js/lib/languages/yaml'
import xml from 'highlight.js/lib/languages/xml'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import properties from 'highlight.js/lib/languages/properties'
import kotlin from 'highlight.js/lib/languages/kotlin'

for (const [name, lang] of Object.entries({ java, sql, yaml, xml, json, bash, properties, kotlin })) {
  hljs.registerLanguage(name, lang)
}

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const marked = new Marked({
  gfm: true,
  renderer: {
    code({ text, lang }) {
      const language = (lang || '').trim().split(/\s+/)[0]
      const html = hljs.getLanguage(language)
        ? hljs.highlight(text, { language }).value
        : escapeHtml(text)
      return `<pre><code class="hljs">${html}</code></pre>\n`
    },
  },
})

const cache = new Map()

export function renderMarkdown(md) {
  if (!md) return ''
  if (!cache.has(md)) cache.set(md, marked.parse(md))
  return cache.get(md)
}
