// How far the games of a team are loaded, in words. spec: SCOUT-007
import type { TFunction } from 'i18next'
import type { Team, TeamPlayer, TeamsPage } from '../../core/team'
import { ago, count, date, wholeNumber } from '../time'

const MINUTE = 60_000

export const isOpen = ({ state }: TeamPlayer) => state === 'loading' || state === 'waiting'
const isLoaded = ({ state }: TeamPlayer) => state === 'loaded'

/** "5 of 6 players loaded" */
export function loadedPlayers(t: TFunction, locale: string, { players }: Team): string {
  return t('teams.box.loaded', { ...count(locale, players.length), done: wholeNumber(locale, players.filter(isLoaded).length) })
}

/** Short, for the table of teams: "loaded" or "5 of 6 loaded". */
export function loadedShort(t: TFunction, locale: string, { players }: Team): string {
  const done = players.filter(isLoaded).length
  if (done === players.length) return t('teams.loaded')
  return t('sync.progress', { n: wholeNumber(locale, done), all: wholeNumber(locale, players.length) })
}

/** Something is still to come: games of its players, or the look for new ones. */
export const isBusy = ({ players, renewing }: Team) => renewing || players.some(isOpen)

/** Why the team does not load at the moment, or null. spec: SCOUT-007.S2 */
export const waitOf = (team: Team, { waiting }: TeamsPage) => (isBusy(team) ? waiting : null)

/** What happens with the team: what it waits for, how long it still takes, or when somebody looked for new games the last time. */
export function whatNow(t: TFunction, team: Team, page: TeamsPage, now: number): string[] {
  const { renewing, doneAt, loadedAt } = team
  if (!isBusy(team)) return loadedAt === null ? [] : [t('teams.box.checked', { ago: ago(t, loadedAt, now) })]
  const wait = waitOf(team, page)
  const until = wait ? t(`teams.wait.${wait}`) : doneAt !== null && timeLeft(t, doneAt, now)
  return [renewing && t('teams.box.newGames'), until].filter((part) => part !== false)
}

function timeLeft(t: TFunction, doneAt: number, now: number): string {
  const minutes = Math.round((doneAt - now) / MINUTE)
  return minutes < 1 ? t('sync.left.soon') : t('sync.left', { n: minutes })
}

/** "145 ranked games", or "40 of 100 games" while they are loading. spec: SCOUT-007.S1 */
export function gamesOf(t: TFunction, locale: string, player: TeamPlayer): string {
  const { games, expected } = player
  if (!isOpen(player)) return games === 0 ? t('teams.games.none') : t('teams.games', count(locale, games))
  if (expected === 0) return t('teams.games.follow')
  return t('teams.games.part', { ...count(locale, expected), done: wholeNumber(locale, games) })
}

/** A day of the calendar in the way of this PC. */
export const shownDay = (locale: string, day: string) => date(locale, new Date(`${day}T00:00:00`).getTime())

export function inDays(t: TFunction, locale: string, days: number): string {
  if (days === 0) return t('day.today')
  if (days === 1) return t('teams.tomorrow')
  if (days === -1) return t('day.yesterday')
  return days > 0 ? t('teams.inDays', count(locale, days)) : t('time.days', { n: wholeNumber(locale, -days) })
}
