import { sql } from 'drizzle-orm'
import { blob, check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { Entry, EntryKind } from '../core/entry'
import type { FixtureLeague, Result, Side } from '../core/fixture'
import type { Outcome, RankQueue, Role } from '../core/match'
import type { Rating } from '../core/feedback'
import type { PromptKind, PromptVersion } from '../core/prompts'
import type { RegionId } from '../core/regions'
import type { EarlyDeath } from '../core/strengths'
import type { TeamKind } from '../core/team'
import type { DamageKind, LabelChange } from '../core/traits'
import type { Mark, PoolStatus, PublicSource } from '../core/types'

/** The parts of a match in the shared database. */
export type SharedPartName = 'match' | 'course' | 'kills'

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
  /** spec: ACC-015 — the level of the account, and the start of the match that says so. */
  level: integer('level'),
  levelAt: integer('level_at'),
  /** spec: STAT-031 — from the same match as the level. */
  icon: integer('icon'),
  /** Last complete look for new matches. */
  checkedAt: integer('checked_at'),
  /** spec: SCOUT-022 — of an account that only teams need: every ranked match since then was listed. Empty when only the newest were. */
  listedFrom: integer('listed_from'),
  nameCheckedAt: integer('name_checked_at'),
  /** spec: POOL-009 — when mastery was last asked for. */
  masteryAt: integer('mastery_at'),
  /** spec: SCOUT-051 — of an account of another team: the day it was opened last, and until which day it is looked at by itself. */
  openedOn: text('opened_on'),
  followedUntil: text('followed_until'),
  /** spec: ACC-009.S4 — when the Ranked 5s and tournament games were last listed. */
  sideListedAt: integer('side_listed_at'),
  removedAt: integer('removed_at'),
  /** spec: ACC-017 — how many of its newest normal, ARAM and Arena games were asked for. */
  normalsWanted: integer('normals_wanted').notNull().default(0),
  /** spec: ACC-017 — Riot has no more of them than were listed. */
  normalsEnd: yesNo('normals_end').default(false),
  /** spec: STAT-030 — when OP.GG was last asked for its past ranks, and when it last answered. */
  pastAskedAt: integer('past_asked_at'),
  pastLoadedAt: integer('past_loaded_at'),
  /** spec: SCOUT-010 — false for an account that only a team needs. Such a row is never part of an own page. */
  own: yesNo('own').default(true),
})

/** spec: ACC-007, STAT-024 — one row for each queue in which the account has a rank. */
export const accountRank = sqliteTable(
  'account_rank',
  {
    ...base,
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    queue: text('queue').$type<RankQueue>().notNull(),
    tier: text('tier').notNull(),
    division: text('division').notNull(),
    points: integer('points').notNull(),
  },
  (table) => [uniqueIndex('account_rank_account_queue').on(table.accountId, table.queue)],
)

/** spec: STAT-033 — the highest and the last rank seen of an account, one row for each queue and season. */
export const rankSeen = sqliteTable(
  'rank_seen',
  {
    ...base,
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    queue: text('queue').$type<RankQueue>().notNull(),
    season: integer('season').notNull(),
    peakTier: text('peak_tier').notNull(),
    peakDivision: text('peak_division').notNull(),
    peakPoints: integer('peak_points').notNull(),
    peakAt: integer('peak_at').notNull(),
    lastTier: text('last_tier').notNull(),
    lastDivision: text('last_division').notNull(),
    lastPoints: integer('last_points').notNull(),
    lastAt: integer('last_at').notNull(),
    /** Won and lost games of the last one. Empty when Riot did not say. */
    games: integer('games'),
    /** The first look. */
    firstAt: integer('first_at').notNull(),
  },
  (table) => [uniqueIndex('rank_seen_account_queue_season').on(table.accountId, table.queue, table.season)],
)

/** spec: STAT-045, ACC-019 — every look at a rank that said something else than the one before. */
export const rankLook = sqliteTable(
  'rank_look',
  {
    ...base,
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    queue: text('queue').$type<RankQueue>().notNull(),
    at: integer('at').notNull(),
    tier: text('tier').notNull(),
    division: text('division').notNull(),
    points: integer('points').notNull(),
    /** Won and lost games of the season. */
    games: integer('games').notNull(),
    season: integer('season').notNull(),
  },
  (table) => [uniqueIndex('rank_look_account_queue_at').on(table.accountId, table.queue, table.at)],
)

