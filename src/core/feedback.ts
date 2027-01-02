// What the players say about the answers of an AI, and the part "Developer" of the settings. spec: ASK-016, SET-035
import type { PromptKind, PromptVersion } from './prompts'
import type { OwnerProblem } from './sharing'

export const FEEDBACK_LIMITS = {
  /** Characters of each of the two texts. */
  text: 1_000,
  /** Kinds of look-ups of one answer. */
  lookUps: 20,
}

export type Rating = 'good' | 'bad'
/** What one player says about one answer. The two texts are empty unless it was not good. */
export interface Feedback {
  rating: Rating
  missing: string
  wanted: string
}
/** `rating` null takes it back. */
export type Rated = Omit<Feedback, 'rating'> & { rating: Rating | null }

/** With what is known about the answer, but never what it says or was asked. spec: ASK-016.S4 */
export interface FeedbackEntry extends Feedback {
  id: string
  kind: PromptKind
  version: PromptVersion
  /** Null for an answer that was pasted. */
  model: string | null
  language: 'en' | 'de'
  /** The version of the app. */
  app: string
  /** What the AI wanted to look up for it, also what the app does not know. */
  lookUps: string[]
  at: number
  /** Null: from this PC. */
  by: string | null
}

/** A good answer needs no more words, and what was taken back has none. spec: ASK-016.S3 */
export const tidied = ({ rating, missing, wanted }: Rated): Rated => {
  const text = (input: string) => (rating === 'bad' ? input.trim().slice(0, FEEDBACK_LIMITS.text) : '')
  return { rating, missing: text(missing), wanted: text(wanted) }
}

export interface PromptRecord {
  kind: PromptKind
  version: PromptVersion
  good: number
  bad: number
}
/** For each prompt and version that has any, in the order of their last rating. spec: SET-035.S2 */
export function recordsOf(entries: Pick<FeedbackEntry, 'kind' | 'version' | 'rating'>[]): PromptRecord[] {
  const found = new Map<string, PromptRecord>()
  for (const { kind, version, rating } of entries) {
    const key = `${kind} ${version}`
    const record = found.get(key) ?? { kind, version, good: 0, bad: 0 }
    record[rating]++
    found.set(key, record)
  }
  return [...found.values()]
}

/** One prompt in the part "Developer". */
export interface PromptState {
  kind: PromptKind
  /** What everybody uses. */
  version: number
  text: string
  from: 'app' | 'shared'
  /** When the shared one came. */
  at: number | null
  /** What this PC uses instead. */
  draft: string | null
  /** The one that came with the app. */
  own: string
}

export interface DeveloperPage {
  /** The newest first. */
  entries: FeedbackEntry[]
  /** Ratings of this PC that the others do not have yet. */
  waiting: number
  /** `behind`: the shared database has no place for them yet. spec: SET-035.S6 */
  sharing: 'off' | 'behind' | 'on'
  prompts: PromptState[]
}

export type PublishProblem = OwnerProblem | 'behind' | 'noPrompt'
export type PublishResult = { ok: true; version: number } | { ok: false; reason: PublishProblem }

/** Everything in one text, for a person or an AI. Without who said it. spec: SET-035.S3 */
export function feedbackText({ entries, prompts }: Pick<DeveloperPage, 'entries' | 'prompts'>, { app, at }: { app: string; at: number }): string {
  const day = (time: number) => new Date(time).toISOString().slice(0, 10)
  return JSON.stringify(
    {
      what: 'League Team Planner: how players rated the answers of an AI, and the prompts that are in use. "missing": what info was missing. "wanted": what the player would like to know. "lookUps": what the AI asked the app for.',
      ...{ app, date: day(at) },
      records: recordsOf(entries),
      ratings: entries.map(({ kind, version, rating, missing, wanted, lookUps, model, language, app: of, at: rated }) => ({
        ...{ date: day(rated), about: kind, prompt: version, rating },
        ...(missing && { missing }),
        ...(wanted && { wanted }),
        ...(lookUps.length > 0 && { lookUps }),
        ...{ model, language, app: of },
      })),
      prompts: prompts.map(({ kind, version, text, draft }) => ({ about: kind, version, text, ...(draft !== null && { ownDraft: draft }) })),
    },
    null,
    2,
  )
}
