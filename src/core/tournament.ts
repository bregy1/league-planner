// What a team does in its tournament games, out of Riot's stored answers. spec: SCOUT-054 to SCOUT-061
import { leadIn } from './lanesOfGame'
import { LANES, rolesOf, type Lane } from './laning'
import { ROLES, type Role } from './match'
import type { Champion, Score } from './types'

/** So many players of a team on one side make it a game of this team. spec: SCOUT-054.S2 */
export const TOGETHER = 4
/** From so many games on the app says how a team plays. spec: SCOUT-055.S2 */
export const ENOUGH = 5
/** A record of fewer games is pale. spec: SCOUT-058.S2 */
export const PALE = 4
/** Gold of the whole team at 15 minutes from which on it is ahead. spec: SCOUT-058.S1 */
export const TEAM_LEAD = 1_000
/** In seconds: a game that ends before the first is short, and one from the second on is long. */
export const LENGTH = { short: 28 * 60, long: 35 * 60 } as const
/** In percent: from `often` on a team does it, up to `seldom` it does not. `over`: so many points between drakes and grubs say which of both a team prefers. */
export const HABIT = { often: 60, seldom: 40, over: 15 } as const
/** In percent. A team that wins so often when ahead and so rarely when behind lives from its lead, and one with this gap between long and short games from scaling. */
export const WINS_BY = { ahead: 75, behind: 25, gap: 30, comeback: 40, games: 3 } as const
/** In percent: what decides a game of a team, and what does not. */
export const DECIDES = { with: 60, without: 25, anyway: 60 } as const

/** Average shares in percent, measured in 84 tournament games with 168 teams (A-447). */
export const USUAL = {
  damage: { TOP: 22, JUNGLE: 17, MIDDLE: 26, BOTTOM: 26, UTILITY: 9 } satisfies Record<Role, number>,
  turrets: { TOP: 33, MIDDLE: 23, BOTTOM: 29 } satisfies Record<SplitRole, number>,
  /** Games with a late turret taken alone. */
  alone: { TOP: 52, MIDDLE: 18, BOTTOM: 14 } satisfies Record<SplitRole, number>,
} as const
/** Percentage points above the usual value: both are needed for "yes". spec: SCOUT-060.S1 */
export const SPLIT = { alone: 10, turrets: 5 } as const
/** `above`: so many points above the usual share make somebody the carry of a game. Then shares of the games, in percent. spec: SCOUT-061 */
export const CARRY = { above: 12, often: 60, seldom: 25 } as const
/** So many champions are listed. */
const LISTED = 5

export const SPLIT_ROLES = ['TOP', 'MIDDLE', 'BOTTOM'] as const
export type SplitRole = (typeof SPLIT_ROLES)[number]
/** What the teams take from each other, by Riot's names. `horde` are the grubs, and of `tower` only the first one counts. */
export const OBJECTIVES = ['dragon', 'horde', 'riftHerald', 'tower', 'baron'] as const
export type Objective = (typeof OBJECTIVES)[number]
/** What one of both teams gets first. `champion` is the first kill. */
export const DECIDERS = ['tower', 'baron', 'dragon', 'champion'] as const
export type Decider = (typeof DECIDERS)[number]
type Counted = Objective | Decider

/** A place in a stored game, with the account that is known to have played there. */
export interface Seat extends Score {
  /** Of this player in this game, as GAME-001 opens it. */
  id: string
  accountId: string | null
  role: Role | null
  championId: number
}
/** Null is always: Riot, or whoever passed the game on, did not say it. */
export interface PlayerOfSide {
  role: Role | null
  championId: number
  kills: number
  vision: number
  /** At 15 minutes. */
  gold: number | null
  damage: number | null
  turrets: number | null
  /** Turrets taken alone late in the game. */
  alone: number | null
}
export interface SideOfGame<Player extends PlayerOfSide = PlayerOfSide> {
  win: boolean
  players: Player[]
  objectives: Record<Counted, { taken: number; first: boolean }> | null
  /** Each champion once. Empty: nobody banned, or nobody knows. */
  bans: number[]
}
/** One tournament game of a team, seen from this team. */
export interface TournamentGame<Player extends PlayerOfSide = PlayerOfSide> {
  riotId: string
  startedAt: number
  seconds: number
  side: 'blue' | 'red'
  us: SideOfGame<Player>
  them: SideOfGame<Player>
  /** `open`: Riot was not asked for the minutes so far. `gone`: it has none. */
  minutes: 'stored' | 'open' | 'gone'
}