/** spec: STAT-030 — solo ranks of earlier seasons and the peak of this one, as OP.GG tells them. One row for each year. */
export const pastRank = sqliteTable(
  'past_rank',
  {
    ...base,
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    /** "2025". Of a year with splits the last one counts. */
    year: integer('year').notNull(),
    tier: text('tier'),
    division: text('division'),
    points: integer('points'),
    peakTier: text('peak_tier'),
    peakDivision: text('peak_division'),
    peakPoints: integer('peak_points'),
    peakAt: integer('peak_at'),
  },
  (table) => [uniqueIndex('past_rank_account_year').on(table.accountId, table.year)],
)

export const match = sqliteTable('match', {
  ...base,
  riotId: text('riot_id').notNull().unique(),
  queueId: integer('queue_id').notNull(),
  startedAt: integer('started_at').notNull(),
  seconds: integer('seconds').notNull(),
  patch: text('patch').notNull(),
  outcome: text('outcome').$type<Outcome>().notNull(),
  /** spec: DRAFT-016 — its damage is in `damage_stat`, or there is none to read. False for good while only a guest has it (A-489). */
  damageCounted: yesNo('damage_counted').default(false),
  /** spec: SCOUT-042 — the same for its lanes in `lane_stat`. */
  laneCounted: yesNo('lane_counted').default(false),
  /** spec: STAT-039 — the same for both lane opponents of each role in `match_measure`. */
  measured: yesNo('measured').default(false),
  /** spec: STAT-002 — played with a tournament code. Empty for a ranked game from before this was asked: it counts anyway. */
  tournament: integer('tournament', { mode: 'boolean' }),
})

export const matchPlayer = sqliteTable(
  'match_player',
  {
    ...base,
    matchId: text('match_id')
      .notNull()
      .references(() => match.id),
    /** Set when this player is an own account or an account of a team. */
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
    /** spec: STAT-034 — the place in an Arena game. Empty in every other one. */
    place: integer('place'),
  },
  // spec: NFR-PERF-001 — the numbers of an account, and which champions there are, are found without reading every match.
  (t) => [
    uniqueIndex('match_player_number').on(t.matchId, t.number),
    index('match_player_account').on(t.accountId),
    index('match_player_champion').on(t.championId),
  ],
)

/** Somebody whose games are looked at, and who is in no team. They count in nothing of the player's. spec: LOOK */
export const guest = sqliteTable('guest', {
  ...base,
  /** Stays until the player deletes it. spec: LOOK-004 */
  kept: yesNo('kept'),
  createdAt: integer('created_at').notNull(),
  openedAt: integer('opened_at').notNull(),
  /** The days until it goes begin here: with the last time it was opened, or with the choice that it goes by itself. */
  countsFrom: integer('counts_from').notNull(),
  /** The player asked for a new look. */
  renewedAt: integer('renewed_at'),
  /** The gold at 15 minutes of its games is wanted. spec: LOOK-002.S4 */
  courses: yesNo('courses').default(false),
})

/** An account belongs to one guest at most. spec: LOOK-006 */
export const guestAccount = sqliteTable(
  'guest_account',
  {
    ...base,
    guestId: text('guest_id')
      .notNull()
      .references(() => guest.id),
    accountId: text('account_id')
      .notNull()
      .unique()
      .references(() => account.id),
    position: integer('position').notNull(),
  },
  (t) => [index('guest_account_guest').on(t.guestId)],
)

/** Who was deleted by itself, until the player has closed the line about it. spec: LOOK-004.S3 */
export const goneGuest = sqliteTable('gone_guest', {
  ...base,
  name: text('name').notNull(),
  tag: text('tag').notNull(),
  region: text('region').$type<RegionId>().notNull(),
  goneAt: integer('gone_at').notNull(),
})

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
    /** spec: ACC-009.S4 — from the list of tournament games. Such a match is none of the newest of a player. */
    tournament: yesNo('tournament').default(false),
    /** spec: ACC-017 — a normal, ARAM or Arena game. It is loaded after everything that counts. */
    normal: yesNo('normal').default(false),
  },
  (t) => [uniqueIndex('sync_job_match_account').on(t.riotMatchId, t.accountId)],
)

/** spec: POOL-010 — what the player entered. It belongs to no account. */
export const poolEntry = sqliteTable('pool_entry', {
  ...base,
  championId: integer('champion_id').notNull().unique(),
  status: text('status').$type<PoolStatus>(),
  /** spec: POOL-011 — chosen when the champion was added by hand. Only then is it listed without a game. */
  role: text('role').$type<Role>(),
  rating: integer('rating'),
  goal: integer('goal'),
  note: text('note').notNull(),
  /** Set while the champion is in the learning plan. */
  plannedAt: integer('planned_at'),
})

