import { z } from 'zod'
import { ROLES, type Role } from '../core/match'
import { regionOf, type RegionId } from '../core/regions'
import type { PastRank } from '../core/seen'
import type { ChampionTier } from '../core/strong'
import { getText, parseJson, SourceError, type Fetch, type Request } from './http'
import type { Turn } from './limiter'
import { PAST_FIELDS, readPastRanks } from './opggRanks'

export const OPGG_URL = 'https://mcp-api.op.gg'

/** OP.GG's words for the roles, in the order of ROLES. */
const LANES = ['top', 'jungle', 'mid', 'adc', 'support'] as const
const laneOf = (role: Role) => LANES[ROLES.indexOf(role)]!

const called = z.object({
  result: z.object({ isError: z.boolean().optional(), content: z.array(z.object({ text: z.string() })).min(1) }).optional(),
  error: z.object({ code: z.number() }).optional(),
})
const whole = z.number().int().nonnegative()
const guide = z.object({
  data: z.object({
    summary: z.object({ id: whole }),
    trends: z.object({ win: z.array(z.object({ version: z.string().regex(/^\d+\.\d+$/) })).min(1) }),
    counters: z.array(z.object({ champion_id: whole, play: whole, win: whole })),
  }),
})

/** What a source says about one pair. */
export interface PublicRecord {
  opponentId: number
  games: number
  wins: number
}
export interface LaneRecord {
  role: Role
  /** The name as OP.GG writes it. */
  name: string
  games: number
  wins: number
  /** spec: SYN-012 — null when the answer has no rating of it. */
  rated: Rated | null
}
/** How strong OP.GG calls a champion in a role. */
export type Rated = Pick<ChampionTier, 'tier' | 'rank' | 'rankBefore' | 'pickRate' | 'banRate'>

/** What is asked about every champion of a role. */
const LANE_FIELDS = ['champion', 'play', 'win', 'pick_rate', 'ban_rate', 'tier', 'rank', 'rank_prev_patch']

/** spec: CNTR-012.S4 — more wins than games cannot be true. */
const isPossible = ({ games, wins }: { games: number; wins: number }) => wins <= games

