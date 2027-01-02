// A stand-in for OP.GG, Lolalytics and metabot.gg with invented numbers. Without a wish, everything is even: 50% everywhere.
// And one for Community Dragon, with what Riot's client says about the champions of the tests.
import { ALL_CHAMPIONS, type Answer } from './fakeRiot'
import { ALPINE_RULES, alpineMatchPage, alpineMatchPath, alpineTeamPage, type FakeAlpineMatch, type FakeAlpineTeam } from './leaguePages'

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
const OPGG_LANES = ['top', 'jungle', 'mid', 'adc', 'support']
const LOLALYTICS_LANES = ['top', 'jungle', 'middle', 'bottom', 'support']
const METABOT_LANES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support']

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

/** By opponent: the games, and how far the opponent is ahead in gold, minions and experience. Null: not known. */
export type Leads = Record<number, [games: number, gold: number | null, cs: number | null, xp: number | null]>

/** The parts of a page of metabot.gg that the app reads, in the form they had on 2026-12-31. The words are its own. */
export function lanePageOf(key: string, role: string, against: Leads, patch = '26.24'): string {
  const number = (value: number | null, digits = 0) => {
    if (value === null) return '—'
    const size = Math.abs(value).toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return `${value > 0 ? '+' : value < 0 ? '−' : ''}${size}`
  }
  const rows = Object.entries(against).map(([id, [games, gold, cs, xp]]) => {
    const { id: opponent, name } = ALL_CHAMPIONS.find((each) => each.key === id)!
    const link = `<a class="x_entity" title="${name}" href="/en/league/champion/${key}/matchups/${opponent}"><img src="/api/image?src=x" alt=""/><span>${name}</span></a>`
    const leads = `<td class="x_num" data-label="Gold @15"><span class="x_good">${number(gold)}</span></td><td class="x_num" data-label="CS @15">${number(cs, 1)}</td><td class="x_num" data-label="XP @15">${number(xp)}</td>`
    return `<tr><td>${link}</td><td class="x_num" data-label="Their win rate"><span>50.0<!-- -->%</span></td>${leads}<td data-label="Verdict"><span class="x_badge">Even</span></td><td class="x_num" data-label="Games">${number(games).slice(1)}</td></tr>`
  })
  const table = (list: string[]) => `<table class="x_table"><thead><tr><th>Opponent</th></tr></thead><tbody>${list.join('')}</tbody></table>`
  const all = Object.values(against).reduce((sum, [games]) => sum + games, 0)
  const facts = { Patch: patch, Lane: METABOT_LANES[ROLES.indexOf(role)]!, Tier: 'Emerald+' }
  return [
    `<!DOCTYPE html><html lang="en"><head><link rel="canonical" href="https://metabot.gg/en/league/champion/${key}/counters"/></head><body>`,
    `<dl class="x_facts">${Object.entries(facts).map(([name, value]) => `<div class="x_fact"><dt class="x_dt">${name}</dt><dd class="x_dd">${value}</dd></div>`).join('')}</dl>`,
    // The best ones are in two tables. A third one has win rates only.
    `<span class="x_kicker">Emerald+ · ${rows.length} lane opponents · ${number(all).slice(1)} games</span>${table(rows.slice(0, 2))}${table(rows)}`,
    `<table><tbody><tr><td><a href="/en/league/champion/Teemo/matchups/${key}">Teemo</a></td><td data-label="Gold @15">+9</td><td data-label="Games">9</td></tr></tbody></table>`,
    '<p class="x_note">Ranked games this patch; gold, CS and XP are the opponent&#x27;s lead at 15:00.</p>',
    '<script>self.push("<tr><td data-label=\\"CS @15\\">+99</td></tr>")</script></body></html>',
  ].join('')
}

/** The one enemy of other roles on every page of Lolalytics: Aatrox. */
const OTHER_ROLES = 266

/** What OP.GG says about a champion in a role besides its games. The rates are in percent. */
export interface FakeRating {
  tier: number
  rank: number
  /** Null: not listed in the patch before. */
  before: number | null
  pick: number
  ban: number
}
const AVERAGE: FakeRating = { tier: 4, rank: 50, before: 50, pick: 3, ban: 1 }