/** spec: POOL-009 — the points of an account, as Riot last gave them. */
export const mastery = sqliteTable(
  'mastery',
  {
    ...base,
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    championId: integer('champion_id').notNull(),
    points: integer('points').notNull(),
  },
  (t) => [uniqueIndex('mastery_account_champion').on(t.accountId, t.championId)],
)

/** spec: CNTR-009, CNTR-010 — what the player entered about a matchup. It belongs to no account. */
export const matchupNote = sqliteTable(
  'matchup_note',
  {
    ...base,
    championId: integer('champion_id').notNull(),
    opponentId: integer('opponent_id').notNull(),
    mark: text('mark').$type<Mark>(),
    note: text('note').notNull(),
  },
  (t) => [uniqueIndex('matchup_note_pair').on(t.championId, t.opponentId)],
)

/** spec: CNTR-003 — what a source says about a pair, in points above or below what both are worth in general. */
export const matchupStat = sqliteTable(
  'matchup_stat',
  {
    ...base,
    source: text('source').$type<PublicSource>().notNull(),
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    opponentId: integer('opponent_id').notNull(),
    /** spec: DRAFT-012 — the role the opponent plays. Equal to `role` for the lane. */
    opponentRole: text('opponent_role').$type<Role>().notNull().default(sql`''`),
    games: integer('games').notNull(),
    edge: real('edge').notNull(),
  },
  (t) => [uniqueIndex('matchup_stat_pair').on(t.source, t.championId, t.role, t.opponentId, t.opponentRole)],
)

/** Games and wins of a champion in a role over everybody. */
export const championStat = sqliteTable(
  'champion_stat',
  {
    ...base,
    role: text('role').$type<Role>().notNull(),
    championId: integer('champion_id').notNull(),
    games: integer('games').notNull(),
    wins: integer('wins').notNull(),
  },
  (t) => [uniqueIndex('champion_stat_role').on(t.role, t.championId)],
)

/** spec: CNTR-002 — what was asked for, and when. The list with the general strength has the champion 0. */
export const publicLoad = sqliteTable(
  'public_load',
  {
    ...base,
    source: text('source').$type<PublicSource>().notNull(),
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    /** When the last question was sent, whatever came of it. */
    askedAt: integer('asked_at').notNull(),
    /** Empty while the source never had an answer. */
    loadedAt: integer('loaded_at'),
    patch: text('patch'),
    games: integer('games').notNull(),
    /** The source does not know this champion in this role. */
    missing: integer('missing', { mode: 'boolean' }).notNull(),
    /** Since when there is a newer patch with too few games yet (CNTR-002.S2). */
    newerSince: integer('newer_since'),
  },
  (t) => [uniqueIndex('public_load_what').on(t.source, t.championId, t.role)],
)

/** spec: SYN-003 — a pair as it was answered for `championId`. Asked the other way round it has a row of its own. */
export const synergyStat = sqliteTable(
  'synergy_stat',
  {
    ...base,
    source: text('source').$type<PublicSource>().notNull(),
    patch: text('patch').notNull(),
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    partnerId: integer('partner_id').notNull(),
    partnerRole: text('partner_role').$type<Role>().notNull(),
    games: integer('games').notNull(),
    wins: integer('wins').notNull(),
  },
  (t) => [uniqueIndex('synergy_stat_pair').on(t.championId, t.role, t.partnerId, t.partnerRole)],
)

/** spec: SYN-003 — what was asked for, and when. */
export const synergyLoad = sqliteTable(
  'synergy_load',
  {
    ...base,
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    partnerRole: text('partner_role').$type<Role>().notNull(),
    askedAt: integer('asked_at').notNull(),
    /** Empty while the source never had an answer. */
    loadedAt: integer('loaded_at'),
    patch: text('patch'),
    /** spec: SYN-003.S5 — since when a newer patch answers with too few games to replace the stored numbers. */
    newerSince: integer('newer_since'),
  },
  (t) => [uniqueIndex('synergy_load_what').on(t.championId, t.role, t.partnerRole)],
)