/** "Nunu & Willump" is NUNU_WILLUMP and "Kog'Maw" is KOGMAW. */
export const opggName = (name: string) =>
  name
    .replace(/['.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .toUpperCase()

/** `turn`: the questions come from several places of the app, and never two at once. */
export function createOpgg(fetch: Fetch, program: string, baseUrl = OPGG_URL, turn: Turn = (ask) => ask()) {
  /** spec: ADR-0003 — OP.GG's official interface: one call per request, without a session. */
  async function call(name: string, input: object, { signal }: Request): Promise<string> {
    const send = () =>
      getText(fetch, `${baseUrl}/mcp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'user-agent': program },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: input } }),
        moved: 'unexpected',
        ...(signal && { signal }),
      })
    const asked = turn(send, signal)
    const { body } = await asked.catch((error: unknown) => {
      throw error instanceof SourceError && error.problem === 'notFound' ? new SourceError('unexpected') : error
    })
    // The same answer may come as an event stream.
    const answer = called.safeParse(parseJson(/^data: (.*)$/m.exec(body)?.[1] ?? body))
    if (!answer.success) throw new SourceError('unexpected')
    const { result, error } = answer.data
    // Only this says that OP.GG does not know the champion or the player. An address that is not found means that the interface has moved.
    if (error?.code === -32600) throw new SourceError('notFound')
    if (!result || result.isError) throw new SourceError('unexpected')
    return result.content[0]!.text
  }

  return {
    /** Games, wins and the rating of all champions, for every role. */
    async lanes(request: Request = {}): Promise<{ records: LaneRecord[]; impossible: LaneRecord[] }> {
      const fields = LANES.flatMap((lane) => LANE_FIELDS.map((field) => `data.positions.${lane}[].${field}`))
      const text = await call('lol_list_lane_meta_champions', { position: 'all', desired_output_fields: fields }, request)
      const found = readLanes(text)
      const records = found.filter((record) => isPossible(record) && record.games > 0)
      if (ROLES.some((role) => !records.some((record) => record.role === role))) throw new SourceError('unexpected')
      return { records, impossible: found.filter((record) => !isPossible(record)) }
    },

    /** A champion against its lane opponents. `opponent` only has to be any other champion. */
    async matchups(champion: { id: number; name: string }, role: Role, opponent: string, request: Request = {}) {
      const input = { position: laneOf(role), my_champion: opggName(champion.name), opponent_champion: opggName(opponent) }
      const answer = guide.safeParse(parseJson(await call('lol_get_lane_matchup_guide', input, request)))
      if (!answer.success || answer.data.data.summary.id !== champion.id) throw new SourceError('unexpected')
      const { trends, counters } = answer.data.data
      const found = counters.map(({ champion_id, play, win }): PublicRecord => ({ opponentId: champion_id, games: play, wins: win }))
      const records = found.filter((record) => isPossible(record) && record.games > 0)
      if (records.length === 0) throw new SourceError('unexpected')
      const impossible = found.filter((record) => !isPossible(record)).map(({ opponentId }) => opponentId)
      return { patch: trends.win[0]!.version, records, impossible }
    },

    /** The ten partners a champion plays most with in one other role. spec: SYN-003 */
    async synergies(champion: { id: number; name: string }, role: Role, partnerRole: Role, request: Request = {}) {
      const fields = ['data.synergies[].{champion_id,play,win,synergy_champion_id,synergy_position}']
      const input = { champion: opggName(champion.name), my_position: laneOf(role), synergy_position: laneOf(partnerRole), desired_output_fields: fields }
      const found = readSynergies(await call('lol_get_champion_synergies', input, request))
      if (found.some(({ championId }) => championId !== champion.id)) throw new SourceError('unexpected')
      const records = found.filter((record) => isPossible(record) && record.games > 0).map(({ partnerId, games, wins }) => ({ partnerId, games, wins }))
      const impossible = found.filter((record) => !isPossible(record)).map(({ partnerId }) => partnerId)
      return { records, impossible }
    },

    /** In solo queue. Nothing about the player is sent but the Riot ID and the region. spec: STAT-030.S2 */
    async pastRanks({ name, tag, region }: { name: string; tag: string; region: RegionId }, request: Request = {}): Promise<PastRank[]> {
      const input = { game_name: name, tag_line: tag, region: regionOf(region).name, desired_output_fields: PAST_FIELDS }
      return readPastRanks(await call('lol_get_summoner_profile', input, request))
    },
  }
}

/**
 * This answer is no JSON. It first names the fields of its parts ("class Top: champion,play,win,…") and then lists the
 * values: Positions([Top("Ahri",10,5,…),…],[…]). Parts with the same fields share one name, so only the order of the
 * lists tells the lane. The fields come in an order of their own and not as they were asked for (checked 2026-12-31).
 */
export function readLanes(text: string): LaneRecord[] {
  const fields = /^class Positions: ([\w,]+)$/m.exec(text)?.[1]?.split(',')
  const start = text.indexOf('Positions([')
  if (!fields || start < 0) throw new SourceError('unexpected')
  const lists: string[] = []
  // One list directly after the other. A broken answer ends this at once instead of being searched again and again.
  const list = /\[(?:"(?:[^"\\]|\\.)*"|[^"[\]])*\],?/y
  list.lastIndex = start + 'Positions('.length
  for (let found = list.exec(text); found; found = list.exec(text)) lists.push(found[0])
  if (lists.length !== fields.length) throw new SourceError('unexpected')
  const parts = new Map([...text.slice(0, start).matchAll(/^class (\w+): ([\w,]+)$/gm)].map(([, name, inside]) => [name!, inside!.split(',')]))
  return lists.flatMap((list, index) => {
    const role = ROLES[LANES.indexOf(fields[index] as (typeof LANES)[number])]
    if (!role) return []
    return [...list.matchAll(/\b(\w{1,50})\(((?:"(?:[^"\\]|\\.)*"|[^"()])*)\)/g)].flatMap(([, part, inside]): LaneRecord[] => {
      const values = valuesOf(parts.get(part!) ?? [], inside!)
      const [name, games, wins] = [parseJson(values.champion ?? ''), wholeOf(values.play), wholeOf(values.win)]
      if (typeof name !== 'string' || games === null || wins === null) return []
      return [{ role, name, games, wins, rated: ratedOf(values) }]
    })
  })
}

/** The values of one champion by the names of the fields. */
function valuesOf(fields: string[], inside: string): Partial<Record<string, string>> {
  const values = inside.match(/"(?:[^"\\]|\\.)*"|[^",]+/g) ?? []
  return values.length === fields.length ? Object.fromEntries(fields.map((field, i) => [field, values[i]!])) : {}
}
const wholeOf = (value: string | undefined) => (value !== undefined && /^\d+$/.test(value) ? Number(value) : null)
/** From 0 to 1. */
const shareOf = (value: string | undefined) => (value !== undefined && /^[01](\.\d+)?$/.test(value) && Number(value) <= 1 ? Number(value) : null)

/** The strength in general does not need it, so an answer without a rating is still one. */
function ratedOf({ tier, rank, rank_prev_patch, pick_rate, ban_rate }: Partial<Record<string, string>>): Rated | null {
  const [found, place, pickRate, banRate] = [wholeOf(tier), wholeOf(rank), shareOf(pick_rate), shareOf(ban_rate)]
  if (found === null || place === null || pickRate === null || banRate === null) return null
  // "null" for a champion that was not listed in the patch before.
  return { tier: found, rank: place, rankBefore: wholeOf(rank_prev_patch) || null, pickRate, banRate }
}

/**
 * Like the answer about the lanes: first the names of the fields ("class Synergie: champion_id,…"), then the values,
 * as Synergie(222,412,"SUPPORT",10654,5700). The order of the fields is read from the first part.
 */
export function readSynergies(text: string): { championId: number; partnerId: number; games: number; wins: number }[] {
  // Where nobody plays the combination, the whole answer is an empty list (checked 2026-12-31).
  if (text.trim() === '[]') return []
  const fields = /^class Synergie: ([\w,]+)$/m.exec(text)?.[1]?.split(',')
  const wanted = ['champion_id', 'synergy_champion_id', 'play', 'win'].map((field) => fields?.indexOf(field) ?? -1)
  if (!fields || wanted.includes(-1)) throw new SourceError('unexpected')
  const found = [...text.matchAll(/Synergie\(((?:"(?:[^"\\]|\\.)*"|[^"()])*)\)/g)].map(([, inside]) => {
    const values = inside!.match(/"(?:[^"\\]|\\.)*"|[^",]+/g) ?? []
    const [championId, partnerId, games, wins] = wanted.map((index) => (/^\d+$/.test(values[index] ?? '') ? Number(values[index]) : NaN))
    if (values.length !== fields.length || [championId, partnerId, games, wins].some(Number.isNaN)) throw new SourceError('unexpected')
    return { championId: championId!, partnerId: partnerId!, games: games!, wins: wins! }
  })
  if (found.length === 0) throw new SourceError('unexpected')
  return found
}

export type Opgg = ReturnType<typeof createOpgg>
