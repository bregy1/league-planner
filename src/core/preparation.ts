// The draft preparation of SCR-facts: the questions about one enemy before anything is banned or picked, and what the team
// wrote down about this enemy. spec: DRAFT-023, DRAFT-024
import type { DraftAdvice } from './advice'
import type { Question } from './draft'
import { withGame, type Fixture, type FixtureGame } from './fixture'
import type { ComparisonPage } from './team'

export const ANSWER_LENGTH = 500
export const NOTES_LENGTH = 10_000

export interface PreparationNotes {
  /** As it was written. */
  text: string
  /** What the team decided, by question (DRAFT-017). */
  answers: Partial<Record<Question, string>>
}
/** Only what is named is stored, so that one field never overwrites another. */
export interface NotesChange {
  text?: string
  answers?: Partial<Record<Question, string>>
}

export interface PreparationPage {
  /** Made up, or a fearless match with its played games. The last game is the empty one the questions are about. */
  fixture: Fixture
  number: number
  advice: DraftAdvice
  comparison: ComparisonPage
}

/**
 * What the questions are asked about: one empty game. With a fearless match against this team that is still to come or is
 * today and has games with a result, it is that match with only those games before the empty one. Of several the next one.
 * spec: DRAFT-023.S1, DRAFT-023.S2
 */
export function preparedFixture(fixtures: readonly Fixture[], team: { id: string; name: string }, lineup: string[], today: string): Fixture {
  const played = (games: FixtureGame[]) => games.filter(({ result }) => result !== null).map((game, i) => ({ ...game, number: i + 1 }))
  const match = fixtures
    .filter((each) => each.team.id === team.id && each.fearless && each.date >= today && played(each.games).length > 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const before = match ? played(match.games) : []
  const made = { id: 'preparation', team, date: today, league: 'alpine' as const, withDraft: true, fearless: true }
  return { ...(match ?? made), lineup, games: withGame(before) }
}
