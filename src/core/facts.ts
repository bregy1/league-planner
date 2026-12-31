// What stands out about both teams before a match. spec: DRAFT-008
import type { DraftAdvice } from './advice'
import { round, type ComparePlayer } from './compare'
import { bestAnswer, CLEAR_LANE, firstPicks, goodAnswers, isHopeless, knownOurs, leftOfThem, PAIR_IDS, PAIRS, pulled, sharedGames, type Fact, type FactKind, type PairId, type PlayedPair, type Playing } from './draft'
import type { Role } from './match'
import { FEW, type Game } from './stats'
import { FEW_IN_ROLE, type Ban, type Lane, type TheirChampion } from './team'
import type { Champion } from './types'

const DAY = 24 * 60 * 60 * 1000
/** The limits of the table of DRAFT-008. */
const HALF = 0.5
const BEFORE_NEW = 20
const MUCH = 0.3
const DUO = { days: 30, games: FEW, most: 2 }
const DEPENDS = 0.35
const PRACTISED = 0.55
/** `ahead`: points above the own average, after few games were pulled towards it. ADR-0010 */
const STRONG = { games: 20, pull: 100, ahead: 5 }
const AWAY = 21
const WIDE = { champions: 6, share: 0.3 }
const LATEST = { games: 10, same: 8, days: 14 }
const SAFE = 3
const BENCH = 20
const LENGTH = { seconds: 25 * 60, games: 20 }

/** The higher, the more useful for the draft. */
const USEFUL: Record<FactKind, number> = {
  ...{ one: 100, unknown: 90, fresh: 88, offRole: 86, noAnswer: 84, duo: 80, lose: 76, practised: 72, strong: 70, away: 68 },
  ...{ wide: 66, lost: 64, won: 63, safe: 60, shared: 58, bench: 55, early: 50, late: 49 },
}

/** In the order in which they are shown, the last two for the own team alone. spec: DRAFT-008.S8, DRAFT-008.S9 */
export const FACT_QUESTIONS = ['ban', 'weak', 'watch', 'surprise', 'count', 'practise'] as const
export type FactQuestion = (typeof FACT_QUESTIONS)[number]
const QUESTION_OF: Partial<Record<FactKind, FactQuestion>> = {
  ...({ one: 'ban', noAnswer: 'ban', strong: 'ban', safe: 'ban', shared: 'ban', away: 'weak', lost: 'weak' } as const),
  ...({ duo: 'watch', lose: 'watch', wide: 'watch', won: 'watch', early: 'watch', late: 'watch' } as const),
  ...({ fresh: 'surprise', unknown: 'surprise', offRole: 'surprise', bench: 'surprise' } as const),
}
const QUESTION_ALONE: Partial<Record<FactKind, FactQuestion>> = { practised: 'count', safe: 'count', lose: 'practise' }
const PER_QUESTION = 5

export interface FactInput {
  lanes: Lane[]
  bans: Ban[]
  playing: Playing[]
  /** The other players of the enemy: substitutes, and those whose role is not known yet. */
  bench: { role: Role | null; player: ComparePlayer }[]
  pairs: Record<PairId, PlayedPair[]>
  /** Before any ban or pick: the facts are about the match, not about one game (DRAFT-008.S5). */
  advice: Pick<DraftAdvice, 'picks' | 'places' | 'risk'>
  now: number
}

/** The champion played most in these games. */
function mostPlayed(games: Game[]): { champion: Champion; games: number } | null {
  const counts = new Map<number, { champion: Champion; games: number }>()
  for (const { champion } of games) counts.set(champion.id, { champion, games: (counts.get(champion.id)?.games ?? 0) + 1 })
  return [...counts.values()].sort((a, b) => b.games - a.games || a.champion.name.localeCompare(b.champion.name))[0] ?? null
}

const winRateOf = (games: Game[]) => games.filter(({ win }) => win).length / games.length

