// What is entered by hand, as it goes to the shared database and comes from there. spec: TEAM-007, TEAM-013.S4
import { z } from 'zod'
import { QUESTIONS } from '../../core/draft'
import { entryId, LOOK_KEY, type Entry, type EntryKind, type EntryValues } from '../../core/entry'
import { FIXTURE_LEAGUES } from '../../core/fixture'
import { MEANING_LENGTH, NAME_LENGTH } from '../../core/labels'
import { ROLES } from '../../core/match'
import { ANSWER_LENGTH, NOTES_LENGTH, TOGETHER } from '../../core/preparation'
import { REGION_IDS } from '../../core/regions'
import { isDay, limitsOf, TEAM_KINDS, TEAM_LIMITS } from '../../core/team'
import { TEAM_CHECKS } from '../../core/teamCheck'
import { GOAL, POOL_STATUSES } from '../../core/types'
import { pageForm, startsAtForm, teamPagesForm } from '../leagues'
import { LATEST, type Sql } from './sql'
import { otherWriter } from './writers'

const id = z.string().min(1).max(100)
const time = z.number().int().min(0).max(LATEST)
const champion = z.number().int().positive()
const role = z.enum(ROLES)
const side = z.enum(['us', 'them'])
const labels = z.array(id).min(1).max(2)
const account = z.object({ region: z.enum(REGION_IDS), name: z.string().min(1).max(32), tag: z.string().min(1).max(16) })

const game = z.object({
  number: z.number().int().min(1).max(100),
  first: side,
  result: z.enum(['won', 'lost']).nullable(),
  log: z.array(z.object({ kind: z.enum(['ban', 'pick']), side, champion: champion.nullable() })).max(20),
  roles: z.record(z.string().regex(/^[1-9]\d{0,6}$/), role),
  blind: role.optional(),
  riotGame: z.string().max(100).optional(),
})

const FORMS: { [Kind in EntryKind]: z.ZodType<EntryValues[Kind]> } = {
  team: z.object({ kind: z.enum(TEAM_KINDS), name: z.string().max(TEAM_LIMITS.name), createdAt: time, captain: id.nullable(), pages: teamPagesForm.optional() }),
  player: z.object({
    ...{ team: id, name: z.string().max(TEAM_LIMITS.name), role: role.nullable(), substitute: z.boolean(), place: z.number().int().min(0).max(10_000) },
    accounts: z.array(account).max(limitsOf('own').accounts),
  }),
  note: z.object({ text: z.string().max(TOGETHER * NOTES_LENGTH), answers: z.partialRecord(z.enum(QUESTIONS), z.string().max(TOGETHER * ANSWER_LENGTH)) }),
  match: z.object({
    ...{ team: id.nullable(), teamName: z.string().max(TEAM_LIMITS.name), date: z.string().refine(isDay), league: z.enum(FIXTURE_LEAGUES) },
    ...{ withDraft: z.boolean(), fearless: z.boolean(), lineup: z.array(id).max(50), riotGames: z.array(z.string().max(100)).max(500) },
    games: z
      .array(game)
      .max(100)
      .refine((games) => new Set(games.map(({ number }) => number)).size === games.length),
    ...{ startsAt: startsAtForm.optional(), page: pageForm.optional() },
  }),
  pool: z.object({
    ...{ status: z.enum(POOL_STATUSES).nullable(), role: role.nullable(), rating: z.number().int().min(1).max(5).nullable() },
    ...{ goal: z.number().int().min(GOAL.least).max(GOAL.most).nullable(), plannedAt: time.nullable() },
  }),
  ownLabel: z.object({ name: z.string().min(1).max(NAME_LENGTH), meaning: z.string().max(MEANING_LENGTH), deleted: z.boolean() }),
  label: z.object({ value: z.enum(['yes', 'no', 'none']) }),
  rule: z.object({ they: labels, we: labels, deleted: z.boolean() }),
  check: z.object({ off: z.boolean(), missing: z.boolean().optional(), at: time.optional(), team: teamPagesForm.shape.alpine }),
  live: z.object({ match: id }),
}
/** The keys that are more than an ID. */
const KEYS: Partial<Record<EntryKind, RegExp>> = { pool: /^[^/]+\/[1-9]\d{0,6}$/, label: /^[1-9]\d{0,6}\/./, check: new RegExp(`^(${[...TEAM_CHECKS, LOOK_KEY].join('|')})$`), live: /^live$/ }
/** As the table wants it. */
const KEY = /^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,199}$/