/** spec: SYN-012, SYN-013 — how strong a champion is in a role in a patch, as OP.GG rates it. Rows of older patches stay. */
export const championTier = sqliteTable(
  'champion_tier',
  {
    ...base,
    patch: text('patch').notNull(),
    role: text('role').$type<Role>().notNull(),
    championId: integer('champion_id').notNull(),
    /** 0 and 1 are "OP", 2 is "strong", 5 is weak. */
    tier: integer('tier').notNull(),
    rank: integer('rank').notNull(),
    /** The place in the patch before. Empty when it is not known. */
    rankBefore: integer('rank_before'),
    games: integer('games').notNull(),
    wins: integer('wins').notNull(),
    /** From 0 to 1. */
    pickRate: real('pick_rate').notNull(),
    banRate: real('ban_rate').notNull(),
  },
  (t) => [uniqueIndex('champion_tier_what').on(t.patch, t.role, t.championId)],
)

/** spec: SYN-013 — the strongest pairs of a patch that is over. Those of the current one are in `synergy_stat`. */
export const patchPair = sqliteTable(
  'patch_pair',
  {
    ...base,
    patch: text('patch').notNull(),
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    partnerId: integer('partner_id').notNull(),
    partnerRole: text('partner_role').$type<Role>().notNull(),
    games: integer('games').notNull(),
    wins: integer('wins').notNull(),
    /** In points: how much better the two are together than each alone. */
    together: real('together').notNull(),
  },
  (t) => [uniqueIndex('patch_pair_what').on(t.patch, t.championId, t.role, t.partnerId, t.partnerRole)],
)

/** spec: CNTR-019 — the lead of a champion over a lane opponent at 15 minutes, on average, as metabot.gg says it. */
export const lanePair = sqliteTable(
  'lane_pair',
  {
    ...base,
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    opponentId: integer('opponent_id').notNull(),
    games: integer('games').notNull(),
    gold: real('gold'),
    cs: real('cs'),
    xp: real('xp'),
  },
  (t) => [uniqueIndex('lane_pair_what').on(t.championId, t.role, t.opponentId)],
)

/** spec: CNTR-019 — which page was asked for, and when. */
export const lanePairLoad = sqliteTable(
  'lane_pair_load',
  {
    ...base,
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    askedAt: integer('asked_at').notNull(),
    /** Empty while the source never had an answer. */
    loadedAt: integer('loaded_at'),
    patch: text('patch'),
    elo: text('elo'),
    /** The address of the page, to link to it. */
    page: text('page'),
    /** The source does not know this champion in this role. */
    missing: yesNo('missing').default(false),
  },
  (t) => [uniqueIndex('lane_pair_load_what').on(t.championId, t.role)],
)

/** What belongs to this PC alone: the ID is its name. spec: IMP-008, IMP-009 */
export const setting = sqliteTable('setting', {
  ...base,
  /** JSON */
  value: text('value').notNull(),
})

/**
 * spec: SYN-005 — the own rules, and a row for each rule that came with the app and was removed. Rows stay, so that
 * several PCs can be brought together later.
 */
export const answerRule = sqliteTable('answer_rule', {
  ...base,
  they: text('they', { mode: 'json' }).$type<string[]>().notNull(),
  we: text('we', { mode: 'json' }).$type<string[]>().notNull(),
  deleted: yesNo('deleted'),
})

/** spec: SYN-007.S3 — the ID is the name of the check. */
export const teamCheckState = sqliteTable('team_check', {
  ...base,
  off: yesNo('off'),
})

export const champion = sqliteTable('champion', {
  ...base,
  riotId: integer('riot_id').notNull().unique(),
  /** The name in the addresses of the pictures, such as MonkeyKing for Wukong. */
  key: text('key').notNull(),
  name: text('name').notNull(),
  version: text('version').notNull(),
})

/** spec: SCOUT-062 — what a champion can do, as Riot's client describes it. */
export const championKit = sqliteTable('champion_kit', {
  ...base,
  championId: integer('champion_id').notNull().unique(),
  /** Up to two words, such as "Long Range". */
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull(),
  damage: integer('damage').notNull(),
  durability: integer('durability').notNull(),
  crowdControl: integer('crowd_control').notNull(),
  ranged: yesNo('ranged'),
  /** spec: SCOUT-038 — empty in what was stored before it was read. */
  damageKind: text('damage_kind').$type<DamageKind | ''>(),
  /** The patch for which it was asked. */
  patch: text('patch').notNull(),
})

/**
 * spec: SCOUT-039 — one row for each label of a champion that was ever changed by hand. 'none': taken back. Rows stay,
 * and `updatedAt` says when, so that several PCs can be brought together later.
 */