/** spec: DRAFT-008.S1 — the most useful first. */
export function factsOf({ lanes, bans, playing, bench, pairs, advice, now }: FactInput): Fact[] {
  const found: { fact: Fact; weight: number }[] = []
  type Rest = Partial<Pick<Fact, 'champions' | 'roles' | 'shares' | 'numbers' | 'means' | 'ours'>>
  /** `weight` decides between two of the same kind. */
  function add(kind: FactKind, about: Fact['about'], face: Champion | null, players: Fact['players'], who: Fact['who'], rest: Rest, weight: number) {
    found.push({ fact: { kind, about, face, players, who, champions: [], roles: [], shares: [], numbers: [], means: null, ours: [], ...rest }, weight })
  }
  /** What we have against a champion, for the second sentence. */
  function answersTo(use: TheirChampion): Pick<Fact, 'means' | 'ours'> {
    const good = goodAnswers(use).slice(0, 2)
    return good.length > 0 ? { means: 'answer', ours: good.map(({ champion }) => champion) } : { means: 'none', ours: [] }
  }
  /** All their games are known. */
  const isComplete = ({ loading, lookedAt, accounts }: ComparePlayer) => lookedAt !== null && !loading && !accounts.some(({ notFound }) => notFound)
  function hardlyKnown(player: ComparePlayer, role: Role | null, who: Fact['who'], face: Champion | null) {
    const { name, games } = player
    if (isComplete(player) && games.length < FEW_IN_ROLE) add('unknown', 'them', face, [{ name, role }], who, { numbers: [games.length] }, -games.length)
  }
  /** Where a click leads (DRAFT-008.S3). */
  const whose = (side: 'them' | 'us', role: Role, champion: Champion | null, substitute?: string): Fact['who'] => {
    const lane = lanes.find((each) => each.role === role)
    const player = substitute === undefined ? lane?.[side] : lane?.choice[side].find(({ id }) => id === substitute)
    return player ? { side, role, player: player.id, champion: champion?.id ?? null } : null
  }
  /** Known and wanted: what a sentence can name as ours. spec: POOL-012.S6 */
  const wantedOurs = (lane: Lane) => knownOurs(lane).filter(({ held }) => !held)
  const isHeld = (role: Role, { id }: Champion) => lanes.find((lane) => lane.role === role)?.ours.some(({ champion, held }) => champion.id === id && held) ?? false
  const recent = (games: Game[], days: number) => games.filter(({ startedAt }) => startedAt >= now - days * DAY)

  const picks = firstPicks(advice, { lanes })
  for (const lane of lanes) {
    const { role, them, us } = lane
    const player = playing.find((each) => each.role === role)?.them
    if (!them || !player) continue
    const { name } = them
    const complete = isComplete(player)
    const uses = leftOfThem(lane)
    const known = uses.filter(({ few }) => !few)
    const their = [{ name, role }]
    const [top] = uses
    const face = top?.champion ?? mostPlayed(player.games)?.champion ?? null

    if (top && !them.few && top.share >= HALF) {
      const ban = bans.find(({ champion, roles }) => champion.id === top.champion.id && roles.includes(role))
      // The page Draft says the same about it. spec: DRAFT-008.S7
      const means = ban && (ban.verdict === 'worth' ? ('ban' as const) : ('maybeBan' as const))
      const rest = { champions: [top.champion], shares: [top.share] }
      add('one', 'them', top.champion, their, whose('them', role, top.champion), { ...rest, ...(means ? { means } : answersTo(top)) }, top.share + (means === 'ban' ? 1 : 0))
    }
    hardlyKnown(player, role, whose('them', role, face), face)
    if (complete && them.few && player.games.length >= FEW_IN_ROLE) {
      const elsewhere = new Map<Role, Game[]>()
      for (const game of player.games) if (game.role && game.role !== role) elsewhere.set(game.role, [...(elsewhere.get(game.role) ?? []), game])
      const [most] = [...elsewhere].sort((a, b) => b[1].length - a[1].length)
      if (most && most[1].length > them.gamesInRole) {
        const { champion } = mostPlayed(most[1])!
        add('offRole', 'them', champion, their, whose('them', role, champion), { champions: [champion], roles: [role, most[0]], numbers: [them.gamesInRole, player.games.length] }, -them.gamesInRole)
      }
    }
    const older = them.gamesInRole - recent(player.games.filter((game) => game.role === role), 14).length
    const fresh = uses.filter(({ isNew }) => isNew && older >= BEFORE_NEW)
    for (const use of fresh) {
      add('fresh', 'them', use.champion, their, whose('them', role, use.champion), { champions: [use.champion], numbers: [use.last14Days, use.games], ...answersTo(use) }, use.last14Days)
    }
    const lead = ({ wins, games }: TheirChampion) => (100 * wins + STRONG.pull * them.average) / (games + STRONG.pull) - them.average
    const strong = known.find((use) => use.games >= STRONG.games && round(lead(use)) >= STRONG.ahead && use.share < HALF)
    if (strong) {
      const rest = { champions: [strong.champion], shares: [strong.winRate! / 100, them.average / 100], numbers: [strong.games], ...answersTo(strong) }
      add('strong', 'them', strong.champion, their, whose('them', role, strong.champion), rest, strong.share)
    }
    if (us) {
      for (const use of known.filter((each) => each.share >= MUCH && isHopeless(each))) {
        const rest = { champions: [use.champion], shares: [use.share], ours: [bestAnswer(use)!.champion] }
        add('noAnswer', 'both', use.champion, [{ name: us.name, role }, ...their], whose('us', role, rest.ours[0]!), rest, use.share)
      }
    }
    if (known.length >= WIDE.champions && top!.share <= WIDE.share) {
      add('wide', 'them', top!.champion, their, whose('them', role, top!.champion), { roles: [role], shares: [top!.share], numbers: [known.length] }, known.length)
    }
    const last = player.games[0]
    const away = last ? Math.floor((now - last.startedAt) / DAY) : 0
    // Whoever was not asked for lately may have played since.
    if (complete && away >= AWAY && now - player.lookedAt! <= DAY) add('away', 'them', face, their, whose('them', role, face), { numbers: [away] }, away)
    const latest = recent(player.games.slice(0, LATEST.games), LATEST.days)
    for (const kind of ['lost', 'won'] as const) {
      const same = latest.filter(({ win }) => win === (kind === 'won'))
      if (latest.length < LATEST.games || same.length < LATEST.same) continue
      const { champion, games } = mostPlayed(same)!
      add(kind, 'them', champion, their, whose('them', role, champion), { champions: [champion], numbers: [same.length, LATEST.games, games] }, same.length)
    }
    const short = player.games.filter(({ seconds }) => seconds < LENGTH.seconds)
    const long = player.games.filter(({ seconds }) => seconds >= LENGTH.seconds)
    if (Math.min(short.length, long.length) >= LENGTH.games) {
      const [early, late] = [winRateOf(short), winRateOf(long)]
      const error = Math.sqrt((early * (1 - early)) / short.length + (late * (1 - late)) / long.length)
      const apart = Math.abs(early - late)
      // The higher one first.
      if (apart > 2 * error) add(early > late ? 'early' : 'late', 'them', face, their, whose('them', role, face), { shares: [early, late].sort((a, b) => b - a) }, apart)
    }
    const safe = wantedOurs(lane)
      .filter((use) => picks.some((pick) => pick.role === role && pick.champion.id === use.champion.id && pick.value > 0))
      .map((use) => {
        const against = use.against.filter(({ champion }) => uses.some((each) => each.champion.id === champion.id))
        return { use, good: against.filter((pair) => pair.known && pair.matchup! >= CLEAR_LANE).length, of: against.length }
      })
      .filter(({ good, of }) => good >= SAFE && 2 * good >= of)
      .sort((a, b) => b.good / b.of - a.good / a.of || b.use.games - a.use.games)[0]
    if (safe) {
      const { use, good, of } = safe
      add('safe', 'us', use.champion, [{ name: us!.name, role }, ...their], whose('us', role, use.champion), { champions: [use.champion], shares: [use.winRate! / 100], numbers: [good, of, use.games] }, good / of)
    }
  }

  const starters = playing.flatMap(({ role, them }) => (them ? [{ role, them }] : []))
  const duos = starters.flatMap((a, i) =>
    starters.slice(i + 1).flatMap((b) => {
      const games = sharedGames(recent(a.them.games, DUO.days), b.them.games)
      if (games.length < DUO.games) return []
      const [one, two] = [0, 1].map((n) => mostPlayed(games.map((pair) => pair[n]!))!)
      const [who, most] = one!.games >= two!.games ? [a, one!] : [b, two!]
      const players = [a, b].map(({ role, them }) => ({ name: them.name, role }))
      return [{ players, games: games.length, who, most }]
    }),
  )
  for (const { players, games, most, who } of duos.sort((a, b) => b.games - a.games).slice(0, DUO.most)) {
    add('duo', 'them', most.champion, players, whose('them', who.role, most.champion), { champions: [most.champion], numbers: [games, most.games] }, games)
  }

  // spec: DRAFT-006 — the one whose ban would take the most from us.
  const [loss] = advice.risk
  const lost = loss && lanes.find(({ role }) => role === loss.role)?.ours.find(({ champion }) => champion.id === loss.champion.id)
  if (loss && lost && lost.share >= DEPENDS) {
    const { champion, player, role, planB } = loss
    const rest = { champions: [champion], shares: [lost.share], means: planB ? ('planB' as const) : ('none' as const), ours: planB ? [planB] : [] }
    add('lose', 'us', champion, [{ name: player.name, role }], whose('us', role, champion), rest, lost.share)
  }

  const practised = PAIR_IDS.flatMap((id) => pairs[id].map((pair) => ({ id, ...pair })))
    .filter(({ id, champions, games, wins }) => games >= FEW && wins / games >= PRACTISED && !PAIRS[id].some((role, i) => isHeld(role, champions[i]!)))
    .sort((a, b) => pulled(b) - pulled(a))[0]
  if (practised) {
    const { id, champions, games, wins } = practised
    const players = PAIRS[id].map((role) => ({ name: playing.find((each) => each.role === role)!.us!.name, role }))
    add('practised', 'us', champions[0], players, whose('us', PAIRS[id][0], champions[0]), { champions, numbers: [wins, games] }, 0)
  }

  const ours = new Set(lanes.flatMap((lane) => wantedOurs(lane).map(({ champion }) => champion.id)))
  const both = new Map<number, { champion: Champion; games: number }>()
  for (const { champion, games, few } of lanes.flatMap(leftOfThem)) {
    if (!few && ours.has(champion.id)) both.set(champion.id, { champion, games: games + (both.get(champion.id)?.games ?? 0) })
  }
  if (both.size > 0) {
    const champions = [...both.values()].sort((a, b) => b.games - a.games).map(({ champion }) => champion)
    add('shared', 'both', champions[0]!, [], null, { champions: champions.slice(0, 4), numbers: [champions.length] }, 0)
  }

  for (const { role, player } of bench) {
    const usual = mostPlayed(player.games)?.champion ?? null
    hardlyKnown(player, role, role && whose('them', role, usual, player.id), usual)
    if (role === null) continue
    const inRole = player.games.filter((game) => game.role === role)
    if (inRole.length < BENCH) continue
    const first = mostPlayed(inRole)!
    const second = mostPlayed(inRole.filter(({ champion }) => champion.id !== first.champion.id))
    const two = second ? [first, second] : [first]
    const share = two.reduce((sum, { games }) => sum + games, 0) / inRole.length
    const instead = playing.find((each) => each.role === role)?.them
    const players = [{ name: player.name, role }, ...(instead ? [{ name: instead.name, role }] : [])]
    add('bench', 'them', first.champion, players, whose('them', role, first.champion, player.id), { champions: two.map(({ champion }) => champion), roles: [role], shares: [share] }, share)
  }

  return found.sort((a, b) => USEFUL[b.fact.kind] - USEFUL[a.fact.kind] || b.weight - a.weight).map(({ fact }) => fact)
}