/** Null when it is not in the expected form. spec: TEAM-013.S4 */
export function readEntry({ kind, key, value }: { kind: string; key: string; value: unknown }): Entry | null {
  if (!Object.hasOwn(FORMS, kind) || !KEY.test(key) || KEYS[kind as EntryKind]?.test(key) === false) return null
  const { success, data } = FORMS[kind as EntryKind].safeParse(value)
  return success ? ({ kind, key, value: data } as Entry) : null
}

/** As it stands in the shared database. */
export type SharedEntry = Entry & {
  version: number
  deleted: boolean
  /** Who changed it last, how long ago in milliseconds, and whether it was with the code of this app. */
  by: string
  age: number
  mine: boolean
  /** Only after it was sent: somebody else writes this match right now, so that nobody else can change it. spec: TEAM-008 */
  writer?: string | null | undefined
}
/** What was changed here. */
export type EntryChange = Entry & {
  deleted: boolean
  /** The version it was made on. Null: it is not known here that there is one. */
  base: number | null
}

const COLUMNS = `e.kind, e.key, e.value, e.version, e.deleted_at is not null as deleted, e.changed::text as changed,
  coalesce((select m.name from ltp.member m where m.login = e.written_by), '?') as by, e.written_by = session_user as mine,
  greatest(0, extract(epoch from now() - coalesce(e.deleted_at, e.made_at)) * 1000)::float8 as age`

const row = z.object({
  ...{ kind: z.string(), key: z.string(), value: z.unknown(), version: z.number().int().positive() },
  ...{ deleted: z.boolean(), by: z.string(), mine: z.boolean(), age: z.number().nonnegative().transform(Math.round) },
  writer: z.string().nullish(),
})
const read = (rows: unknown[]) =>
  rows.flatMap((each): SharedEntry[] => {
    const { success, data } = row.safeParse(each)
    const entry = success ? readEntry(data) : null
    return entry ? [{ ...data!, ...entry }] : []
  })

interface Position {
  changed: string
  kind: string
  key: string
}
/** The next rows that changed at this place or after it. `next`: where to go on, or null at the end. */
export async function readEntries(sql: Sql, from: string | Position, size: number): Promise<{ entries: SharedEntry[]; next: Position | null }> {
  const after = typeof from === 'string' ? { where: 'e.changed >= $2::text::xid8', params: [from] } : { where: '(e.changed, e.kind, e.key) > ($2::text::xid8, $3, $4)', params: [from.changed, from.kind, from.key] }
  const rows = await sql.query<Position>(`select ${COLUMNS} from ltp.entry e where ${after.where} order by e.changed, e.kind, e.key limit $1`, [size, ...after.params])
  const last = rows.at(-1)
  return { entries: read(rows), next: last && rows.length === size ? { changed: last.changed, kind: last.kind, key: last.key } : null }
}

/** Sends changes with how long ago they were made, in milliseconds, and says how each of them stands there afterwards: as it was sent, or newer. All of them or none. */
export async function sendEntries(sql: Sql, changes: (EntryChange & { age: number })[]): Promise<Map<string, SharedEntry>> {
  const rows = await sql.query(
    `insert into ltp.entry as e (kind, key, value, base, made_at, deleted_at)
     select kind, key, value, base, now() - greatest(0, age) * interval '1 millisecond', case when deleted then now() end
     from jsonb_to_recordset($1::text::jsonb) as c (kind text, key text, value jsonb, base integer, age float8, deleted boolean)
     on conflict (kind, key) do update
       set value = excluded.value, base = excluded.base, made_at = excluded.made_at, deleted_at = excluded.deleted_at
     returning ${COLUMNS}, case when e.kind = 'match' then ${otherWriter('e.key')} end as writer`,
    [JSON.stringify(changes)],
  )
  return new Map(read(rows).map((entry) => [entryId(entry), entry]))
}