/** A player of a team, by whom a game of it can be opened. */
export interface Opener {
  id: string
  name: string
  me: boolean
  accountIds: string[]
}
/** From whom a game is opened. spec: SCOUT-063.S4 */
export interface GameEntry {
  /** Of the player in this game. */
  id: string
  championId: number
  /** In the same role. Null: nobody, or nobody knows. */
  enemyId: number | null
  score: Score
  /** Null: the player of the app, with the own accounts. */
  player: { id: string; name: string } | null
}
/** One tournament game of a team in the list. spec: SCOUT-063 */
export interface GameLine {
  startedAt: number
  seconds: number
  win: boolean
  /** Champions from top to support, those without a role at the end. */
  us: number[]
  them: number[]
  kills: { us: number; them: number }
  /** In gold at 15 minutes. Null: not known. */
  lead: number | null
  from: GameEntry
}
/** The games of a match that came from Riot and are stored here, the newest first. spec: MATCH-014 */
export interface MatchGames {
  games: { number: number; from: GameEntry }[]
  champions: Champion[]
}

export interface Tally {
  games: number
  won: number
}
export interface LaneRecord {
  lane: Lane
  ahead: number
  even: number
  behind: number
  /** On average. Null without a game. */
  gold: number | null
}
export interface ObjectiveShare {
  objective: Objective
  taken: number
  /** Of both teams. */
  all: number
}
export interface Deciding {
  what: Decider
  with: Tally
  without: Tally
}
export interface ChampionGames extends Tally {
  championId: number
}
/** How a role takes turrets. */
export interface SplitRow extends Tally {
  role: SplitRole
  /** Percent of the damage of the team to turrets. */
  turrets: number | null
  champions: ChampionGames[]
}
/** `games`: those in which this role was the carry. */
export interface CarryRow extends Tally {
  role: Role
  /** Percent of the damage of the team to champions, over all games. */
  damage: number
  champions: ChampionGames[]
}
export interface TournamentStats extends Tally {
  /** On average. Zero without a game. */
  seconds: number
  /** With gold at 15 minutes. */
  known: number
  lanes: LaneRecord[]
  objectives: ObjectiveShare[]
  at15: { ahead: Tally; even: Tally; behind: Tally }
  length: { short: Tally; middle: Tally; long: Tally }
  sides: { blue: Tally; red: Tally }
  decides: Deciding[]
  picked: ChampionGames[]
  /** `of`: games of which the bans are known. */
  bans: { of: number; champions: { championId: number; games: number }[] }
  against: { of: number; champions: { championId: number; games: number }[] }
  /** On average. A minute: `pace` of both teams, `vision` of one. Null without a game. */
  fights: { kills: number; killsAgainst: number; pace: number; vision: number; visionAgainst: number; champions: number } | null
  /** `of`: games in which this is known. */
  split: { of: number; rows: SplitRow[] }
  /** `any`: games in which somebody was the carry. */
  carry: { of: number; any: number; rows: CarryRow[] }
}

/** How a team plays, in a word for each question. Null: too few games say something about it. spec: SCOUT-055 */
export interface Summary {
  /** Two at most, the best first. Empty: no lane is ahead often enough. */
  lanes: Lane[] | null
  plays: Objective[] | null
  split: { word: 'yes' | 'usual' | 'rarely'; row: SplitRow } | null
  carry: { word: 'yes' | 'some' | 'none'; row: CarryRow } | null
  wins: 'early' | 'scaling' | 'comebacks' | 'open' | null
}

/** What follows for the own team from how the other one plays. spec: SCOUT-057.S3, SCOUT-056.S4, SCOUT-058.S4 */
export interface Advice {
  lanes: Partial<Record<Lane, 'invade' | 'weakest' | 'ours' | 'theirs' | 'both'>>
  objectives: Partial<Record<Objective, 'give' | 'want'>>
  decides: Partial<Record<Decider, 'need' | 'anyway'>>
}