/** Of two players with one champion, the one that is worth a ban comes first, then the higher share. spec: DRAFT-008.S1 */
const ofOne = ({ kind, means, shares }: Fact) => (kind === 'one' ? shares[0]! + Number(means === 'ban') : 0)

/** The first ones, but everybody gets a turn: else one of two enemy teams could fill a question alone. spec: DRAFT-008.S8 */
function inTurn<T>(sorted: T[], turnOf: (each: T) => 0 | 1 | null): T[] {
  const before = [0, 0]
  const turns = sorted.map((each, place) => {
    const team = turnOf(each)
    // About both of them: it has no turn of its own, and comes only after what is more useful.
    return { each, turn: team === null ? place / 2 : before[team]!++ }
  })
  const first = new Set(turns.toSorted((a, b) => a.turn - b.turn).slice(0, PER_QUESTION).map(({ each }) => each))
  return sorted.filter((each) => first.has(each))
}

/**
 * `facts`: those of `factsOf`, or of two teams after each other. `alone`: only the own team is chosen.
 * `turnOf`: which of two enemies it is about. spec: DRAFT-008.S8, DRAFT-008.S9
 */
export function factsByQuestion<T extends Fact>(facts: T[], alone: boolean, turnOf: (fact: T) => 0 | 1 | null = () => null): { question: FactQuestion; facts: T[] }[] {
  const questionOf = alone ? QUESTION_ALONE : QUESTION_OF
  const sorted = facts.toSorted((a, b) => USEFUL[b.kind] - USEFUL[a.kind] || ofOne(b) - ofOne(a))
  return FACT_QUESTIONS.map((question) => ({ question, facts: inTurn(sorted.filter(({ kind }) => questionOf[kind] === question), turnOf) })).filter(({ facts }) => facts.length > 0)
}
