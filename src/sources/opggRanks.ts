// What OP.GG's interface says about the past ranks of a player. spec: STAT-030
import { z } from 'zod'
import { DIVISIONS, rankValue, TIERS } from '../core/rank'
import type { PastPeak, PastRank } from '../core/seen'
import type { Rank } from '../core/types'
import { parseJson, SourceError } from './http'

/** Its numbers of the seasons. One that is not here is left out, never guessed. In 2023 and 2024 a year had splits. */
const YEARS: Record<number, number> = {
  ...{ 33: 2026, 31: 2025, 29: 2024, 27: 2024, 25: 2024, 23: 2023, 21: 2023, 19: 2022, 17: 2021, 15: 2020, 13: 2019 },
  ...{ 11: 2018, 7: 2017, 6: 2016, 5: 2015, 4: 2014, 3: 2013 },
}

/** Only these are asked for. */
export const PAST_FIELDS = [
  'data.summoner.previous_seasons[].season_id',
  'data.summoner.previous_seasons[].tier_info.{division,lp,tier}',
  ...['data.summoner.previous_season_tiers[]', 'data.summoner.current_season_high_tiers'].flatMap((season) => [
    `${season}.season_id`,
    `${season}.rank_entries[].game_type`,
    `${season}.rank_entries[].high_rank_info.{created_at,division,lp,tier}`,
  ]),
]

const id = z.number().int()
/** Years ago OP.GG did not keep the division and the points. */
const rank = z.object({
  tier: z.enum(TIERS as [string, ...string[]]).nullable(),
  division: z.number().int().min(1).max(4).nullable(),
  lp: z.number().int().nonnegative().nullable(),
})
const high = rank.extend({ created_at: z.string().nullable() })
const season = z.object({ season_id: id, rank_entries: z.array(z.object({ game_type: z.string(), high_rank_info: high.nullish() })) })
const profile = z.object({
  data: z.object({
    summoner: z.object({
      previous_seasons: z.array(z.object({ season_id: id, tier_info: rank.nullish() })),
      previous_season_tiers: z.array(season),
      current_season_high_tiers: season.nullable(),
    }),
  }),
})

const toRank = (info: z.infer<typeof rank> | null | undefined): Rank | null =>
  info?.tier ? { tier: info.tier, division: DIVISIONS[4 - (info.division ?? 0)] ?? '', points: info.lp ?? 0 } : null

function toPeak(info: z.infer<typeof high> | null | undefined): PastPeak | null {
  const found = toRank(info)
  const at = Date.parse(info?.created_at ?? '')
  return found && { ...found, at: Number.isNaN(at) ? null : at }
}

/** Solo queue only, one for each year of which something is known, the newest first. */
export function readPastRanks(text: string): PastRank[] {
  const answer = profile.safeParse(readParts(text))
  if (!answer.success) throw new SourceError('unexpected')
  const { previous_seasons, previous_season_tiers, current_season_high_tiers } = answer.data.data.summoner
  const seasons = [...previous_season_tiers, ...(current_season_high_tiers ? [current_season_high_tiers] : [])]
  const years = [...new Set(Object.values(YEARS))].sort((a, b) => b - a)
  return years.flatMap((year): PastRank[] => {
    const ofYear = (each: { season_id: number }) => YEARS[each.season_id] === year
    // spec: STAT-030.S2 — the end of the last split, and the highest known one of the whole year.
    const splits = previous_seasons.filter(ofYear).toSorted((a, b) => b.season_id - a.season_id)
    const [end = null, ...ends] = splits.flatMap(({ tier_info }) => toRank(tier_info) ?? [])
    const solo = seasons.filter(ofYear).flatMap(({ rank_entries }) => rank_entries.filter(({ game_type }) => game_type === 'SOLORANKED'))
    const peaks = [...solo.flatMap(({ high_rank_info }) => toPeak(high_rank_info) ?? []), ...ends.map((rank) => ({ ...rank, at: null }))]
    const peak = peaks.toSorted((a, b) => rankValue(b) - rankValue(a))[0] ?? null
    return end || peak ? [{ year, end, peak }] : []
  })
}

/** No real answer goes this deep. */
const DEEPEST = 20

/**
 * These answers are no JSON. They first name the fields of their parts ("class TierInfo: tier,division,lp") and then
 * list the values: PreviousSeason(31,TierInfo("GOLD",2,40)). Parts with other fields have other names, so every value
 * finds its field. Anything else is an unknown form.
 */
export function readParts(text: string): unknown {
  const fields = new Map([...text.matchAll(/^class (\w+): ([\w,]+)$/gm)].map(([, name, list]) => [name!, list!.split(',')]))
  const token = /\s*(?:("(?:[^"\\]|\\.)*")|(-?\d+(?:\.\d+)?)|(null|true|false)\b|([A-Za-z_]\w*)\(|([[\]),]))/y
  token.lastIndex = Math.max(0, text.search(/^(?!class )\S/m))
  function next(): RegExpExecArray {
    const found = token.exec(text)
    if (!found) throw new SourceError('unexpected')
    return found
  }
  function value([, quoted, number, word, name, sign]: RegExpExecArray, depth: number): unknown {
    const simple = quoted ?? number ?? word
    if (simple !== undefined) return parseJson(simple)
    if (depth === 0 || (name === undefined && sign !== '[')) throw new SourceError('unexpected')
    const inside = until(name === undefined ? ']' : ')', depth - 1)
    if (name === undefined) return inside
    const names = fields.get(name)
    if (names?.length !== inside.length) throw new SourceError('unexpected')
    return Object.fromEntries(names.map((field, index) => [field, inside[index]]))
  }
  function until(end: string, depth: number): unknown[] {
    const values: unknown[] = []
    for (let found = next(); found[5] !== end; found = next()) {
      if (values.length > 0) {
        if (found[5] !== ',') throw new SourceError('unexpected')
        found = next()
      }
      values.push(value(found, depth))
    }
    return values
  }
  return value(next(), DEEPEST)
}