export interface TournamentTeam {
  /** The newest first. spec: SCOUT-063 */
  games: GameLine[]
  id: string
  stats: TournamentStats
  /** Null: too few games. */
  summary: Summary | null
}
/** The part "tournament" of SCR-facts. */
export interface TournamentPage {
  /** In the order in which they were asked for. */
  teams: TournamentTeam[]
  /** Null without the own team, or when one of both has too few games. */
  advice: Advice | null
  /** Names of every champion that is listed. */
  champions: Champion[]
  /** Games of which Riot can be asked for the minutes, and how long that takes. */
  offer: { games: number; ms: number } | null
  loading: { left: number; state: 'loading' | 'waiting' | 'failed'; doneAt: number | null } | null
  hasKey: boolean
}

export const percent = (part: number, all: number) => (all === 0 ? 0 : (100 * part) / all)
const sum = <T>(of: readonly T[], value: (each: T) => number) => of.reduce((all, each) => all + value(each), 0)
const mean = <T>(of: readonly T[], value: (each: T) => number) => sum(of, value) / of.length
const tally = (games: readonly TournamentGame[]): Tally => ({ games: games.length, won: games.filter(({ us }) => us.win).length })
/** Null as soon as one is not known. */
const added = (players: readonly PlayerOfSide[], value: 'gold' | 'damage' | 'turrets') =>
  players.some((player) => player[value] === null) ? null : sum(players, (player) => player[value]!)
const isOften = (part: number, all: number) => all >= ENOUGH && percent(part, all) >= HABIT.often
const isSeldom = (part: number, all: number) => all >= ENOUGH && percent(part, all) <= HABIT.seldom
/** What a page marks. spec: SCOUT-056.S2, SCOUT-057.S2, SCOUT-058.S3 */
export const isHabit = ({ ahead, even, behind }: LaneRecord) => isOften(ahead, ahead + even + behind)
export const isTaken = ({ taken, all }: ObjectiveShare) => isOften(taken, all)
export const isStrong = ({ games, won }: Tally) => games >= PALE && percent(won, games) >= WINS_BY.ahead

/** Ours minus theirs at 15 minutes. Null without the minutes, or when a role is missing or there twice. */
function laneGold({ us, them }: TournamentGame, lane: Lane): number | null {
  const roles = rolesOf(lane)
  const [ours, theirs] = [us, them].map(({ players }) => {
    const here = players.filter(({ role }) => role !== null && roles.includes(role))
    return here.length === roles.length && new Set(here.map(({ role }) => role)).size === roles.length ? added(here, 'gold') : null
  })
  return ours == null || theirs == null ? null : ours - theirs
}
const teamGold = ({ us, them }: TournamentGame): number | null => {
  const [ours, theirs] = [added(us.players, 'gold'), added(them.players, 'gold')]
  return ours === null || theirs === null ? null : ours - theirs
}

function laneOf(games: TournamentGame[], lane: Lane): LaneRecord {
  const gold = games.flatMap((game) => laneGold(game, lane) ?? [])
  const calls = gold.map((each) => leadIn(lane, each))
  const count = (...words: string[]) => calls.filter((call) => words.includes(call)).length
  return { lane, ahead: count('ahead', 'farAhead'), even: count('even'), behind: count('behind', 'farBehind'), gold: gold.length > 0 ? mean(gold, (each) => each) : null }
}

const byRole = <T extends Seat>(seats: readonly T[]) => {
  const place = ({ role }: Seat) => (role === null ? ROLES.length : ROLES.indexOf(role))
  return seats.toSorted((a, b) => place(a) - place(b))
}

/** `role`: the one of the player of the app. Null: nobody of the team is known to have played. spec: SCOUT-063.S4 */
export function entryOf(ours: readonly Seat[], theirs: readonly Seat[], team: readonly Opener[], role: Role | null): GameEntry | null {
  // An account can be entered for two, and mine is mine.
  const people = team.toSorted((a, b) => Number(b.me) - Number(a.me))
  const known = byRole(ours).flatMap((seat) => {
    const player = people.find(({ accountIds }) => seat.accountId !== null && accountIds.includes(seat.accountId))
    return player ? [{ seat, player }] : []
  })
  const from = known.find(({ player }) => player.me) ?? known.find(({ seat }) => role !== null && seat.role === role) ?? known[0]
  if (!from) return null
  const { id, championId, role: played, kills, deaths, assists } = from.seat
  const opponents = theirs.filter((seat) => played !== null && seat.role === played)
  return {
    ...{ id, championId, enemyId: opponents.length === 1 ? opponents[0]!.championId : null, score: { kills, deaths, assists } },
    player: from.player.me ? null : { id: from.player.id, name: from.player.name },
  }
}

