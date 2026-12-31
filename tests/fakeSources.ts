// A stand-in for OP.GG and Lolalytics with invented numbers. Without a wish, everything is even: 50% everywhere.
// And one for Community Dragon, with what Riot's client says about the champions of the tests.
import { ALL_CHAMPIONS, type Answer } from './fakeRiot'

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
const OPGG_LANES = ['top', 'jungle', 'mid', 'adc', 'support']
const LOLALYTICS_LANES = ['top', 'jungle', 'middle', 'bottom', 'support']

type Site = 'opgg' | 'lolalytics'
export interface SourceRequest {
  site: Site
  /** 0 for the list of all champions. */
  champion: number
  role: string
  /** Everything that was sent. */
  text: string
  headers: Record<string, string>
  at: number
}

const byOpggName = (name: unknown) =>
  ALL_CHAMPIONS.find((champion) => champion.name.toUpperCase().replace(/['.]/g, '').replace(/[^A-Z]+/g, '_') === name)
const bySlug = (slug: string) => ALL_CHAMPIONS.find(({ id, name }) => (id === 'MonkeyKing' ? name : id).toLowerCase() === slug)

/** Damage, durability and crowd control from 0 to 3, melee or ranged, and the tags. */
/** Those whose damage the stand-in calls magic. The others are physical. */
const MAGIC = [7, 89, 99, 103, 112, 134, 412, 517]
const KITS: Record<number, [number, number, number, 'melee' | 'ranged', string, string]> = {
  266: [3, 3, 2, 'melee', 'Sustained Damage', 'Self Healing'],
  103: [3, 1, 2, 'ranged', 'Mobile', 'Burst'],
  122: [3, 2, 2, 'melee', 'Duelist', 'Self Healing'],
  62: [2, 2, 2, 'melee', 'Dive', 'AoE'],
  59: [2, 2, 2, 'melee', 'Dive', 'Crowd Control'],
  7: [3, 1, 2, 'ranged', 'Burst', 'Mobile'],
  20: [1, 3, 2, 'melee', 'Initiator', 'Battlecaster'],
  222: [3, 1, 2, 'ranged', 'Auto-attack', 'Hypercarry'],
  412: [1, 2, 3, 'ranged', 'Initiator', 'Ally Protection'],
  64: [3, 2, 2, 'melee', 'Mobile', 'Duelist'],
  157: [3, 1, 2, 'melee', 'Duelist', 'Mobile'],
  238: [3, 1, 1, 'melee', 'Burst', 'Mobile'],
  517: [2, 2, 1, 'melee', 'Duelist', 'Battlecaster'],
  112: [3, 1, 2, 'ranged', 'Sustained Damage', 'AoE'],
  99: [3, 1, 2, 'ranged', 'Burst', 'Long Range'],
  134: [3, 1, 2, 'ranged', 'Burst', 'Long Range'],
  89: [1, 3, 3, 'melee', 'Initiator', 'Crowd Control'],
}

/** The same as the app stores it. */
export const kits = () =>
  Object.entries(KITS).map(([id, [damage, durability, crowdControl, attackType, ...tags]]) => ({ championId: Number(id), ...{ damage, durability, crowdControl, tags }, ranged: attackType === 'ranged' }))

/** The one enemy of other roles on every page of Lolalytics: Aatrox. */
const OTHER_ROLES = 266

export function createFakeSources(now: () => number = Date.now) {
  const strengths = new Map<string, { games: number; wins: number }>()
  const pairs = new Map<string, { games: number; value: number }>()
  const synergies = new Map<string, { games: number; wins: number }>()

  const fake = {
    requests: [] as SourceRequest[],
    /** The questions about pairs, which are not among `requests`: they come after all of those. */
    pairRequests: [] as (SourceRequest & { partnerRole: string })[],
    /** What OP.GG says about `champion` in `role` with a partner. Without a wish nobody has a partner. */
    clearSynergies: () => synergies.clear(),
    /** The questions about past ranks, and what OP.GG says about "Name#TAG". It knows nobody else. */
    profileRequests: [] as { player: string; region: string; input: Record<string, unknown>; text: string; headers: Record<string, string>; at: number }[],
    profiles: new Map<string, string>(),
    profileFault: undefined as (() => Partial<Answer> | undefined) | undefined,
    synergy(champion: number, role: string, partner: number, partnerRole: string, winRate: number, games: number) {
      synergies.set(`${role} ${champion} ${partnerRole} ${partner}`, { games, wins: Math.round((games * winRate) / 100) })
    },
    patch: { opgg: '16.24', lolalytics: '16.24' },
    /** Games of every pair without a wish. */
    games: 500,
    /** The pages of Lolalytics say nothing about other roles, as older versions of the app have read them. */
    laneOnly: false,
    /** Answers a request differently, for faults. The status 0 hangs up. */
    fault: undefined as ((request: SourceRequest) => Partial<Answer> | undefined) | undefined,

    /** Win rate in percent and games of a champion over everybody. */
    strength(champion: number, role: string, winRate: number, games = 10_000) {
      strengths.set(`${role} ${champion}`, { games, wins: Math.round((games * winRate) / 100) })
    },
    /**
     * At OP.GG `value` is the win rate in percent, at Lolalytics the points above or below what is expected. Only
     * Lolalytics knows enemies of other roles: those that are wished for, and one that changes nothing.
     */
    pair(site: Site, champion: number, role: string, opponent: number, value: number, games: number, opponentRole = role) {
      pairs.set(`${site} ${role} ${champion} ${opponentRole} ${opponent}`, { games, value })
    },
    /** The questions to Community Dragon, and a different answer to them, for faults. The status 0 hangs up. */
    kitRequests: [] as { champion: number; at: number; headers: Record<string, string> }[],
    kitFault: undefined as ((champion: number) => Partial<Answer> | undefined) | undefined,
    kit(path: string, headers: Record<string, string>): Answer {
      const id = Number(/^\/latest\/plugins\/rcp-be-lol-game-data\/global\/default\/v1\/champions\/(\d+)\.json$/.exec(path)?.[1])
      fake.kitRequests.push({ champion: id, at: now(), headers })
      const kit = KITS[id]
      if (!kit) return { status: 404, body: '', headers: {}, ...fake.kitFault?.(id) }
      const [damage, durability, crowdControl, attackType, championTagPrimary, championTagSecondary] = kit
      const answer = {
        ...{ id, name: 'A champion', tacticalInfo: { style: 1, difficulty: 1, attackType, damageType: MAGIC.includes(id) ? 'kMagic' : 'kPhysical' } },
        ...{ playstyleInfo: { damage, durability, crowdControl, mobility: 1, utility: 1 }, championTagInfo: { championTagPrimary, championTagSecondary } },
      }
      return { status: 200, body: JSON.stringify(answer), headers: { 'content-type': 'application/json' }, ...fake.kitFault?.(id) }
    },
    /** Champions asked for, without the list of all. */
    asked: (site?: Site) => fake.requests.filter((request) => request.champion > 0 && (!site || request.site === site)).map(({ champion }) => champion),

    handle(path: string, method: string, headers: Record<string, string>, body = ''): Answer {
      const page = /^\/lol\/(\w+)\/build\/\?lane=(\w+)$/.exec(path)
      const call = path === '/mcp' && method === 'POST' ? (JSON.parse(body) as { params: { name: string; arguments: Record<string, string> } }).params : undefined
      const role = ROLES[page ? LOLALYTICS_LANES.indexOf(page[2]!) : OPGG_LANES.indexOf(call?.arguments.position ?? '')]
      if (call?.name === 'lol_get_summoner_profile') return profileOf(call.arguments, headers, `${path} ${body}`)
      if (call?.name === 'lol_get_champion_synergies') return synergiesOf(call.arguments, headers, `${path} ${body}`)
      const champion = page ? bySlug(page[1]!) : byOpggName(call?.arguments.my_champion)
      const request: SourceRequest = {
        ...{ site: page ? 'lolalytics' : 'opgg', champion: Number(champion?.key ?? 0), role: role ?? '' },
        ...{ text: `${path} ${body}`, headers, at: now() },
      }
      fake.requests.push(request)
      const answer = page ? pageOf(request) : call ? answerOf(call.name, request, byOpggName(call.arguments.opponent_champion)) : undefined
      return { ...{ status: 404, body: '', headers: {} }, ...answer, ...fake.fault?.(request) }
    },
  }

  function profileOf(input: Record<string, string>, headers: Record<string, string>, text: string): Answer {
    const player = `${input.game_name}#${input.tag_line}`
    fake.profileRequests.push({ player, region: input.region!, input, text, headers, at: now() })
    const found = fake.profiles.get(player)
    const answer = found ? { result: { content: [{ type: 'text', text: found }] } } : { error: { code: -32600, message: 'Summoner not found' } }
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, ...answer })
    return { status: 200, body, headers: { 'content-type': 'application/json' }, ...fake.profileFault?.() }
  }

  /** Like the real answer: the fields first, then the values, the most played partners first and ten at most. */
  function synergiesOf(input: Record<string, string>, headers: Record<string, string>, sent: string): Answer {
    const champion = Number(byOpggName(input.champion)?.key ?? 0)
    const roleOf = (lane: string | undefined) => ROLES[OPGG_LANES.indexOf(lane ?? '')] ?? ''
    const request = { site: 'opgg' as const, champion, role: roleOf(input.my_position), partnerRole: roleOf(input.synergy_position), text: sent, headers, at: now() }
    fake.pairRequests.push(request)
    const start = `${request.role} ${champion} ${request.partnerRole} `
    const rows = [...synergies]
      .filter(([key]) => key.startsWith(start))
      .sort(([, a], [, b]) => b.games - a.games)
      .slice(0, 10)
      .map(([key, { games, wins }]) => `Synergie(${champion},${key.slice(start.length)},"${input.synergy_position!.toUpperCase()}",${games},${wins})`)
    const classes = ['LolGetChampionSynergies: data', 'Data: synergies', 'Synergie: champion_id,synergy_champion_id,synergy_position,play,win']
    const text = rows.length === 0 ? '[]' : `${classes.map((line) => `class ${line}`).join('\n')}\n\nLolGetChampionSynergies(Data([${rows.join()}]))`
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text }] } })
    return { status: 200, body, headers: { 'content-type': 'application/json' }, ...fake.fault?.(request) }
  }

  const opponentsOf = ({ site, champion, role }: SourceRequest, opponentRole = role) =>
    ALL_CHAMPIONS.map(({ key }) => Number(key))
      .filter((id) => id !== champion)
      .map((id) => {
        const inLane = opponentRole === role
        const usual = { games: inLane ? fake.games : Number(id === OTHER_ROLES && !fake.laneOnly), value: site === 'opgg' ? 50 : 0 }
        return { id, ...(pairs.get(`${site} ${role} ${champion} ${opponentRole} ${id}`) ?? usual) }
      })
      .filter(({ games }) => games > 0)

  function answerOf(tool: string, request: SourceRequest, opponent?: object): Partial<Answer> {
    const json = (answer: object) => ({ status: 200, body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...answer }), headers: { 'content-type': 'application/json' } })
    const text = (text: string) => json({ result: { content: [{ type: 'text', text }] } })
    if (tool === 'lol_list_lane_meta_champions') return text(lanesText())
    if (tool !== 'lol_get_lane_matchup_guide') return json({ error: { code: -32601, message: 'Unknown tool' } })
    if (!request.champion || !request.role || !opponent) return json({ error: { code: -32600, message: 'Invalid position or champion specified' } })
    const counters = opponentsOf(request).map(({ id, games, value }) => ({
      ...{ champion_id: id, champion_name: ALL_CHAMPIONS.find(({ key }) => Number(key) === id)!.name },
      ...{ play: games, win: Math.round((games * value) / 100) },
    }))
    const trends = { win: [{ version: fake.patch.opgg, created_at: '2026-12-20' }] }
    return text(JSON.stringify({ data: { summary: { id: request.champion, average_stats: { play: 1 } }, counters, trends } }))
  }

  /** All lanes have the same fields, so OP.GG gives all of them the name of the first. */
  function lanesText() {
    const lists = ROLES.map((role) => {
      const rows = ALL_CHAMPIONS.map(({ key, name }) => ({ name, ...(strengths.get(`${role} ${key}`) ?? { games: 10_000, wins: 5_000 }) }))
      return `[${rows.filter(({ games }) => games > 0).map(({ name, games, wins }) => `Top(${JSON.stringify(name)},${games},${wins})`).join()}]`
    })
    const classes = ['LolListLaneMetaChampions: data', 'Data: positions', `Positions: ${OPGG_LANES.join()}`, 'Top: champion,play,win']
    return `${classes.map((line) => `class ${line}`).join('\n')}\n\nLolListLaneMetaChampions(Data(Positions(${lists.join()})))`
  }

  /** A page like the real one: a flat list of values, in which a text is the position of another value. */
  function pageOf(request: SourceRequest): Partial<Answer> {
    if (!request.champion || !request.role) return { status: 404 }
    const objs: unknown[] = []
    const put = (value: unknown): string => {
      const stored = Array.isArray(value)
        ? value.map(put)
        : typeof value === 'object' && value !== null
          ? Object.fromEntries(Object.entries(value).map(([name, each]) => [name, put(each)]))
          : value
      return (objs.push(stored) - 1).toString(36)
    }
    const lane = LOLALYTICS_LANES[ROLES.indexOf(request.role)]!
    put({
      header: { cid: request.champion, lane, defaultLane: lane, patch: fake.patch.lolalytics },
      enemy_h: ['id', 'wr', 'd1', 'd2', 'pr', 'n'],
      enemy: Object.fromEntries(
        LOLALYTICS_LANES.map((each, i) => [each, opponentsOf(request, ROLES[i]).map(({ id, games, value }) => [id, 50 + value, value, value, 5, games])]),
      ),
    })
    const body = `<!DOCTYPE html><html><body><p>${request.champion}</p><script type="qwik/json">${JSON.stringify({ refs: {}, objs })}</script></body></html>`
    return { status: 200, body, headers: { 'content-type': 'text/html' } }
  }

  return fake
}

