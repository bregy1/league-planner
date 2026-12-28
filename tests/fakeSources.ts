// A stand-in for OP.GG and Lolalytics with invented numbers. Without a wish, everything is even: 50% everywhere.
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

/** The one enemy of other roles on every page of Lolalytics: Aatrox. */
const OTHER_ROLES = 266

export function createFakeSources(now: () => number = Date.now) {
  const strengths = new Map<string, { games: number; wins: number }>()
  const pairs = new Map<string, { games: number; value: number }>()

  const fake = {
    requests: [] as SourceRequest[],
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
    /** Champions asked for, without the list of all. */
    asked: (site?: Site) => fake.requests.filter((request) => request.champion > 0 && (!site || request.site === site)).map(({ champion }) => champion),

    handle(path: string, method: string, headers: Record<string, string>, body = ''): Answer {
      const page = /^\/lol\/(\w+)\/build\/\?lane=(\w+)$/.exec(path)
      const call = path === '/mcp' && method === 'POST' ? (JSON.parse(body) as { params: { name: string; arguments: Record<string, string> } }).params : undefined
      const role = ROLES[page ? LOLALYTICS_LANES.indexOf(page[2]!) : OPGG_LANES.indexOf(call?.arguments.position ?? '')]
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