/** spec: SCOUT-063 */
export const linesOf = (games: readonly TournamentGame<PlayerOfSide & Seat>[], team: readonly Opener[], role: Role | null): GameLine[] =>
  games.map((game) => {
    const [us, them] = [game.us.players, game.them.players]
    const champions = (players: Seat[]) => byRole(players).map(({ championId }) => championId)
    return {
      ...{ startedAt: game.startedAt, seconds: game.seconds, win: game.us.win, us: champions(us), them: champions(them) },
      kills: { us: sum(us, ({ kills }) => kills), them: sum(them, ({ kills }) => kills) },
      lead: teamGold(game),
      // Without somebody of the team it is not a game of the team.
      from: entryOf(us, them, team, role)!,
    }
  })

/** By champion, the most games first. */
function championsIn(found: { championId: number; win: boolean }[]): ChampionGames[] {
  const counts = new Map<number, ChampionGames>()
  for (const { championId, win } of found) {
    const { games, won } = counts.get(championId) ?? { games: 0, won: 0 }
    counts.set(championId, { championId, games: games + 1, won: won + Number(win) })
  }
  return [...counts.values()].sort((a, b) => b.games - a.games || b.won - a.won || a.championId - b.championId).slice(0, LISTED)
}

/** Without a ban of a team, nobody knows whether there were none or whether they are missing. */
function bansOf(games: TournamentGame[], of: 'us' | 'them'): TournamentStats['bans'] {
  const known = games.filter((game) => game[of].bans.length > 0)
  const found = known.flatMap((game) => game[of].bans.map((championId) => ({ championId, win: false })))
  return { of: known.length, champions: championsIn(found).map(({ championId, games }) => ({ championId, games })) }
}

const onlyOne = (players: PlayerOfSide[], role: Role) => {
  const here = players.filter((player) => player.role === role)
  return here.length === 1 ? here[0]! : null
}

/** spec: SCOUT-060 */
function splitOf(games: TournamentGame[]): TournamentStats['split'] {
  const known = games.filter(({ us }) => us.players.every(({ alone }) => alone !== null))
  const rows = SPLIT_ROLES.map((role): SplitRow => {
    const taken = known.flatMap(({ us }) => {
      const player = onlyOne(us.players, role)
      return player && player.alone! > 0 ? [{ championId: player.championId, win: us.win }] : []
    })
    const shares = known.flatMap(({ us }) => {
      const [player, all] = [onlyOne(us.players, role), added(us.players, 'turrets')]
      return player && all ? [percent(player.turrets!, all)] : []
    })
    return {
      ...{ role, games: taken.length, won: taken.filter(({ win }) => win).length },
      turrets: shares.length > 0 ? mean(shares, (each) => each) : null,
      champions: championsIn(taken),
    }
  })
  return { of: known.length, rows }
}

/** spec: SCOUT-061 */
function carryOf(games: TournamentGame[], isLate: (championId: number) => boolean): TournamentStats['carry'] {
  const known = games.filter(({ us }) => (added(us.players, 'damage') ?? 0) > 0)
  const carries = new Set<TournamentGame>()
  const rows = (Object.keys(USUAL.damage) as Role[]).map((role): CarryRow => {
    const played = known.flatMap((game) => {
      const { players, win } = game.us
      const player = onlyOne(players, role)
      return player ? [{ game, championId: player.championId, win, share: percent(player.damage!, added(players, 'damage')!) }] : []
    })
    const carried = played.filter(({ championId, share }) => isLate(championId) || share >= USUAL.damage[role] + CARRY.above)
    for (const { game } of carried) carries.add(game)
    return {
      ...{ role, games: carried.length, won: carried.filter(({ win }) => win).length },
      damage: played.length > 0 ? mean(played, ({ share }) => share) : 0,
      champions: championsIn(carried),
    }
  })
  return { of: known.length, any: carries.size, rows }
}

