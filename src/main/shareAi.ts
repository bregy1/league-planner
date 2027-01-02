// The ratings of the answers of an AI and the prompts, in the exchange with the shared database. Nothing of what was asked or
// answered goes with them. spec: ASK-016.S6, ASK-017.S2, TEAM-001.S8
import { readPrompts, readRatings, sendRatings, type GivenRating } from '../data/shared/ai'
import { placeNow } from '../data/shared/matches'
import { AI_STEP } from '../data/shared/tables'
import type { FeedbackRow } from '../data/feedback'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { ExchangePart } from './exchange'

/** So many at once. */
const PAGE = 200

export function createShareAi({ store: { feedback }, clock }: { store: Pick<Store, 'feedback'>; clock: Clock }): ExchangePart {
  function toRow({ id, kind, version, rating, missing, wanted, model, language, app, lookUps, by, age }: GivenRating, now: number): FeedbackRow {
    return { ...{ id, updatedAt: now, answerId: null, by, kind, version }, rating: rating === 'none' ? null : rating, ...{ missing, wanted, model, language, app, lookUps, at: now - age, isSent: true } }
  }

  return {
    async exchange({ db, databaseId, version }, goOn) {
      if (version < AI_STEP) return false
      const from = await feedback.begin(databaseId, clock.now())
      const unsent = await feedback.unsent()
      for (let i = 0; i < unsent.length && goOn(); i += PAGE) {
        const rows = unsent.slice(i, i + PAGE)
        await sendRatings(
          db,
          rows.map(({ id, kind, version, rating, missing, wanted, model, language, app, lookUps }) => ({ id, kind, version, rating: rating ?? ('none' as const), missing, wanted, model, language, app, lookUps })),
        )
        await feedback.sent(rows)
      }
      if (!goOn()) return false
      const place = await placeNow(db)
      const prompts = await readPrompts(db, from)
      if (prompts.length > 0) await feedback.takePrompts(prompts, clock.now())
      let changes = prompts.length
      for (let at: Parameters<typeof readRatings>[1] | null = from; at !== null; ) {
        if (!goOn()) return changes > 0
        const { ratings, next } = await readRatings(db, at, PAGE)
        changes += await feedback.takeRatings(ratings.map((each) => toRow(each, clock.now())))
        at = next
      }
      await feedback.reached(place, clock.now())
      return changes > 0
    },
  }
}