export const championLabel = sqliteTable(
  'champion_label',
  {
    updatedAt: base.updatedAt,
    championId: integer('champion_id').notNull(),
    /** The name of a label that comes with the app, or the ID of an own one. */
    label: text('label').notNull(),
    value: text('value').$type<LabelChange['value'] | 'none'>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.championId, table.label] })],
)

/** spec: SCOUT-041 */
export const ownLabel = sqliteTable('own_label', {
  ...base,
  name: text('name').notNull(),
  meaning: text('meaning').notNull(),
  /** The row stays, as above. */
  deleted: yesNo('deleted'),
})

/** spec: SCOUT-001, SCOUT-003 */
export const team = sqliteTable('team', {
  ...base,
  kind: text('kind').$type<TeamKind>().notNull(),
  name: text('name').notNull(),
  /** Not used any more, like the next one: since CR-0015 a team has its matches in `fixture`. */
  league: text('league'),
  matchDay: text('match_day'),
  /** Empty for none: the order of teams without a match (SCOUT-001.S1). */
  createdAt: integer('created_at'),
  /** Not used any more: until CR-0012 a team was deleted after its match unless this was set. */
  kept: yesNo('kept'),
  /** spec: SCOUT-008 — when every player was looked at, and when the player of the app last asked for it. */
  lookedAt: integer('looked_at'),
  renewedAt: integer('renewed_at'),
  /** spec: SCOUT-022 — not only the newest games were asked for. */
  wholeSeason: yesNo('whole_season').default(false),
  /** The ID of a player. Null for nobody, and in every enemy team. spec: SCOUT-024 */
  captain: text('captain'),
  /** JSON: what the leagues call it. Empty: nobody ever entered it. spec: IMP-001, IMP-008 */
  pages: text('pages'),
})

export const teamPlayer = sqliteTable(
  'team_player',
  {
    ...base,
    teamId: text('team_id')
      .notNull()
      .references(() => team.id),
    name: text('name').notNull(),
    /** The chosen one. Empty: from the games (SCOUT-011). */
    role: text('role').$type<Role>(),
    substitute: yesNo('substitute'),
    position: integer('position').notNull(),
    /** Stands for all own accounts, so it has no rows in `team_account`. */
    me: yesNo('me'),
  },
  (t) => [index('team_player_team').on(t.teamId)],
)

export const teamAccount = sqliteTable(
  'team_account',
  {
    ...base,
    playerId: text('player_id')
      .notNull()
      .references(() => teamPlayer.id),
    accountId: text('account_id')
      .notNull()
      .references(() => account.id),
    position: integer('position').notNull(),
  },
  (t) => [uniqueIndex('team_account_pair').on(t.playerId, t.accountId), index('team_account_account').on(t.accountId)],
)

/** spec: MATCH-001, MATCH-005 — a match of the own team in a league. */
export const fixture = sqliteTable('fixture', {
  ...base,
  /** Empty once the team is deleted; its name stays (MATCH-005.S3). */
  teamId: text('team_id').references(() => team.id),
  teamName: text('team_name').notNull(),
  /** "2027-01-16" */
  date: text('date').notNull(),
  league: text('league').$type<FixtureLeague>().notNull(),
  withDraft: yesNo('with_draft'),
  fearless: yesNo('fearless'),
  /** JSON: substitutes who play, by player id (SCOUT-020.S3). */
  lineup: text('lineup').notNull(),
  /** JSON: every game at Riot that was filled in, also those that were removed since (MATCH-010.S4). */
  riotGames: text('riot_games').notNull().default('[]'),
  /** When Riot was last asked for its games (MATCH-011). Empty: not for this day and this team. */
  lookedAt: integer('looked_at'),
  /** When it begins. Empty: nobody ever entered it. 0: it was taken out. spec: IMP-003 */
  startsAt: integer('starts_at'),
  /** JSON: what its league says about it. spec: IMP-010 */
  page: text('page'),
})

export const fixtureGame = sqliteTable(
  'fixture_game',
  {
    ...base,
    fixtureId: text('fixture_id')
      .notNull()
      .references(() => fixture.id),
    number: integer('number').notNull(),
    first: text('first').$type<Side>().notNull(),
    result: text('result').$type<Result>(),
    /** JSON, like the next one: the bans and picks, and roles set by hand. */
    log: text('log').notNull(),
    roles: text('roles').notNull(),
    /** spec: DRAFT-020 — the role the player chose to pick blind. Empty: none chosen. */
    blindLane: text('blind_lane').$type<Role>(),
    /** The game at Riot it was filled from (MATCH-009). */
    riotGame: text('riot_game'),
  },
  (t) => [uniqueIndex('fixture_game_number').on(t.fixtureId, t.number)],
)