/** `isLate`: the champion has the label "hypercarry". spec: SCOUT-056 to SCOUT-061 */
export function statsOf(games: TournamentGame[], isLate: (championId: number) => boolean): TournamentStats {
  const leads = games.flatMap((game) => {
    const gold = teamGold(game)
    return gold === null ? [] : [{ game, gold }]
  })
  const where = (test: (gold: number) => boolean) => tally(leads.filter(({ gold }) => test(gold)).map(({ game }) => game))
  const lasting = (test: (seconds: number) => boolean) => tally(games.filter(({ seconds }) => test(seconds)))
  const told = games.filter(({ us, them }) => us.objectives !== null && them.objectives !== null)
  return {
    ...tally(games),
    seconds: games.length > 0 ? mean(games, ({ seconds }) => seconds) : 0,
    known: leads.length,
    lanes: LANES.map((lane) => laneOf(games, lane)),
    objectives: OBJECTIVES.map((objective): ObjectiveShare => {
      const taken = (of: 'us' | 'them') =>
        sum(told, (game) => (objective === 'tower' ? Number(game[of].objectives![objective].first) : game[of].objectives![objective].taken))
      return { objective, taken: taken('us'), all: taken('us') + taken('them') }
    }),
    at15: { ahead: where((gold) => gold >= TEAM_LEAD), even: where((gold) => Math.abs(gold) < TEAM_LEAD), behind: where((gold) => gold <= -TEAM_LEAD) },
    length: {
      short: lasting((seconds) => seconds < LENGTH.short),
      middle: lasting((seconds) => seconds >= LENGTH.short && seconds < LENGTH.long),
      long: lasting((seconds) => seconds >= LENGTH.long),
    },
    sides: { blue: tally(games.filter(({ side }) => side === 'blue')), red: tally(games.filter(({ side }) => side === 'red')) },
    decides: DECIDERS.map((what): Deciding => {
      const got = (wanted: boolean) => tally(told.filter(({ us }) => us.objectives![what].first === wanted))
      return { what, with: got(true), without: got(false) }
    }),
    picked: championsIn(games.flatMap(({ us }) => us.players.map(({ championId }) => ({ championId, win: us.win })))),
    bans: bansOf(games, 'us'),
    against: bansOf(games, 'them'),
    fights:
      games.length === 0
        ? null
        : {
            kills: mean(games, ({ us }) => sum(us.players, ({ kills }) => kills)),
            killsAgainst: mean(games, ({ them }) => sum(them.players, ({ kills }) => kills)),
            pace: mean(games, ({ us, them, seconds }) => (60 * sum([...us.players, ...them.players], ({ kills }) => kills)) / seconds),
            vision: mean(games, ({ us, seconds }) => (60 * sum(us.players, ({ vision }) => vision)) / seconds),
            visionAgainst: mean(games, ({ them, seconds }) => (60 * sum(them.players, ({ vision }) => vision)) / seconds),
            champions: new Set(games.flatMap(({ us }) => us.players.map(({ championId }) => championId))).size,
          },
    split: splitOf(games),
    carry: carryOf(games, isLate),
  }
}

const most = <T>(of: readonly T[], value: (each: T) => number): T => of.reduce((best, each) => (value(each) > value(best) ? each : best))

/** How far a role is above what is usual, in percentage points. Both signs are needed for "yes". */
function splitWord({ of, rows }: TournamentStats['split']): Summary['split'] {
  if (of < ENOUGH) return null
  const above = ({ role, games }: SplitRow) => percent(games, of) - USUAL.alone[role]
  const clear = rows.filter((row) => above(row) >= SPLIT.alone && row.turrets !== null && row.turrets >= USUAL.turrets[row.role] + SPLIT.turrets)
  const row = most(clear.length > 0 ? clear : rows, above)
  if (clear.length > 0) return { word: 'yes', row }
  // Nobody comes near what is usual: then the one who did it most often says how rarely that is.
  return above(row) >= -SPLIT.alone ? { word: 'usual', row } : { word: 'rarely', row: most(rows, ({ games }) => games) }
}

