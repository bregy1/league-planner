// The games of a match as Riot has them: which ones belong to it, and what they fill in. spec: MATCH-009, MATCH-010
import { otherSide, pickedIn, withGame, type Entry, type FixtureGame, type Result, type Side } from './fixture'
import { findPlayer, numberOf, type Match, type Role } from './match'
import { addDays } from './team'

/** An account as far as it can be found in a game. */
export interface Owner {
  puuid: string | null
  name: string
  tag: string
}

/** `side`: Riot's number of it. `champion`: not above 0 for a ban that was not used. */
export interface Ban {
  side: number
  champion: number
  turn: number
}

/** A game of the match, seen from the own team. */
export interface Played {
  id: string
  result: Result
  /** Empty when the picks make no sense. */
  log: Entry[]
  roles: Record<number, Role>
}

/** What the page of a match says about it. spec: MATCH-012 */
export interface RiotResults {
  /** Games of the match that came from Riot. */
  found: number
  lookedAt: number | null
  looking: boolean
  /** What held up the last look. `players`: accounts that are needed are not loaded. */
  problem: 'key' | 'offline' | 'riot' | 'players' | null
}

/** spec: A-112 */
export const NEEDED = { ours: 3, theirs: 2 }
const NIGHT_ENDS = 6
/** So many picks say which game it is, and the part of them that were played. spec: A-113 */
const TELLING_PICKS = 3
const SAME_GAME = 0.5
const SAME_LATER_GAME = 0.75
const PER_SIDE = 5

/** spec: MATCH-009.S5 — by the clock of this PC. */
export function dayWindow(date: string): { from: number; to: number } {
  const at = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime()
  return { from: at(date, NIGHT_ENDS), to: at(addDays(date, 1), NIGHT_ENDS) }
}

/** spec: MATCH-009 — null when the game does not belong to the match. Players are given with all their accounts. */
export function playedOf(match: Match, bans: Ban[], ours: Owner[][], theirs: Owner[][]): Played | null {
  if (match.outcome !== 'finished') return null
  const known = (players: Owner[][]) => players.filter((accounts) => accounts.length > 0)
  const enough = (players: Owner[][], side: number, needed: number) => {
    const there = known(players).filter((accounts) => accounts.some((account) => findPlayer(match, account)?.side === side))
    return there.length >= Math.max(1, Math.min(needed, known(players).length))
  }
  const [blue, red] = [100, 200]
  const own = [blue, red].find((side) => enough(ours, side, NEEDED.ours) && enough(theirs, side === blue ? red : blue, NEEDED.theirs))
  const mine = match.players.find(({ side }) => side === own)
  if (own === undefined || !mine) return null

  const sideOf = (side: number): Side => (side === own ? 'us' : 'them')
  const entries: Entry[] = match.players.map(({ side, championId }) => ({ kind: 'pick', side: sideOf(side), champion: championId }))
  const picks = [...entries.filter(({ side }) => side === 'us'), ...entries.filter(({ side }) => side === 'them')]
  const result: Result = mine.win ? 'won' : 'lost'
  if (!isWhole(picks)) return { id: match.id, result, log: [], roles: {} }

  const banned = bans
    .toSorted((a, b) => a.turn - b.turn)
    .map(({ side, champion }): Entry => ({ kind: 'ban', side: sideOf(side), champion: champion > 0 ? champion : null }))
  const used = banned.some(({ champion }) => champion !== null) && isWhole([...banned, ...picks])
  const roles = Object.fromEntries(match.players.flatMap(({ championId, role }) => (role ? [[championId, role]] : [])))
  return { id: match.id, result, log: [...(used ? banned : []), ...picks], roles }
}

/** No champion twice, and no side with more than it can have. */
function isWhole(log: Entry[]): boolean {
  const champions = log.flatMap(({ champion }) => champion ?? [])
  const count = (kind: Entry['kind'], side: Side) => log.filter((entry) => entry.kind === kind && entry.side === side).length
  return new Set(champions).size === champions.length && (['us', otherSide('us')] as const).every((side) => count('ban', side) <= PER_SIDE && count('pick', side) <= PER_SIDE)
}

/** spec: MATCH-009, MATCH-010 — the games with everything filled in that is empty. `played` are games that are not in it yet. */
export function withPlayed(games: FixtureGame[], played: Played[]): FixtureGame[] {
  let all = games
  for (const each of played.toSorted((a, b) => numberOf(a.id) - numberOf(b.id))) {
    const number = placeOf(all, each)
    if (number > all.length) all = withGame(all)
    all = all.map((game) => (game.number === number ? filled(game, each) : game))
  }
  return all
}

/** The number of the game it is, or that of a new one at the end. spec: A-113 */
function placeOf(games: FixtureGame[], { id, log }: Played): number {
  const champions = new Set(pickedIn({ log }))
  const free = games.filter(({ riotGame }) => !riotGame)
  const shared = (game: FixtureGame) => pickedIn(game).filter((champion) => champions.has(champion)).length
  const tells = (game: FixtureGame) => pickedIn(game).length >= TELLING_PICKS
  // The numbers of Riot's games grow with time.
  const earlier = games.filter(({ riotGame }) => riotGame && numberOf(riotGame) < numberOf(id)).map(({ number }) => number)
  const next = free.find((game) => !tells(game) && game.number > Math.max(0, ...earlier))?.number ?? games.length + 1
  // Without fearless, the draft of the game that comes after this one has some of its picks as well (MATCH-010.S5).
  const isSame = (game: FixtureGame) => shared(game) >= pickedIn(game).length * (next < game.number ? SAME_LATER_GAME : SAME_GAME)
  const [same] = free.filter((game) => tells(game) && isSame(game)).sort((a, b) => shared(b) - shared(a))
  return same?.number ?? next
}

function filled(game: FixtureGame, { id, result, log, roles }: Played): FixtureGame {
  const drafted = game.log.length > 0 ? game : { log, roles }
  return { ...game, result: game.result ?? result, log: drafted.log, roles: drafted.roles, riotGame: id }
}