/** spec: DRAFT-017, DRAFT-024 — what the team wrote down about one enemy. One row for each, which goes with the team. */
export const teamPreparation = sqliteTable('team_preparation', {
  ...base,
  teamId: text('team_id')
    .notNull()
    .unique()
    .references(() => team.id),
  /** The notes, as they were written. */
  text: text('text').notNull(),
  /** JSON: the answers, by question. */
  answers: text('answers').notNull(),
  createdAt: integer('created_at').notNull(),
})

/** spec: MATCH-013 — which match is live. The only id there can be is `live`, so there is one row at most. */
export const liveMatch = sqliteTable(
  'live_match',
  {
    ...base,
    fixtureId: text('fixture_id')
      .notNull()
      .references(() => fixture.id),
  },
  (t) => [check('live_match_one', sql`${t.id} = 'live'`)],
)

/** spec: DRAFT-016 — the damage to champions of each champion, added up over the stored matches. */
export const damageStat = sqliteTable('damage_stat', {
  ...base,
  championId: integer('champion_id').notNull().unique(),
  games: integer('games').notNull(),
  physical: integer('physical').notNull(),
  magic: integer('magic').notNull(),
  /** Riot's "true damage". */
  pure: integer('pure').notNull(),
})

/** spec: SCOUT-042 — the lanes of each champion in each role, added up over the stored ranked matches. */
export const laneStat = sqliteTable(
  'lane_stat',
  {
    ...base,
    championId: integer('champion_id').notNull(),
    role: text('role').$type<Role>().notNull(),
    games: integer('games').notNull(),
    /** Lanes won and lost clearly, by Riot's own mark. */
    won: integer('won').notNull(),
    lost: integer('lost').notNull(),
    /** Minions ahead of the lane opponent at 10 minutes, added up. */
    ahead: real('ahead').notNull(),
  },
  (t) => [uniqueIndex('lane_stat_champion').on(t.championId, t.role)],
)

/**
 * spec: STAT-039, STAT-040 — what Riot's answer says of the players who had a lane opponent in a counted game. A number that
 * Riot did not send is empty, and never 0. The key has the ten players of a match side by side: with a random ID each of them
 * would change another part of the data file, and filling the table would hold up the app (NFR-PERF-001).
 */
export const matchMeasure = sqliteTable(
  'match_measure',
  {
    matchId: text('match_id')
      .notNull()
      .references(() => match.id),
    /** Riot's number of the player, as in `match_player`. */
    number: integer('number').notNull(),
    updatedAt: integer('updated_at').notNull(),
    opponentNumber: integer('opponent_number').notNull(),
    /** 1 or 0, Riot's own mark. */
    laneWon: real('lane_won'),
    earlyTakedowns: real('early_takedowns'),
    cs10: real('cs_10'),
    soloKills: real('solo_kills'),
    cs: real('cs'),
    vision: real('vision'),
    controlWards: real('control_wards'),
    wardsCleared: real('wards_cleared'),
    deaths: real('deaths'),
    killShare: real('kill_share'),
    /** Takedowns of the player. `voidMonsters` are grubs, heralds and Barons together, as Riot counts them. */
    dragons: real('dragons'),
    voidMonsters: real('void_monsters'),
    barons: real('barons'),
    /** What the own team took. The early ones are grubs and heralds. */
    teamDragons: real('team_dragons'),
    teamEarly: real('team_early'),
    teamBarons: real('team_barons'),
    wardsPlaced: real('wards_placed'),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.number] })],
)

/** spec: STAT-044 — what is known of the early deaths of a match. Without a row nobody has looked yet. */
export const matchKills = sqliteTable('match_kills', {
  ...base,
  matchId: text('match_id')
    .notNull()
    .unique()
    .references(() => match.id),
  /**
   * `open`: the stored course has no kills. `wanted`: the player asked for them, and they are still to come. `gone`: Riot has
   * none any more, or none that say who ganked.
   */
  state: text('state').$type<'open' | 'wanted' | 'known' | 'gone'>().notNull(),
  tries: integer('tries').notNull().default(0),
  /** Of all ten players. Only when they are known. */
  early: text('early', { mode: 'json' }).$type<EarlyDeath[]>(),
  /** All kills, compressed, when they came by themselves and the stored course has none (STAT-044.S6). */
  body: blob('body', { mode: 'buffer' }),
})

