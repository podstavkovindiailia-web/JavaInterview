import raw from '../../java-interview-questions-junior-senior.md?raw'
import { parseInterviewMarkdown } from './parser.js'

export const data = parseInterviewMarkdown(raw)
