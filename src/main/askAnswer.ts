// The answer of an AI is text from outside: it is checked by its form, and only the known fields are kept. spec: ASK-003
import { z } from 'zod'
import { ASK_LIMITS, ASK_QUESTIONS, objectsIn, roleOf, type AskAnswer, type Asked, type AskPick, type AskProblem, type AskQuestion, type AskSide } from '../core/ask'

/** Without control characters and those that turn the direction of a text, and never longer than `most`. */
const text = (most: number) =>
  z
    .string()
    .transform((value) => value.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim())
    .pipe(z.string().min(1))
    .transform((value) => (value.length > most ? `${value.slice(0, most - 1)}…` : value))

const champion = text(ASK_LIMITS.champion)
/** `key`: how the entry names the player, who has to be of this side. */
const pick = (key: 'against' | 'for', side: AskSide) =>
  z
    .object({ champion, why: text(ASK_LIMITS.why), [key]: z.string().max(100) })
    .transform((entry, context): AskPick => {
      const who = roleOf(entry[key] as string)
      if (who?.side !== side) {
        context.addIssue({ code: 'custom', message: 'role' })
        return z.NEVER
      }
      return { champion: entry.champion as string, side, role: who.role, why: entry.why as string }
    })

const ENTRIES = {
  bans: pick('against', 'them'),
  firstPicks: pick('for', 'us'),
  winConditions: z.object({
    title: text(ASK_LIMITS.title),
    how: text(ASK_LIMITS.how),
    champions: z.array(champion).transform((names) => names.slice(0, ASK_LIMITS.champions)),
  }),
  practise: pick('for', 'us'),
}

const isAnalysis = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && ['format', 'summary', ...ASK_QUESTIONS].some((key) => Object.hasOwn(value, key))

/** A key of an analysis. */
const HAS_KEY = /["'“”]?\b(format|summary|bans|firstPicks|winConditions|practise|own)["'“”]?\s*:/

/** The form of the prompt, still to be filled in. spec: ASK-003.S7 */
const isForm = ({ summary }: Record<string, unknown>) => typeof summary === 'string' && /^<[^<>]*>$/.test(summary.trim())

/** The parts that look like an analysis, the last one first, or why there is none. spec: ASK-003.S1, ASK-003.S2, ASK-003.S7 */
function partsOf(pasted: string): Record<string, unknown>[] | AskProblem {
  const { found, unended } = objectsIn(pasted)
  const parts: Record<string, unknown>[] = []
  let broken = false
  let form = false
  for (const { text, value } of found) {
    if (value === undefined) broken ||= HAS_KEY.test(text)
    else if (!isAnalysis(value)) continue
    else if (isForm(value)) form = true
    else parts.unshift(value)
  }
  if (parts.length > 0) return parts
  return { kind: unended.some((rest) => HAS_KEY.test(rest)) ? 'cutOff' : broken ? 'badJson' : form ? 'prompt' : 'none' }
}

const MOST_PROBLEMS = 6

type Read = { answer: AskAnswer } | { problems: AskProblem[] }

/**
 * spec: ASK-003.S2, ASK-003.S4 — `asked` and `question`: what the answer has to have. Of several parts the last one
 * in that form counts; without one, what the last part lacks is said.
 */
export function readAnalysis(pasted: string, asked: Asked, question: string): Read {
  if (pasted.length > ASK_LIMITS.pasted) return { problems: [{ kind: 'tooLong', length: pasted.length }] }
  const parts = partsOf(pasted)
  if (!Array.isArray(parts)) return { problems: [parts] }
  const read = parts.map((part) => checked(part, asked, question))
  return read.find((each) => 'answer' in each) ?? read[0]!
}

function checked(data: Record<string, unknown>, asked: Asked, question: string): Read {
  const problems: AskProblem[] = []
  if (data.format !== 1 && data.format !== '1') problems.push({ kind: 'format' })
  const summary = text(ASK_LIMITS.summary).safeParse(data.summary)
  if (!summary.success) problems.push({ kind: 'summary' })
  const answer: AskAnswer = { summary: summary.data ?? '' }

  const listOf = <T>(list: AskQuestion, entry: z.ZodType<T>): T[] => {
    const entries = data[list]
    if (!Array.isArray(entries) || entries.length === 0) {
      problems.push({ kind: 'missing', list })
      return []
    }
    return entries.slice(0, ASK_LIMITS.entries).flatMap((each: unknown, i) => {
      const found = entry.safeParse(each)
      if (found.success) return [found.data]
      problems.push({ kind: 'entry', list, entry: i + 1 })
      return []
    })
  }
  if (asked.bans) answer.bans = listOf('bans', ENTRIES.bans)
  if (asked.firstPicks) answer.firstPicks = listOf('firstPicks', ENTRIES.firstPicks)
  if (asked.winConditions) answer.winConditions = listOf('winConditions', ENTRIES.winConditions)
  if (asked.practise) answer.practise = listOf('practise', ENTRIES.practise)

  if (question.trim() !== '') {
    const own = text(ASK_LIMITS.own).safeParse(data.own)
    if (own.success) answer.own = own.data
    else problems.push({ kind: 'own' })
  }
  return problems.length > 0 ? { problems: problems.slice(0, MOST_PROBLEMS) } : { answer }
}

const storedPick = z.object({ champion: z.string(), side: z.enum(['us', 'them']), role: z.enum(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']), why: z.string() })
/** As it lies in the data file. */
export const storedAnswer = z.object({
  summary: z.string(),
  bans: z.array(storedPick).optional(),
  firstPicks: z.array(storedPick).optional(),
  winConditions: z.array(z.object({ title: z.string(), how: z.string(), champions: z.array(z.string()) })).optional(),
  practise: z.array(storedPick).optional(),
  own: z.string().optional(),
})
