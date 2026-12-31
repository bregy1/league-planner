// How much somebody plays: games won and lost by week or month. spec: STAT-029
import { QUEUES, type QueueName } from './match'
import type { Game } from './stats'
import type { Period, PlayedChoice, PlayedGames, PlayedSpan } from './types'

const DAY = 24 * 60 * 60 * 1000
/** Up to about half a year the bars are weeks, beyond that months. */
const WEEKS_UP_TO = 183 * DAY

/** The midnight that begins the week (on Monday) or the month of a time, by the clock of this PC. */
function startOf(by: PlayedGames['by'], time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  date.setDate(by === 'month' ? 1 : date.getDate() - ((date.getDay() + 6) % 7))
  return date.getTime()
}

function nextAfter(by: PlayedGames['by'], start: number): number {
  const date = new Date(start)
  if (by === 'month') date.setMonth(date.getMonth() + 1)
  else date.setDate(date.getDate() + 7)
  return date.getTime()
}

/** `games` are those of the chosen period, the newest first. Each is looked at once per choice. */
export function playedGames(games: Game[], period: Period, now: number): PlayedGames {
  const oldest = games.at(-1)
  if (!oldest) return { by: 'week', choices: {} }
  // With a number of days the axis is that long; else it begins with the first game, the same for every queue.
  const from = period === 'days30' ? now - 30 * DAY : period === 'days60' ? now - 60 * DAY : oldest.startedAt
  const by = now - from > WEEKS_UP_TO ? 'month' : 'week'
  const starts: number[] = []
  // A game of a clock that is ahead still has its place.
  const last = Math.max(now, games[0]!.startedAt)
  for (let start = startOf(by, from); start <= last; start = nextAfter(by, start)) starts.push(start)

  const count = (chosen: Game[]): PlayedChoice => {
    const spans = new Map<number, PlayedSpan>(starts.map((start) => [start, { from: start, games: 0, wins: 0, seconds: 0 }]))
    const days = new Set<number>()
    const total = { games: 0, wins: 0, seconds: 0, longestWins: 0, longestLosses: 0 }
    let [won, lost] = [0, 0]
    // The oldest first, for the streaks.
    for (let i = chosen.length - 1; i >= 0; i--) {
      const { startedAt, seconds, win } = chosen[i]!
      const span = spans.get(startOf(by, startedAt))!
      for (const sum of [span, total]) {
        sum.games++
        sum.seconds += seconds
        if (win) sum.wins++
      }
      days.add(new Date(startedAt).setHours(0, 0, 0, 0))
      ;[won, lost] = win ? [won + 1, 0] : [0, lost + 1]
      total.longestWins = Math.max(total.longestWins, won)
      total.longestLosses = Math.max(total.longestLosses, lost)
    }
    return { ...total, days: days.size, spans: [...spans.values()] }
  }

  const choices: Partial<Record<'all' | QueueName, PlayedChoice>> = { all: count(games) }
  for (const queue of QUEUES) {
    const chosen = games.filter((game) => game.queue === queue)
    if (chosen.length > 0) choices[queue] = count(chosen)
  }
  return { by, choices }
}
