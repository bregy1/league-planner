// The draft preparation of SCR-facts: the questions about one enemy before anything is banned or picked, and what the team
// wrote down about this enemy. spec: DRAFT-023, DRAFT-024
import type { DraftAdvice } from './advice'
import type { Question } from './draft'
import { withGame, type Fixture, type FixtureGame } from './fixture'
import type { ComparisonPage } from './team'

export const ANSWER_LENGTH = 500
export const NOTES_LENGTH = 10_000
/** What two wrote at the same time may be so much longer together. */
export const TOGETHER = 2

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

/** The one place where `after` differs from `before`: `text` stands there instead of what was between `from` and `to`. */
function changeOf(before: string, after: string) {
  const most = Math.min(before.length, after.length)
  let from = 0
  while (from < most && before[from] === after[from]) from++
  let end = 0
  while (end < most - from && before[before.length - 1 - end] === after[after.length - 1 - end]) end++
  return { from, to: before.length - end, text: after.slice(from, after.length - end) }
}

/**
 * Two people changed one text. At different places both changes count. At the same place the lines of both stay, `theirs` first,
 * so that nothing is lost. spec: TEAM-007.S10
 */
export function mergeText(before: string, mine: string, theirs: string): string {
  if (mine === before || mine === theirs) return theirs
  if (theirs === before) return mine
  const [here, there] = [changeOf(before, mine), changeOf(before, theirs)]
  const [first, second] = here.from < there.from ? [here, there] : [there, here]
  const isApart = first.to < second.from || (first.to === second.from && first.from < first.to && second.from < second.to)
  if (isApart) return before.slice(0, first.from) + first.text + before.slice(first.to, second.from) + second.text + before.slice(second.to)
  const from = before.lastIndexOf('\n', first.from - 1) + 1
  const next = before.indexOf('\n', Math.max(first.to, second.to))
  const to = next < 0 ? before.length : next
  const linesOf = ({ from: at, to: until, text }: typeof here) => (before.slice(from, at) + text + before.slice(until, to)).split('\n')
  const [ours, others] = [linesOf(here), linesOf(there)]
  // Lines that both left alone stand there once.
  const most = Math.min(ours.length, others.length)
  let start = 0
  while (start < most && ours[start] === others[start]) start++
  let end = 0
  while (end < most - start && ours[ours.length - 1 - end] === others[others.length - 1 - end]) end++
  const lines = [...others.slice(0, others.length - end), ...ours.slice(start, ours.length - end), ...others.slice(others.length - end)]
  return before.slice(0, from) + lines.join('\n') + before.slice(to)
}

/** The same for an answer, which is one line. */
export const mergeAnswer = (before: string, mine: string, theirs: string): string =>
  mergeText(before.trim(), mine.trim(), theirs).split('\n').filter(Boolean).join(' / ')

/** The same for all that is written about an enemy. Null when it becomes longer than the others would take. spec: TEAM-008.S7 */
export function mergeNotes(before: PreparationNotes, mine: PreparationNotes, theirs: PreparationNotes): PreparationNotes | null {
  const text = mergeText(before.text, mine.text, theirs.text)
  const questions = Object.keys({ ...mine.answers, ...theirs.answers }) as Question[]
  const answers = questions.map((question) => {
    const [was, here, there] = [before, mine, theirs].map((notes) => notes.answers[question] ?? '')
    return [question, mergeAnswer(was!, here!, there!)] as const
  })
  if (text.length > TOGETHER * NOTES_LENGTH || answers.some(([, answer]) => answer.length > TOGETHER * ANSWER_LENGTH)) return null
  return { text, answers: Object.fromEntries(answers.filter(([, answer]) => answer !== '')) }
}

/** Where the caret stands once `after` has taken the place of `before`. */
export function movedTo(before: string, after: string, caret: number): number {
  const { from, to, text } = changeOf(before, after)
  return caret <= from ? caret : caret >= to ? caret + text.length - (to - from) : from + text.length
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