export type FakeSources = ReturnType<typeof createFakeSources>

/** OP.GG's number of a season, tier, division (1 is the highest) and points, and for a peak its time. */
type FakeEnd = [season: number, tier: string | null, division: number | null, points: number | null]
type FakePeak = [...FakeEnd, at: string | null]

/** An invented answer about past ranks in the form of the real one, which names the fields first. */
export function opggProfile(ends: FakeEnd[], peaks: FakePeak[] = [], currentPeak?: FakePeak): string {
  const list = (values: unknown[]) => values.map((value) => JSON.stringify(value)).join()
  const seasonOf = ([season, ...rank]: FakePeak) =>
    `PreviousSeasonTier(${season},[RankEntrie("SOLORANKED",HighRankInfo(${list(rank)})),RankEntrie1("FLEXRANKED")])`
  const without = ends.filter(([season]) => !peaks.some((peak) => peak[0] === season))
  const classes = [
    ...['LolGetSummonerProfile: data', 'Data: summoner', 'Summoner: previous_seasons,previous_season_tiers,current_season_high_tiers'],
    ...['PreviousSeason: season_id,tier_info', 'TierInfo: tier,division,lp', 'PreviousSeasonTier: season_id,rank_entries'],
    ...['RankEntrie: game_type,high_rank_info', 'HighRankInfo: tier,division,lp,created_at', 'RankEntrie1: game_type'],
  ]
  const parts = [
    `[${ends.map(([season, ...rank]) => `PreviousSeason(${season},TierInfo(${list(rank)}))`).join()}]`,
    `[${[...peaks.map(seasonOf), ...without.map(([season]) => `PreviousSeasonTier(${season},[RankEntrie1("SOLORANKED"),RankEntrie1("FLEXRANKED")])`)].join()}]`,
    currentPeak ? seasonOf(currentPeak) : 'null',
  ]
  return `${classes.map((line) => `class ${line}`).join('\n')}\n\nLolGetSummonerProfile(Data(Summoner(${parts.join()})))`
}
