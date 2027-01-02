// The ratings of the answers of an AI, and the part "Developer" of SCR-settings. spec: ASK-016, SET-035
import { randomUUID } from 'node:crypto'
import { feedbackText, tidied, type DeveloperPage, type PromptState, type PublishResult, type Rated } from '../core/feedback'
import { BUILT_IN, isPrompt, PROMPT_KINDS, promptForAll, type PromptKind, type PromptVersion } from '../core/prompts'
import { addPrompt } from '../data/shared/ai'
import { AI_STEP } from '../data/shared/tables'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import { logStep } from './log'
import type { SharingService } from './sharing'

/** What is kept of an answer that is rated: never what it says. spec: ASK-016.S4 */
export interface RatedAnswer {
  kind: PromptKind
  version: PromptVersion
  model: string | null
  /** What the AI wanted to look up for it. */
  lookUps: string[]
  /** Takes every known name out of a text about it. spec: ASK-016.S5 */
  clear(text: string): string
}

interface Parts {
  store: Store
  clock: Clock
  /** Of this app. */
  version: string
  sharing: Pick<SharingService, 'sharing' | 'onceAsOwner'>
  /** Where an answer can be, each of which says null for one that it does not know. */
  answers: ((id: string) => Promise<RatedAnswer | null>)[]
  /** Something goes to the others with the next exchange. */
  hasNews(): void
  changed(): void
}

export function createFeedback({ store, clock, version, sharing, answers, hasNews, changed }: Parts) {
  async function getDeveloper(): Promise<DeveloperPage> {
    const now = sharing.sharing()
    const state = async (kind: PromptKind): Promise<PromptState> => {
      const known = await store.feedback.prompt(kind)
      return { kind, ...promptForAll(kind, known), draft: known.draft, own: BUILT_IN[kind].text }
    }
    return {
      entries: (await store.feedback.all()).flatMap(({ rating, updatedAt: _updated, answerId: _answer, isSent: _sent, ...entry }) => (rating ? [{ ...entry, rating }] : [])),
      waiting: (await store.feedback.unsent()).filter(({ rating }) => rating !== null).length,
      sharing: now === null ? 'off' : now.isBehind ? 'behind' : 'on',
      prompts: await Promise.all(PROMPT_KINDS.map(state)),
    }
  }

  return {
    /** False: the answer is not there any more. spec: ASK-016 */
    async rateAnswer(answerId: string, rated: Rated, german: boolean): Promise<boolean> {
      const before = await store.feedback.get(answerId)
      let found: RatedAnswer | null = null
      for (const answer of answers) found ??= await answer(answerId)
      if (!found) return false
      const { rating, missing, wanted } = tidied(rated)
      const at = clock.now()
      const { kind, version: prompt, model, lookUps, clear } = found
      await store.feedback.save({
        ...{ id: before?.id ?? randomUUID(), answerId, by: null, kind, version: prompt, model, lookUps, language: german ? 'de' : 'en', app: version },
        // Two changes within one millisecond are two.
        ...{ updatedAt: Math.max(at, (before?.updatedAt ?? 0) + 1), at, isSent: false },
        ...tidied({ rating, missing: clear(missing), wanted: clear(wanted) }),
      })
      changed()
      hasNews()
      return true
    },

    getDeveloper,

    /** spec: SET-035.S3 */
    async feedbackText(): Promise<string> {
      return feedbackText(await getDeveloper(), { app: version, at: clock.now() })
    },

    /** Null drops it. spec: SET-035.S4 */
    async savePromptDraft(kind: PromptKind, draft: string | null): Promise<void> {
      if (draft !== null && !isPrompt(draft)) return
      await store.feedback.saveDraft(kind, draft?.trim() ?? null, clock.now())
      changed()
    },

    /** The next version for everybody. spec: SET-035.S5 */
    async publishPrompt(kind: PromptKind, text: string, login: string): Promise<PublishResult> {
      if (!isPrompt(text)) return { ok: false, reason: 'noPrompt' }
      const result = await sharing.onceAsOwner(login, async (db, steps) => (steps < AI_STEP ? null : addPrompt(db, kind, text.trim(), BUILT_IN[kind].version)))
      if (!result.ok) return result
      if (result.value === null) return { ok: false, reason: 'behind' }
      logStep('ask', 'published', { found: result.value })
      await store.feedback.takePrompts([{ kind, version: result.value, text: text.trim() }], clock.now())
      await store.feedback.saveDraft(kind, null, clock.now())
      changed()
      return { ok: true, version: result.value }
    },
  }
}

export type FeedbackService = Omit<ReturnType<typeof createFeedback>, 'feedbackText'>
