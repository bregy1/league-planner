import { blob, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { Outcome, Role } from '../core/match'
import type { RegionId } from '../core/regions'

const base = {
  id: text('id').primaryKey(),
  updatedAt: integer('updated_at').notNull(),
}
const yesNo = (name: string) => integer(name, { mode: 'boolean' }).notNull()

export const sourceState = sqliteTable('source_state', {
  ...base,
  source: text('source').notNull().unique(),
  lastSuccessAt: integer('last_success_at'),
  lastErrorAt: integer('last_error_at'),
  lastError: text('last_error'),
  version: text('version'),
  versionAt: integer('version_at'),
})

export const account = sqliteTable('account', {
  ...base,
  name: text('name').notNull(),
  tag: text('tag').notNull(),
  region: text('region').$type<RegionId>().notNull(),
  /** Riot's player ID. It depends on the key, so it is empty after a key change (SET-004). */
  puuid: text('puuid'),
  position: integer('position').notNull(),
  selected: yesNo('selected'),
  notFound: yesNo('not_found'),
  tier: text('tier'),
  division: text('division'),
  points: integer('points'),
  /** Last complete look for new matches. */
  checkedAt: integer('checked_at'),
  nameCheckedAt: integer('name_checked_at'),
  removedAt: integer('removed_at'),
})

export const match = sqliteTable('match', {
  ...base,
  riotId: text('riot_id').notNull().unique(),
  queueId: integer('queue_id').notNull(),
  startedAt: integer('started_at').notNull(),
  seconds: integer('seconds').notNull(),
  patch: text('patch').notNull(),
  outcome: text('outcome').$type<Outcome>().notNull(),
})

export const matchPlayer = sqliteTable(
  'match_player',
  {
    ...base,
    matchId: text('match_id')
      .notNull()
      .references(() => match.id),
    /** Set when this player is one of the own accounts. */
    accountId: text('account_id').references(() => account.id),
    number: integer('number').notNull(),
    side: integer('side').notNull(),
    role: text('role').$type<Role>(),
    championId: integer('champion_id').notNull(),
    championName: text('champion_name').notNull(),
    win: yesNo('win'),
    kills: integer('kills').notNull(),
    deaths: integer('deaths').notNull(),
    assists: integer('assists').notNull(),
    cs: integer('cs').notNull(),
    vision: integer('vision').notNull(),
    /** Gold at 15 minutes. Empty until it is loaded, or when Riot has none (STAT-009). */
    gold: integer('gold'),
  },
  // spec: NFR-PERF-001 — the numbers of an account are found without reading every match.
  (t) => [uniqueIndex('match_player_number').on(t.matchId, t.number), index('match_player_account').on(t.accountId)],
)

/** Riot's complete answer, compressed. In a table of its own, so that the statistics stay fast. */
export const matchRaw = sqliteTable('match_raw', {
  ...base,
  matchId: text('match_id')
    .notNull()
    .unique()
    .references(() => match.id),
  body: blob('body', { mode: 'buffer' }).notNull(),
})

/** spec: ACC-014 — the course of a match, minute by minute. There is a row as soon as Riot was asked for it. */
export const matchCourse = sqliteTable('match_course', {
  ...base,
  matchId: text('match_id')
    .notNull()
    .unique()
    .references(() => match.id),
  /** Compressed. Empty while Riot has not delivered it. */
  body: blob('body', { mode: 'buffer' }),
  tries: integer('tries').notNull(),
})

/** A match of an account that still has to be fetched. */
export const syncJob = sqliteTable(
  'sync_job',
  {
    ...base,
    riotMatchId: text('riot_match_id').notNull(),
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    tries: integer('tries').notNull(),
  },
  (t) => [uniqueIndex('sync_job_match_account').on(t.riotMatchId, t.accountId)],
)

export const champion = sqliteTable('champion', {
  ...base,
  riotId: integer('riot_id').notNull().unique(),
  /** The name in the addresses of the pictures, such as MonkeyKing for Wukong. */
  key: text('key').notNull(),
  name: text('name').notNull(),
  version: text('version').notNull(),
})