function carryWord({ of, rows }: TournamentStats['carry']): Summary['carry'] {
  if (of < ENOUGH) return null
  const row = most(rows, ({ games }) => games)
  const share = percent(row.games, of)
  if (share > CARRY.seldom) return { word: share >= CARRY.often ? 'yes' : 'some', row }
  // Nobody stands out: then the one who is the most above the usual share says how far that is.
  return { word: 'none', row: most(rows, ({ role, damage }) => damage - USUAL.damage[role]) }
}

function winsBy({ at15, length, known }: TournamentStats): Summary['wins'] {
  const isSaying = (...some: Tally[]) => some.every(({ games }) => games >= WINS_BY.games)
  const share = ({ games, won }: Tally) => percent(won, games)
  const { short, long } = length
  if (isSaying(short, long) && share(long) - share(short) >= WINS_BY.gap) return 'scaling'
  const { ahead, behind } = at15
  if (known < ENOUGH) return null
  if (behind.games >= ENOUGH && share(behind) >= WINS_BY.comeback) return 'comebacks'
  if (isSaying(ahead, behind) && share(ahead) >= WINS_BY.ahead && share(behind) <= WINS_BY.behind) return 'early'
  return 'open'
}

/** What they get most often, or else which of drakes and grubs they clearly prefer. Null: too little is known. */
function playsFor({ objectives }: TournamentStats): Objective[] | null {
  const [drakes, grubs, herald] = (['dragon', 'horde', 'riftHerald'] as const).map((name) => objectives.find(({ objective }) => objective === name)!) as [ObjectiveShare, ObjectiveShare, ObjectiveShare]
  const share = ({ taken, all }: ObjectiveShare) => percent(taken, all)
  const two = [drakes, grubs, herald].filter(isTaken).toSorted((a, b) => share(b) - share(a)).slice(0, 2)
  if (two.length > 0) return two.map(({ objective }) => objective)
  if (drakes.all < ENOUGH || grubs.all < ENOUGH) return drakes.all < ENOUGH && grubs.all < ENOUGH ? null : []
  const ahead = share(drakes) - share(grubs)
  const more = ahead > 0 ? drakes : grubs
  return Math.abs(ahead) >= HABIT.over && share(more) >= 50 ? [more.objective] : []
}

/** spec: SCOUT-055 */
export function summaryOf(stats: TournamentStats): Summary | null {
  if (stats.games < ENOUGH) return null
  const { lanes, split, carry, known } = stats
  const share = ({ ahead, even, behind }: LaneRecord) => percent(ahead, ahead + even + behind)
  return {
    lanes: known < ENOUGH ? null : lanes.filter(isHabit).toSorted((a, b) => share(b) - share(a)).slice(0, 2).map(({ lane }) => lane),
    plays: playsFor(stats),
    split: splitWord(split),
    carry: carryWord(carry),
    wins: winsBy(stats),
  }
}

/** Only what is clear on both sides. spec: SCOUT-056.S4, SCOUT-057.S3, SCOUT-058.S4 */
export function adviceFor(us: TournamentStats, them: TournamentStats): Advice | null {
  if (us.games < ENOUGH || them.games < ENOUGH) return null
  const advice: Advice = { lanes: {}, objectives: {}, decides: {} }
  for (const [i, ours] of us.lanes.entries()) {
    const theirs = them.lanes[i]!
    const all = theirs.ahead + theirs.even + theirs.behind
    if (all < ENOUGH) continue
    const [we, they] = [isHabit(ours), isHabit(theirs)]
    if (we && they) advice.lanes[ours.lane] = 'both'
    else if (they) advice.lanes[ours.lane] = 'theirs'
    else if (we) advice.lanes[ours.lane] = ours.lane === 'JUNGLE' ? 'invade' : isOften(theirs.behind, all) ? 'weakest' : 'ours'
  }
  for (const { objective, taken, all } of them.objectives) {
    if (isOften(taken, all)) advice.objectives[objective] = 'want'
    else if (isSeldom(taken, all)) advice.objectives[objective] = 'give'
  }
  for (const { what, with: got, without } of them.decides) {
    const share = percent(without.won, without.games)
    if (without.games >= PALE && got.games >= WINS_BY.games && share <= DECIDES.without && percent(got.won, got.games) >= DECIDES.with) advice.decides[what] = 'need'
    else if (without.games >= ENOUGH && share >= DECIDES.anyway) advice.decides[what] = 'anyway'
  }
  return advice
}