export function createFakeSources(now: () => number = Date.now) {
  const strengths = new Map<string, { games: number; wins: number }>()
  const ratings = new Map<string, FakeRating>()
  const pairs = new Map<string, { games: number; value: number }>()
  const synergies = new Map<string, { games: number; wins: number }>()
  const leads = new Map<number, { role: string; against: Leads }>()

  const fake = {
    requests: [] as SourceRequest[],
    /** The questions about pairs, which are not among `requests`: they come after all of those. */
    pairRequests: [] as (SourceRequest & { partnerRole: string })[],
    /** What OP.GG says about `champion` in `role` with a partner. Without a wish nobody has a partner. */
    clearSynergies: () => synergies.clear(),
    /** The questions about past ranks, and what OP.GG says about "Name#TAG". It knows nobody else. */
    profileRequests: [] as { player: string; region: string; input: Record<string, unknown>; text: string; headers: Record<string, string>; at: number }[],
    profiles: new Map<string, string>(),
    profileFault: undefined as ((player: string) => Partial<Answer> | undefined) | undefined,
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
    /** Without a wish a champion is average, on place 50 now and before. */
    rating(champion: number, role: string, change: Partial<FakeRating>) {
      ratings.set(`${role} ${champion}`, { ...AVERAGE, ...change })
    },
    /** The list of all champions comes without ratings, as if OP.GG had taken them out. */
    unrated: false,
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
    /** The questions to metabot.gg, and a different answer to them, for faults. The status 0 hangs up. */
    laneRequests: [] as { champion: number; text: string; headers: Record<string, string>; at: number }[],
    laneFault: undefined as ((champion: number, body: string) => Partial<Answer> | undefined) | undefined,
    /** As this site calls 16.24. */
    lanePatch: '26.24',
    /** What the page of `champion` says about its opponents. Without a wish it is played in mid, and everybody is even with it. */
    lanes(champion: number, role: string, against: Leads) {
      leads.set(champion, { role, against })
    },
    lanePage(path: string, headers: Record<string, string>): Answer {
      const champion = ALL_CHAMPIONS.find(({ id }) => id === /^\/en\/league\/champion\/(\w+)\/counters$/.exec(path)?.[1])
      const id = Number(champion?.key ?? 0)
      fake.laneRequests.push({ champion: id, text: path, headers, at: now() })
      if (!champion) return { status: 404, body: '', headers: {}, ...fake.laneFault?.(id, '') }
      const { role, against } = leads.get(id) ?? { role: 'MIDDLE', against: Object.fromEntries(ALL_CHAMPIONS.flatMap(({ key }) => (Number(key) === id ? [] : [[key, [500, 0, 0, 0]]]))) }
      const body = lanePageOf(champion.id, role, against, fake.lanePatch)
      return { status: 200, body, headers: { 'content-type': 'text/html' }, ...fake.laneFault?.(id, body) }
    },
    /** The Alpine League: its teams with their matches, what it was asked, and a different answer for faults. The status 0 hangs up. */
    alpine: { teams: [] as FakeAlpineTeam[], matches: [] as FakeAlpineMatch[], rules: ALPINE_RULES as string | null },
    alpineRequests: [] as { path: string; headers: Record<string, string>; at: number }[],
    alpineFault: undefined as ((path: string, body: string) => Partial<Answer> | undefined) | undefined,
    alpinePage(path: string, headers: Record<string, string>): Answer {
      const { teams, matches, rules } = fake.alpine
      fake.alpineRequests.push({ path, headers, at: now() })
      const team = teams.find(({ slug }) => path === `/team/${slug}`)
      const match = matches.find(({ id }) => path === alpineMatchPath(id))
      const body = path === '/robots.txt' ? rules : team ? alpineTeamPage(team, matches.filter(({ sides }) => sides.some((side) => side?.slug === team.slug))) : match ? alpineMatchPage(match) : null
      return { status: body === null ? 404 : 200, body: body ?? '', headers: { 'content-type': 'text/html' }, ...fake.alpineFault?.(path, body ?? '') }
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
    return { status: 200, body, headers: { 'content-type': 'application/json' }, ...fake.profileFault?.(player) }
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

  /** All lanes have the same fields, so OP.GG gives all of them the name of the first. The order of the fields is its own. */
  function lanesText() {
    const ratingOf = (role: string, id: string) => {
      const { tier, rank, before, pick, ban } = ratings.get(`${role} ${id}`) ?? AVERAGE
      return `,${pick / 100},${ban / 100},${tier},${rank},${before ?? 'null'}`
    }
    const lists = ROLES.map((role) => {
      const rows = ALL_CHAMPIONS.map(({ key, name }) => ({ name, rated: fake.unrated ? '' : ratingOf(role, key), ...(strengths.get(`${role} ${key}`) ?? { games: 10_000, wins: 5_000 }) }))
      return `[${rows.filter(({ games }) => games > 0).map(({ name, games, wins, rated }) => `Top(${JSON.stringify(name)},${games},${wins}${rated})`).join()}]`
    })
    const classes = ['LolListLaneMetaChampions: data', 'Data: positions', `Positions: ${OPGG_LANES.join()}`, `Top: champion,play,win${fake.unrated ? '' : ',pick_rate,ban_rate,tier,rank,rank_prev_patch'}`]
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
