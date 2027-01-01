// The accounts in the shared database: who they are, what the newest look at Riot found, and the highest ranks. spec: TEAM-004.S6
import { z } from 'zod'
import { RANK_QUEUES } from '../../core/match'
import { REGION_IDS, type RegionId } from '../../core/regions'
import type { KnownPeak } from '../../core/seen'
import type { FetchedRanks } from '../../core/types'
import type { ChampionPoints } from '../store'
import { codeOf, LATEST, type Sql } from './sql'

export interface RiotName {
  region: RegionId
  name: string
  tag: string
}
/**
 * `later`: how long after the look its rank was read, in milliseconds. A rank is asked for more often than the games are
 * (ACC-019), and the LP of a game need the right moment. Older versions leave it out.
 */
export type LaterRanks = { [Queue in keyof FetchedRanks]: FetchedRanks[Queue] & { later?: number } }
/** What one look at Riot found. */
export interface SharedLook {
  /** How long ago, in milliseconds: every PC has its own clock. */
  age: number
  level: number | null
  icon: number | null
  ranks: LaterRanks
  mastery: ChampionPoints[]
  /** Every ranked match since then is known. 0: all that Riot has. Null: only the newest. */
  listedFrom: number | null
  /** Riot knows nobody by this name. */
  notFound: boolean
}
export interface SharedAccount extends RiotName {
  id: string
  /** How long ago Riot said that this is the name, in milliseconds. Null: somebody typed it. */
  namedAge: number | null
  look: SharedLook | null
  peaks: KnownPeak[]
}

const rank = z.object({ tier: z.string().regex(/^[A-Z]{1,20}$/), division: z.string().max(5), points: z.number().int().min(0).max(100_000) })
const seen = rank.extend({ at: z.number().int().min(0).max(LATEST) })
const queue = z.enum(RANK_QUEUES)
const ranks = z.partialRecord(queue, rank.extend({ games: z.number().int().nonnegative().optional(), later: z.number().int().min(0).max(LATEST).optional() })).nullable().catch(null)
const mastery = z.array(z.tuple([z.number().int().positive(), z.number().int().nonnegative()])).nullable().catch(null)
const peaks = z.array(z.object({ queue, season: z.number().int().min(1).max(200), peak: seen, last: seen.optional() })).nullable().catch(null)
const time = z.number().nonnegative().max(LATEST).nullable().catch(null)
const row = z.object({
  id: z.uuid(),
  region: z.enum(REGION_IDS),
  name: z.string().min(1),
  tag: z.string().min(1),
  ...{ level: z.number().nullable(), icon: z.number().nullable(), ranks, mastery, peaks },
  // One value in another form takes only itself away, not the whole account.
  ...{ age: time, namedAge: time, listedFrom: time, notFound: z.boolean() },
})

const COLUMNS = `id, region, name, tag, level, icon, ranks, mastery, peaks, not_found as "notFound",
  (extract(epoch from now() - looked_at) * 1000)::float8 as age, (extract(epoch from now() - named_at) * 1000)::float8 as "namedAge", (extract(epoch from listed_from) * 1000)::float8 as "listedFrom"`

/** Those with these IDs there, and those with these names. What is not in the expected form is left out. */
export async function findAccounts(sql: Sql, ids: string[], names: RiotName[]): Promise<SharedAccount[]> {
  const rows = await sql.query(
    `select ${COLUMNS} from ltp.account where id = any($1::text::uuid[])
       or (region, lower(name), lower(tag)) in
         (select region, lower(name), lower(tag) from jsonb_to_recordset($2::text::jsonb) as x (region text, name text, tag text))`,
    [`{${ids.join()}}`, JSON.stringify(names)],
  )
  return rows.flatMap((each) => {
    const read = row.safeParse(each)
    if (!read.success) return []
    const { id, region, name, tag, age, namedAge, peaks, ranks, mastery, ...look } = read.data
    const points = mastery?.map(([championId, points]) => ({ championId, points })) ?? []
    return [{ id, region, name, tag, namedAge, peaks: peaks ?? [], look: age === null ? null : { ...look, age, ranks: ranks ?? {}, mastery: points } }]
  })
}

/** Nothing for a name that is there by now. `namedAge`: as above. */
export async function addAccounts(sql: Sql, names: (RiotName & Pick<SharedAccount, 'namedAge'>)[]): Promise<void> {
  await sql.query(
    `insert into ltp.account (region, name, tag, named_at)
     select region, name, tag, now() - "namedAge" * interval '1 millisecond'
     from jsonb_to_recordset($1::text::jsonb) as x (region text, name text, tag text, "namedAge" float8) on conflict do nothing`,
    [JSON.stringify(names)],
  )
}

/** The database takes it only when it is the newest. */
export async function giveLook(sql: Sql, id: string, look: SharedLook): Promise<void> {
  await sql.query(
    `update ltp.account set level = coalesce($2, level), icon = coalesce($3, icon),
       ranks = case when $7 then ranks else $4::text::jsonb end, mastery = case when $7 then mastery else $5::text::jsonb end,
       listed_from = case when $7 then listed_from else to_timestamp($6::float8 / 1000) end, not_found = $7, looked_at = now() - $8::float8 * interval '1 millisecond' where id = $1`,
    [
      ...[id, look.level, look.icon, JSON.stringify(look.ranks)],
      ...[JSON.stringify(look.mastery.map(({ championId, points }) => [championId, points])), look.listedFrom, look.notFound, Math.max(0, look.age)],
    ],
  )
}

/** What Riot calls it, and how long ago it said so. The newest counts. False when another row there has this name already. */
export async function giveName(sql: Sql, id: string, { name, tag }: RiotName, age: number): Promise<boolean> {
  try {
    await sql.query(`update ltp.account set name = $2, tag = $3, named_at = now() - $4::float8 * interval '1 millisecond' where id = $1`, [id, name, tag, Math.max(0, age)])
    return true
  } catch (error) {
    if (codeOf(error) === '23505') return false
    throw error
  }
}

export async function givePeaks(sql: Sql, id: string, all: KnownPeak[]): Promise<void> {
  await sql.query('update ltp.account set peaks = $2::text::jsonb where id = $1', [id, JSON.stringify(all)])
}

/** In bytes, of the whole database. spec: TEAM-009.S1 */
export async function sizeOf(sql: Sql): Promise<number> {
  const [row] = await sql.query<{ size: number }>('select pg_database_size(current_database())::float8 as size')
  return row!.size
}