/** spec: REAL-001 — the last result of the reality check. There is one row at most. */
export const reality = sqliteTable('reality', {
  ...base,
  /** JSON: the sums, when and from how many games. */
  result: text('result').notNull(),
  /** How many games there were to read, also those that could not be read. */
  found: integer('found').notNull(),
})

/** What an AI wrote about two teams, as it was read. spec: ASK-005 */
export const aiAnalysis = sqliteTable(
  'ai_analysis',
  {
    ...base,
    ownTeamId: text('own_team_id')
      .notNull()
      .references(() => team.id),
    /** The enemy. */
    teamId: text('team_id')
      .notNull()
      .references(() => team.id),
    createdAt: integer('created_at').notNull(),
    /** Stored games of the five of each team in their roles. */
    gamesUs: integer('games_us').notNull(),
    gamesThem: integer('games_them').notNull(),
    /** Stored games of everybody in both teams, to tell how many came since. */
    stored: integer('stored').notNull(),
    /** JSON, like the answer: which questions were ticked. */
    asked: text('asked').notNull(),
    /** The own question, '' without one. */
    question: text('question').notNull(),
    answer: text('answer').notNull(),
    /** spec: ASK-008.S3 — the model that was asked by the app. Empty when the answer was pasted. */
    model: text('model'),
    /** spec: ASK-016.S4 — the version of the prompt it was asked with. */
    prompt: text('prompt').$type<PromptVersion>(),
  },
  (t) => [index('ai_analysis_teams').on(t.ownTeamId, t.teamId)],
)

/** What is ticked and typed for the next prompt, in one row. spec: ASK-002.S1 */
export const aiAsk = sqliteTable('ai_ask', {
  ...base,
  /** JSON */
  asked: text('asked').notNull(),
  question: text('question').notNull(),
})

/** A chat with the own AI. It stays on this PC. spec: ASK-012 */
export const aiChat = sqliteTable(
  'ai_chat',
  {
    ...base,
    createdAt: integer('created_at').notNull(),
    /** When its last question was sent. */
    askedAt: integer('asked_at').notNull(),
    /** JSON: what it is about, and the same in words for the player. */
    about: text('about').notNull(),
    subject: text('subject').notNull(),
    /** What was sent before the first question. */
    text: text('text').notNull(),
    /** spec: ASK-016.S4 — the version of the prompt in it. Empty in a chat of before CR-0112, like the next one. */
    prompt: text('prompt').$type<PromptVersion>(),
  },
  (t) => [index('ai_chat_asked').on(t.askedAt)],
)
export const aiMessage = sqliteTable(
  'ai_message',
  {
    ...base,
    chatId: text('chat_id')
      .notNull()
      .references(() => aiChat.id),
    number: integer('number').notNull(),
    /** `app`: what it looked up for the AI. spec: ASK-014 */
    whose: text('whose', { enum: ['player', 'ai', 'app'] }).notNull(),
    text: text('text').notNull(),
    createdAt: integer('created_at').notNull(),
    /** These four only of an answer. The tokens are empty when the maker does not say them. */
    model: text('model'),
    sent: integer('sent'),
    received: integer('received'),
    isCut: integer('is_cut', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [uniqueIndex('ai_message_number').on(t.chatId, t.number)],
)

/** How the AI is told to answer, one row for each kind that is not only the one of the app. spec: ASK-017, SET-035.S4 */
export const aiPrompt = sqliteTable('ai_prompt', {
  /** The ID is the kind. */
  ...base,
  /** The newest one of the shared database, with its number. Both are empty before one was taken. */
  version: integer('version'),
  text: text('text'),
  /** When that one came. */
  takenAt: integer('taken_at'),
  /** Used on this PC only. */
  draft: text('draft'),
})

/**
 * spec: ASK-016 — what players say about answers of an AI, those of the others as well. Never what was asked or answered.
 * It stays when the answer is deleted.
 */
export const aiFeedback = sqliteTable(
  'ai_feedback',
  {
    /** The same one as in the shared database. */
    ...base,
    /** The message or the analysis. Empty for one of somebody else. */
    answerId: text('answer_id').unique(),
    /** Who said it. Empty: on this PC. */
    by: text('rated_by'),
    kind: text('kind').$type<PromptKind>().notNull(),
    version: text('version').$type<PromptVersion>().notNull(),
    /** Empty: it was taken back. */
    rating: text('rating').$type<Rating>(),
    missing: text('missing').notNull(),
    wanted: text('wanted').notNull(),
    model: text('model'),
    language: text('language', { enum: ['en', 'de'] }).notNull(),
    app: text('app').notNull(),
    /** JSON, a list of words. */
    lookUps: text('look_ups', { mode: 'json' }).$type<string[]>().notNull(),
    at: integer('rated_at').notNull(),
    /** The shared database has it as it is here. */
    isSent: yesNo('is_sent').default(false),
  },
  (t) => [index('ai_feedback_at').on(t.at)],
)

/** How far the two tables above and the shared database are. One row at most, with the ID `ai`. */
export const sharedAiPlace = sqliteTable('shared_ai_place', {
  ...base,
  databaseId: text('database_id').notNull(),
  /** The number of the transaction there from which on nothing was taken yet. */
  place: text('place').notNull(),
})

/**
 * spec: TEAM-004 — how far this app and the shared database are. One row at most, with the ID `shared`. This table and the
 * three below are emptied when the database is another one: then everything is given and taken again.
 */
export const sharedState = sqliteTable('shared_state', {
  ...base,
  /** The random number of the database. */
  databaseId: text('database_id').notNull(),
  exchangedAt: integer('exchanged_at'),
})

/**
 * An account here and its row there. Without a reference, like the next two: an account that nobody needs any more is deleted
 * without asking here, and the next exchange tidies up.
 */
export const sharedAccount = sqliteTable('shared_account', {
  accountId: text('account_id').primaryKey(),
  sharedId: text('shared_id').notNull().unique(),
  /** The number of the transaction there from which on its matches were not taken yet. */
  place: text('place').notNull().default('0'),
  /** `checkedAt` of the newest look that both know. */
  lookAt: integer('look_at'),
})

/**
 * An account that this app loads for the others. It stays a while after that, so that the next request brings only what is new.
 * spec: TEAM-006
 */
export const sharedRequest = sqliteTable('shared_request', {
  accountId: text('account_id').primaryKey(),
  askedAt: integer('asked_at').notNull(),
  whole: integer('whole', { mode: 'boolean' }).notNull(),
  courses: integer('courses', { mode: 'boolean' }).notNull(),
  doneAt: integer('done_at'),
})

/** What of a match is known to be there. */
export const sharedPart = sqliteTable(
  'shared_part',
  {
    riotMatchId: text('riot_match_id').notNull(),
    part: text('part').$type<SharedPartName>().notNull(),
    /** So many copies there cannot be read, and there is no other one: whoever has the part adds it once more. */
    broken: integer('broken').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.riotMatchId, t.part] })],
)

