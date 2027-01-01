// How far the games of a team are loaded, in words. spec: SCOUT-007
import type { TFunction } from 'i18next'
import { FEW_IN_ROLE, type Team, type TeamPlayer, type TeamsPage, type TeamWait } from '../../core/team'
import { ago, count, date, sinceWhen, wholeNumber } from '../time'
import { show } from '../values'

const MINUTE = 60_000

export const isOpen = ({ state }: TeamPlayer) => state === 'loading' || state === 'waiting'
const isLoaded = ({ state }: TeamPlayer) => state === 'loaded'

/** "5 of 6 players loaded" */
export function loadedPlayers(t: TFunction, locale: string, { players }: Team): string {
  return t('teams.box.loaded', { ...count(locale, players.length), done: wholeNumber(locale, players.filter(isLoaded).length) })
}

/** The games of all players that are there, and how many there will be. */
export function gamesOfAll({ players }: Team): { games: number; all: number } {
  const sum = (of: (player: TeamPlayer) => number) => players.reduce((all, player) => all + of(player), 0)
  return { games: sum(({ games }) => games), all: sum(({ games, expected }) => Math.max(games, expected)) }
}

/** "loading, 44%", or null when no games are to come. Never 100% before the end. */
function loadingOf(t: TFunction, locale: string, team: Team): string | null {
  if (!team.players.some(isOpen)) return null
  const { games, all } = gamesOfAll(team)
  return t('teams.loading', { share: show(t, locale, 'winRate', all > 0 ? Math.min(99, Math.floor((100 * games) / all)) : 0, 0) })
}

/** Accounts that Riot does not know, with a field on this page for the right one. Those of "me" are corrected in the sidebar. spec: SCOUT-005 */
export const missingOf = ({ me, accounts }: TeamPlayer) => (me ? [] : accounts.filter(({ notFound }) => notFound))

/** What is wrong with a team, and what it is doing, for the list. spec: SCOUT-031.S2 */
export function inShort(t: TFunction, locale: string, team: Team, page: TeamsPage): { wrong: string | null; doing: string | null } {
  const wait = waitOf(team, page)
  return {
    wrong: team.players.some((player) => missingOf(player).length > 0) ? t('teams.notFound') : null,
    doing: wait ? waitText(t, locale, wait, team.waitsSince) : (loadingOf(t, locale, team) ?? (team.renewing ? t('teams.box.newGames') : null)),
  }
}

/** Something is still to come: games of its players, or the look for new ones. */
export const isBusy = ({ players, renewing }: Team) => renewing || players.some(isOpen)

/** Why the team does not load at the moment, or null. spec: SCOUT-007.S2 */
export const waitOf = (team: Team, { waiting }: TeamsPage) => (isBusy(team) ? waiting : null)

/** With `others` also since when. spec: SCOUT-007.S2, TEAM-005.S5 */
export const waitText = (t: TFunction, locale: string, wait: TeamWait, since: number | null, now = Date.now()) =>
  wait === 'others' && since !== null ? t('teams.wait.since', { at: sinceWhen(locale, since, now) }) : t(`teams.wait.${wait}`)

/** What happens with the open team: how far it is, what it waits for, how long it still takes, or when somebody looked for new games the last time. */
export function whatNow(t: TFunction, locale: string, team: Team, page: TeamsPage, now: number): string[] {
  const { renewing, doneAt, loadedAt } = team
  const checked = loadedAt === null ? null : t('teams.box.checked', { ago: ago(t, loadedAt, now) })
  if (!isBusy(team)) return checked === null ? [] : [checked]
  const wait = waitOf(team, page)
  const until = wait ? waitText(t, locale, wait, team.waitsSince, now) : doneAt !== null && timeLeft(t, doneAt, now)
  // spec: SCOUT-008.S6 — what is on the screen is as old as the last look, also while the next one runs.
  return [loadingOf(t, locale, team), renewing && t('teams.box.newGames'), until, renewing && checked].filter((part) => part !== null && part !== false)
}

export function timeLeft(t: TFunction, doneAt: number, now: number): string {
  const minutes = Math.round((doneAt - now) / MINUTE)
  return minutes < 1 ? t('sync.left.soon') : t('sync.left', { n: minutes })
}

/** "40 of 100 games" while they are loading. After that those in the role, and whether they are few. spec: SCOUT-007.S1, SCOUT-007.S3 */
export function gamesOf(t: TFunction, locale: string, player: TeamPlayer): string {
  const { games, gamesInRole, expected } = player
  if (!isOpen(player)) {
    if (games === 0) return t('teams.games.none')
    return gamesInRole < FEW_IN_ROLE ? t('teams.few', { n: wholeNumber(locale, gamesInRole) }) : t('teams.games', count(locale, gamesInRole))
  }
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