/** Of which accounts it is known there that they were in a match. */
export const sharedSeat = sqliteTable(
  'shared_seat',
  { riotMatchId: text('riot_match_id').notNull(), accountId: text('account_id').notNull() },
  (t) => [primaryKey({ columns: [t.riotMatchId, t.accountId] })],
)

/**
 * spec: TEAM-007 — what is entered by hand, as both this app and the shared database knew it last. What is different here was
 * changed here. This table and the next one are emptied when the database or the player of the code is another one.
 */
export const sharedEntry = sqliteTable(
  'shared_entry',
  {
    kind: text('kind').$type<EntryKind>().notNull(),
    key: text('key').notNull(),
    value: text('value', { mode: 'json' }).$type<Entry['value']>().notNull(),
    version: integer('version').notNull(),
    deleted: yesNo('deleted'),
    /** Who changed it last, and when by the clock of this PC. */
    by: text('changed_by').notNull(),
    at: integer('changed_at').notNull(),
    /** It was changed with the code of this app. */
    mine: yesNo('mine'),
    /** Who overtook a change that was made here, until the player has read it. */
    overtakenBy: text('overtaken_by'),
    /** When it was deleted here. */
    removedAt: integer('removed_at'),
  },
  (t) => [primaryKey({ columns: [t.kind, t.key] })],
)

/** spec: TEAM-007 — one row at most, with the ID `entries`. */
export const sharedEntryPlace = sqliteTable('shared_entry_place', {
  ...base,
  /** The random number of the database. */
  databaseId: text('database_id').notNull(),
  /** Whom the code was made for. Null: for nobody of the own team. */
  player: text('player'),
  /** The last one that a code was made for, also when one for nobody came after it. spec: TEAM-003.S6 */
  lastPlayer: text('last_player'),
  /** The number of the transaction there from which on nothing was taken yet. */
  place: text('place').notNull(),
  /** When it was last looked what changed here. What is gone since was deleted after it. */
  comparedAt: integer('compared_at'),
})
