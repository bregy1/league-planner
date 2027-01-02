// What is entered by hand, beside what this app and the shared database both knew last. What differs was changed here, so that
// nothing else in the app has to know about sharing. How it works: spec/tech/sharing.md, "What is entered by hand". spec: TEAM-007
import { and, asc, eq, inArray, isNotNull, isNull, ne, notInArray, or, sql, type AnyColumn } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { accountKey, BACK_DAYS, ENTRY_PAGES, entryId, isSameEntry, LOOK_KEY, placesOf, samePlayers, sameTeam, teamOf, type DeletedEntry, type Entry, type EntryAccount, type EntryNews, type EntryOf, type EntryPage } from '../core/entry'
import { clockOf, momentOf } from '../core/leagueMatch'
import { mergeNotes } from '../core/preparation'
import { entered, readIds, removeFixture, toGame } from './fixtures'
import { readLook, readPage, readTeamPages, saveLook } from './leagues'
import { readAnswers, removeNotesOf } from './preparation'
import type { Renamed } from './renamed'
import { account, aiAnalysis, answerRule, championLabel, fixture, fixtureGame, ownLabel, liveMatch, poolEntry, sharedEntry, sharedEntryPlace, team, teamAccount, teamCheckState, teamPlayer, teamPreparation } from './schema'
import type { EntryChange, SharedEntry } from './shared/entries'
import { cleanUp, findAccounts, isShown, removeTeam, type Tx } from './teams'

type Db = ReturnType<typeof drizzle>
type Reader = Pick<Db, 'select'>
/** A team with its players and notes, or a match. */
interface Part {
  kind: 'team' | 'match'
  id: string
}

/** With the time by the clock of this PC. */
export type News = SharedEntry & { at: number }
export type Change = EntryChange & { at: number }
type Kept = Entry & Pick<typeof sharedEntry.$inferSelect, 'version' | 'deleted' | 'by' | 'at' | 'mine' | 'overtakenBy' | 'removedAt'>
/** `at`: when it was changed. Null when nothing says so. */
type Standing = Entry & { at: number | null }

/** `player`: whom the code of this app was made for. */
export interface EntryStore {
  /**
   * From which place on this app has to take. `place` is how far the database is. From the start with another database, another
   * player, or a database that was set back.
   */
  begin(where: { databaseId: string; player: string | null; place: string }, at: number): string
  /** The last player that a code was used for here, also when one for nobody came after it. spec: TEAM-003.S6 */
  player(): string | null
  /** Those that this app does not know yet. */
  unknown(news: News[]): News[]
  /** Which accounts somebody else added to the player of this app, and which of the own ones they took away on another PC. spec: TEAM-007.S8 */
  accountsOfMe(news: News[], player: string | null): { added: EntryAccount[]; gone: string[] }
  /**
   * Stores what was changed elsewhere, except where it was changed here as well: which of both is newer is decided when that is
   * given. A team comes together with its players. `leftover`: the name of a team for those who are not in the shared own team.
   */
  take(news: News[], player: string | null, leftover: string, at: number): void
  taken(place: string, at: number): void
  /** What was changed here since. */
  changes(player: string | null, at: number): Change[]
  /**
   * What the database has after these changes were given. `overtaken`: somebody else was newer, which is now stored here. `left`: two
   * people wrote the same notes, and both together are still to be given.
   */
  given(sent: Change[], answers: Map<string, News>, player: string | null, at: number): { overtaken: boolean; left: boolean }
  /** Everything that had changed here at this time was given. */
  done(at: number): void

  /** Of a team with its players and notes, or of a match. Null: it was never shared nor changed. spec: TEAM-007.S1 */
  news(kind: 'team' | 'match', id: string, at: number): EntryNews | null
  /** The player has read who overtook them. */
  read(kind: 'team' | 'match', id: string): void
  /** Who overtook them on a label, or on a rule, until they have read it. */
  overtakenOn(page: EntryPage): string | null
  readOn(page: EntryPage): void
  /** The latest first. spec: TEAM-007.S4 */
  deleted(kind: 'team' | 'match', at: number): DeletedEntry[]
  /** An enemy team, or a match. */
  bringBack(kind: 'team' | 'match', id: string, at: number): void
  /** Before they are taken: whether these can mean that something is to be loaded. What is entered in a draft does not. */
  movesLoads(news: News[]): boolean
  /** The live match was set live here. Otherwise somebody else did that. spec: TEAM-008.S5 */
  isLiveMine(): boolean
  /** spec: TEAM-007.S3 */
  poolOf(player: string): (EntryOf<'pool'>['value'] & { championId: number })[]
}

const DAY = 86_400_000

function groupBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const row of rows) {
    const group = groups.get(keyOf(row))
    if (group) group.push(row)
    else groups.set(keyOf(row), [row])
  }
  return groups
}

/** What was given stands there now. Otherwise somebody else was newer. */
export const isAsSent = (change: Change, answer: News) => change.deleted === answer.deleted && (change.deleted || isSameEntry(change, answer))

// ---- what stands here

function ofPart({ kind, id }: Part) {
  const { kind: column, key, value } = sharedEntry
  return kind === 'team'
    ? and(inArray(column, ['team', 'player', 'note']), or(eq(key, id), eq(sql`json_extract(${value}, '$.team')`, id)))
    : and(eq(column, 'match'), eq(key, id))
}
/** Of everything, or of one part. */
const readKept = (tx: Reader, part?: Part) => new Map((tx.select().from(sharedEntry).where(part && ofPart(part)).all() as Kept[]).map((row) => [entryId(row), row]))

function keep(tx: Tx, { kind, key, value, version, deleted, by, at, mine }: News, overtakenBy?: string): void {
  const values = { value, version, deleted, by, at, mine, removedAt: null, ...(overtakenBy !== undefined && { overtakenBy }) }
  tx.insert(sharedEntry).values({ kind, key, ...values }).onConflictDoUpdate({ target: [sharedEntry.kind, sharedEntry.key], set: values }).run()
}

const ownAccounts = (tx: Reader) => tx.select().from(account).where(eq(account.own, true)).orderBy(asc(account.position)).all().filter(isShown)
/** In the form in which they are given, each once: two rows can be the same one until Riot was asked. */
const toAccounts = (rows: EntryAccount[]): EntryAccount[] => [...new Map(rows.map(({ region, name, tag }) => [accountKey({ region, name, tag }), { region, name, tag }])).values()]

/** Everything that is entered here, or one part of it, in the form in which the others get it. */
function readStanding(tx: Reader, kept: Map<string, Kept>, player: string | null, part?: Part): Map<string, Standing> {
  const found = new Map<string, Standing>()
  const add = (entry: Entry, at: number | null) => found.set(entryId(entry), { ...entry, at })
  const last = <Kind extends Entry['kind']>(kind: Kind, key: string) => kept.get(entryId({ kind, key })) as (Kept & EntryOf<Kind>) | undefined
  /** None of them when only a match is asked for. */
  const ofTeam = (column: AnyColumn) => part && eq(column, part.kind === 'team' ? part.id : '')
  const ofMatch = (column: AnyColumn) => part && eq(column, part.kind === 'match' ? part.id : '')

  for (const { id, kind, name, createdAt, captain, updatedAt, ...row } of tx.select().from(team).where(ofTeam(team.id)).all()) {
    const pages = readTeamPages(row.pages)
    add({ kind: 'team', key: id, value: { kind, name, createdAt: createdAt ?? 0, captain, ...(pages && { pages }) } }, updatedAt)
  }

  const links = groupBy(
    tx
      .select({ playerId: teamAccount.playerId, at: teamAccount.updatedAt, region: account.region, name: account.name, tag: account.tag })
      .from(teamAccount)
      .innerJoin(account, eq(account.id, teamAccount.accountId))
      .innerJoin(teamPlayer, eq(teamPlayer.id, teamAccount.playerId))
      .where(ofTeam(teamPlayer.teamId))
      .orderBy(asc(teamAccount.position))
      .all(),
    ({ playerId }) => playerId,
  )
  const own = toAccounts(ownAccounts(tx))
  const players = tx.select().from(teamPlayer).where(ofTeam(teamPlayer.teamId)).orderBy(asc(teamPlayer.position), asc(teamPlayer.id)).all()
  for (const rows of groupBy(players, ({ teamId }) => teamId).values()) {
    const places = placesOf(rows.map(({ id }) => last('player', id)?.value.place))
    for (const [i, { id, teamId, name, role, substitute, me, updatedAt }] of rows.entries()) {
      const known = last('player', id)?.value
      const theirs = links.get(id) ?? []
      const value = { team: teamId, name, role, substitute, place: places[i]! }
      if (!me) add({ kind: 'player', key: id, value: { ...value, accounts: toAccounts(theirs) } }, Math.max(updatedAt, ...theirs.map(({ at }) => at)))
      else {
        // In the order that the others know, because each PC of this player may have its own one.
        const keys = (known?.accounts ?? []).map(accountKey)
        const placeOf = (each: EntryAccount) => keys.indexOf(accountKey(each)) + 1 || keys.length + 1
        // One of another player can be an own one too, after the code of somebody else was entered here.
        const ofOthers = new Set(rows.flatMap((other) => links.get(other.id) ?? []).map(accountKey))
        const accounts = own.filter((each) => !ofOthers.has(accountKey(each))).sort((a, b) => placeOf(a) - placeOf(b))
        const entry: Entry = { kind: 'player', key: id, value: { ...value, accounts } }
        // Nothing says when an own account was added or taken away.
        add(entry, known && isSameButAccounts(entry, { ...entry, value: known }) ? null : updatedAt)
      }
    }
  }

  for (const { teamId, text, answers, updatedAt } of tx.select().from(teamPreparation).where(ofTeam(teamPreparation.teamId)).all()) {
    add({ kind: 'note', key: teamId, value: { text, answers: readAnswers(answers) } }, updatedAt)
  }

  const games = groupBy(tx.select().from(fixtureGame).where(ofMatch(fixtureGame.fixtureId)).orderBy(asc(fixtureGame.number)).all(), ({ fixtureId }) => fixtureId)
  for (const row of tx.select().from(fixture).where(ofMatch(fixture.id)).all()) {
    const theirs = games.get(row.id) ?? []
    // A match whose team is deleted still says whose it was, for the day on which the team comes back.
    const known = last('match', row.id)?.value
    const { team: teamId, teamName } = row.teamId === null && known?.team ? known : { team: row.teamId, teamName: row.teamName }
    const { date, league, withDraft, fearless } = row
    const value = { team: teamId, teamName, date, league, withDraft, fearless, lineup: readIds(row.lineup), riotGames: readIds(row.riotGames), games: theirs.map(toGame) }
    const page = readPage(row.page)
    add({ kind: 'match', key: row.id, value: { ...value, ...(row.startsAt !== null && { startsAt: row.startsAt }), ...(page && { page }) } }, Math.max(row.updatedAt, ...theirs.map(({ updatedAt }) => updatedAt)))
  }

  if (part) return found

  if (player !== null) {
    for (const { championId, status, role, rating, goal, plannedAt, updatedAt } of tx.select().from(poolEntry).all()) {
      add({ kind: 'pool', key: `${player}/${championId}`, value: { status, role, rating, goal, plannedAt } }, updatedAt)
    }
  }
  for (const { id, name, meaning, deleted, updatedAt } of tx.select().from(ownLabel).all()) add({ kind: 'ownLabel', key: id, value: { name, meaning, deleted } }, updatedAt)
  for (const { championId, label, value, updatedAt } of tx.select().from(championLabel).all()) add({ kind: 'label', key: `${championId}/${label}`, value: { value } }, updatedAt)
  for (const { id, they, we, deleted, updatedAt } of tx.select().from(answerRule).all()) add({ kind: 'rule', key: id, value: { they, we, deleted } }, updatedAt)
  for (const { id, off, updatedAt } of tx.select().from(teamCheckState).all()) add({ kind: 'check', key: id, value: { off } }, updatedAt)
  const look = readLook(tx)
  if (look) add({ kind: 'check', key: LOOK_KEY, value: look }, look.at)
  for (const { id, fixtureId, updatedAt } of tx.select().from(liveMatch).all()) add({ kind: 'live', key: id, value: { match: fixtureId } }, updatedAt)
  return found
}

const isSameButAccounts = (a: EntryOf<'player'>, b: EntryOf<'player'>) => isSameEntry({ ...a, value: { ...a.value, accounts: [] } }, { ...b, value: { ...b.value, accounts: [] } })

/** As good as not there: nobody has to be told. */
function isNothing(entry: Entry): boolean {
  switch (entry.kind) {
    case 'note':
      return entry.value.text === '' && Object.keys(entry.value.answers).length === 0
    case 'pool':
      return Object.values(entry.value).every((value) => value === null)
    case 'label':
      return entry.value.value === 'none'
    case 'ownLabel':
      return entry.value.deleted
    case 'check':
      return !entry.value.off && entry.key !== LOOK_KEY
    default:
      return false
  }
}

/** What is different here from what both knew last, or null. `comparedAt`: when it was last looked. */
function changeOf(last: Kept | undefined, standing: Standing | undefined, isHere: (team: string) => boolean, comparedAt: number | null, at: number): Change | null {
  if (standing) {
    if (last ? !last.deleted && isSameEntry(last, standing) : isNothing(standing)) return null
    return { ...standing, deleted: false, base: last?.version ?? null, at: standing.at ?? at }
  }
  if (!last || last.deleted) return null
  const isDeleted =
    last.kind === 'team'
      ? // The own team cannot be deleted. When it is not here, another one took its place.
        last.value.kind === 'enemy'
      : // What goes with its team comes back with it.
        last.kind === 'player' || last.kind === 'note'
        ? isHere(teamOf(last)!)
        : last.kind === 'live'
          ? // Otherwise it was closed here alone, or its match is not here. spec: TEAM-008.S5
            last.removedAt !== null
          : // The rows of all others stay. A pool that is not here is the one of somebody else.
            last.kind === 'match'
  const { kind, key, value, version, removedAt } = last
  return isDeleted ? ({ kind, key, value, deleted: true, base: version, at: removedAt ?? comparedAt ?? at } as Change) : null
}

// ---- storing something here

const ownTeam = (tx: Reader) => tx.select().from(team).where(eq(team.kind, 'own')).get()

/**
 * "Me" is the player the code was made for, whose accounts are the own ones. Whoever it was before keeps the accounts that the
 * others know, or those that were theirs here. spec: TEAM-007.S8
 */
function settleMe(tx: Tx, player: string | null, at: number): void {
  const members = tx.select({ id: teamPlayer.id, me: teamPlayer.me }).from(teamPlayer).innerJoin(team, eq(team.id, teamPlayer.teamId)).where(eq(team.kind, 'own')).all()
  const next = members.find(({ id }) => id === player)
  if (!next || next.me) return
  const kept = readKept(tx)
  for (const { id } of members.filter(({ me }) => me)) {
    const last = kept.get(entryId({ kind: 'player', key: id }))
    tx.update(teamPlayer).set({ me: false }).where(eq(teamPlayer.id, id)).run()
    setAccounts(tx, id, last?.kind === 'player' ? last.value.accounts : ownAccounts(tx), at)
  }
  tx.update(teamPlayer).set({ me: true }).where(eq(teamPlayer.id, next.id)).run()
  setAccounts(tx, next.id, [], at)
}

function setAccounts(tx: Tx, playerId: string, accounts: EntryAccount[], at: number): void {
  const before = tx
    .select({ id: account.id, region: account.region, name: account.name, tag: account.tag })
    .from(teamAccount)
    .innerJoin(account, eq(account.id, teamAccount.accountId))
    .where(eq(teamAccount.playerId, playerId))
    .orderBy(asc(teamAccount.position))
    .all()
  if (before.map(accountKey).join() === accounts.map(accountKey).join()) return
  const idOf = findAccounts(tx, at)
  tx.delete(teamAccount).where(eq(teamAccount.playerId, playerId)).run()
  for (const [position, accountId] of [...new Set(accounts.map(idOf))].entries()) {
    tx.insert(teamAccount).values({ id: randomUUID(), playerId, accountId, position, updatedAt: at }).run()
  }
  cleanUp(tx, before.map(({ id }) => id), at)
}

/** Stores it here as it stands there. */
function put(tx: Tx, entry: Entry, at: number, player: string | null): void {
  const { key } = entry
  const isTeam = (id: string) => tx.select({ id: team.id }).from(team).where(eq(team.id, id)).get() !== undefined
  switch (entry.kind) {
    case 'team': {
      const { kind, name, createdAt, captain, pages } = entry.value
      // What an app of an older version left out stays, and is given once more.
      const values = { name, createdAt, captain, ...(pages && { pages: JSON.stringify(pages) }), updatedAt: at }
      if (isTeam(key)) {
        tx.update(team).set(values).where(eq(team.id, key)).run()
        return
      }
      // spec: SCOUT-003 — there is only one.
      if (kind === 'own' && ownTeam(tx)) return
      tx.insert(team).values({ id: key, kind, kept: false, ...values }).run()
      // What went with it, or came before it.
      for (const last of readKept(tx).values()) {
        if (last.deleted) continue
        if ((last.kind === 'player' || last.kind === 'note') && teamOf(last) === key) put(tx, last, last.at, player)
        if (last.kind === 'match' && last.value.team === key) {
          tx.update(fixture).set({ teamId: key, teamName: last.value.teamName }).where(and(eq(fixture.id, last.key), isNull(fixture.teamId))).run()
        }
      }
      return
    }
    case 'player': {
      const { team: teamId, name, role, substitute, place, accounts } = entry.value
      if (!isTeam(teamId)) return
      const values = { teamId, name, role, substitute, position: place, updatedAt: at }
      tx.insert(teamPlayer).values({ id: key, me: false, ...values }).onConflictDoUpdate({ target: teamPlayer.id, set: values }).run()
      if (key === player) settleMe(tx, player, at)
      const isMe = tx.select({ me: teamPlayer.me }).from(teamPlayer).where(eq(teamPlayer.id, key)).get()!.me
      if (!isMe) setAccounts(tx, key, accounts, at)
      return
    }
    case 'note': {
      if (!isTeam(key)) return
      const values = { text: entry.value.text, answers: JSON.stringify(entry.value.answers), updatedAt: at }
      tx.insert(teamPreparation).values({ id: randomUUID(), teamId: key, createdAt: at, ...values }).onConflictDoUpdate({ target: teamPreparation.teamId, set: values }).run()
      return
    }
    case 'match': {
      const { team: wanted, teamName, date, league, withDraft, fearless, lineup, riotGames, games, startsAt, page } = entry.value
      const before = tx.select({ date: fixture.date, teamId: fixture.teamId, riotGames: fixture.riotGames, startsAt: fixture.startsAt }).from(fixture).where(eq(fixture.id, key)).get()
      // Filled in from Riot here, while somebody entered something by hand: it is looked for once more. spec: TEAM-007.S11
      const isLost = before !== undefined && readIds(before.riotGames).some((game) => !riotGames.includes(game))
      const teamId = wanted !== null && isTeam(wanted) ? wanted : null
      const gone = teamId === null && wanted !== null ? readKept(tx).get(entryId({ kind: 'team', key: wanted })) : undefined
      // An app of an older version moved it and knows no time: the time of day stays, and it counts as entered by hand. spec: IMP-003.S4, IMP-010.S2
      const begins = startsAt ?? (before?.startsAt && before.date !== date ? (momentOf(date, clockOf(before.startsAt)) ?? undefined) : undefined)
      const values = {
        ...{ teamId, teamName: gone?.kind === 'team' ? gone.value.name : teamName, date, league, withDraft, fearless, updatedAt: at },
        ...{ lineup: JSON.stringify(lineup), riotGames: JSON.stringify(riotGames) },
        // As with the pages of a team.
        ...(begins !== undefined && { startsAt: begins }),
        ...(page && { page: JSON.stringify(page) }),
        // spec: MATCH-011 — of another day or another team Riot has other games.
        ...(before && (before.date !== date || before.teamId !== teamId || isLost) && { lookedAt: null }),
      }
      tx.insert(fixture).values({ id: key, ...values }).onConflictDoUpdate({ target: fixture.id, set: values }).run()
      tx.delete(fixtureGame).where(and(eq(fixtureGame.fixtureId, key), notInArray(fixtureGame.number, games.map(({ number }) => number)))).run()
      for (const game of games) {
        const set = { ...entered(game), riotGame: game.riotGame ?? null, updatedAt: at }
        const target = [fixtureGame.fixtureId, fixtureGame.number]
        tx.insert(fixtureGame).values({ id: randomUUID(), fixtureId: key, number: game.number, ...set }).onConflictDoUpdate({ target, set }).run()
      }
      return
    }
    case 'pool': {
      const [owner, champion] = key.split('/')
      // spec: TEAM-007.S3, A-362 — the one of somebody else is only read. The own note stays here.
      if (owner !== player) return
      const values = { ...entry.value, updatedAt: at }
      tx.insert(poolEntry).values({ id: randomUUID(), championId: Number(champion), note: '', ...values }).onConflictDoUpdate({ target: poolEntry.championId, set: values }).run()
      return
    }
    case 'ownLabel': {
      const values = { ...entry.value, updatedAt: at }
      tx.insert(ownLabel).values({ id: key, ...values }).onConflictDoUpdate({ target: ownLabel.id, set: values }).run()
      return
    }
    case 'label': {
      const [champion] = key.split('/', 1)
      const values = { ...entry.value, updatedAt: at }
      const target = [championLabel.championId, championLabel.label]
      tx.insert(championLabel).values({ championId: Number(champion), label: key.slice(champion!.length + 1), ...values }).onConflictDoUpdate({ target, set: values }).run()
      return
    }
    case 'rule': {
      const values = { ...entry.value, updatedAt: at }
      tx.insert(answerRule).values({ id: key, ...values }).onConflictDoUpdate({ target: answerRule.id, set: values }).run()
      return
    }
    case 'check': {
      const { off } = entry.value
      if (key === LOOK_KEY) return saveLook(tx, { ...entry.value, at: entry.value.at ?? at })
      const values = { off, updatedAt: at }
      tx.insert(teamCheckState).values({ id: key, ...values }).onConflictDoUpdate({ target: teamCheckState.id, set: values }).run()
      return
    }
    case 'live': {
      const { match } = entry.value
      // Whatever was live before is not any more, also when this one was deleted here.
      if (!tx.select({ id: fixture.id }).from(fixture).where(eq(fixture.id, match)).get()) return void tx.delete(liveMatch).run()
      const values = { fixtureId: match, updatedAt: at }
      tx.insert(liveMatch).values({ id: key, ...values }).onConflictDoUpdate({ target: liveMatch.id, set: values }).run()
    }
  }
}

/** The rows of the other kinds stay, and say themselves that they do not count any more. */
function takeAway(tx: Tx, { kind, key }: Entry, at: number): void {
  if (kind === 'match') removeFixture(tx, key, at)
  if (kind === 'note') removeNotesOf(tx, key)
  if (kind === 'live') tx.delete(liveMatch).run()
  // spec: TEAM-007.S4, SCOUT-009 — the own team stays, whatever somebody else did to it.
  if (kind === 'team' && ownTeam(tx)?.id !== key) cleanUp(tx, removeTeam(tx, key, at), at)
  if (kind === 'player') {
    setAccounts(tx, key, [], at)
    tx.delete(teamPlayer).where(eq(teamPlayer.id, key)).run()
  }
}

/**
 * Two people wrote the same notes: both stay, and count as changed here on top of what is there. What both would be too long for
 * stays as it is here, and the history keeps what was there. False when it is not known what both began with. spec: TEAM-008.S7
 */
function mergeHere(tx: Tx, last: Kept | undefined, here: Standing | undefined, there: News, at: number): boolean {
  if (there.kind !== 'note' || there.deleted || here?.kind !== 'note' || last?.kind !== 'note' || last.deleted) return false
  put(tx, { ...there, value: mergeNotes(last.value, here.value, there.value) ?? here.value }, at, null)
  keep(tx, there)
  return true
}

/**
 * Gives the players of these teams the places that the others know, in the order in which they stand here. A form only counts
 * them, and between such numbers a place that comes from elsewhere would stand for another one. Before anything is taken, because
 * afterwards the places are of both. spec: TEAM-007.S1
 */
function align(tx: Tx, standing: Map<string, Standing>, news: Entry[]): void {
  const teams = new Set(news.flatMap((each) => (each.kind === 'player' ? each.value.team : [])))
  for (const each of standing.values()) {
    if (each.kind !== 'player' || !teams.has(each.value.team)) continue
    const { place } = each.value
    tx.update(teamPlayer).set({ position: place }).where(and(eq(teamPlayer.id, each.key), ne(teamPlayer.position, place))).run()
  }
}

const settle = (tx: Tx, news: News, player: string | null) => (news.deleted ? takeAway(tx, news, news.at) : put(tx, news, news.at, player))

/** As it is there, with what was changed here later. The accounts of both are put together elsewhere. Null: here is nothing newer. */
function withNewer<Found extends News>(there: Found, here: Standing | undefined): Found | null {
  if (!here || here.at === null || here.at <= there.at) return null
  if (there.kind === 'team' && here.kind === 'team') {
    return { ...there, at: here.at, value: { ...there.value, name: here.value.name || there.value.name, captain: here.value.captain ?? there.value.captain, ...(here.value.pages && { pages: here.value.pages }) } }
  }
  if (there.kind !== 'player' || here.kind !== 'player') return null
  const { name, role, substitute } = here.value
  return { ...there, at: here.at, value: { ...there.value, name, role, substitute } }
}

// ---- an app that joins. spec: TEAM-007.S5

/** Gives teams and players the IDs that they have for the others, wherever they stand. */
function rename(tx: Tx, ids: Map<string, string>): void {
  // The rows that refer to them change one after the other.
  tx.run(sql`pragma defer_foreign_keys = on`)
  for (const [from, to] of ids) {
    if (from === to) continue
    tx.update(team).set({ id: to }).where(eq(team.id, from)).run()
    tx.update(teamPlayer).set({ teamId: to }).where(eq(teamPlayer.teamId, from)).run()
    tx.update(fixture).set({ teamId: to }).where(eq(fixture.teamId, from)).run()
    tx.update(teamPreparation).set({ teamId: to }).where(eq(teamPreparation.teamId, from)).run()
    tx.update(aiAnalysis).set({ teamId: to }).where(eq(aiAnalysis.teamId, from)).run()
    tx.update(aiAnalysis).set({ ownTeamId: to }).where(eq(aiAnalysis.ownTeamId, from)).run()
    tx.update(teamPlayer).set({ id: to }).where(eq(teamPlayer.id, from)).run()
    tx.update(teamAccount).set({ playerId: to }).where(eq(teamAccount.playerId, from)).run()
    tx.update(team).set({ captain: to }).where(eq(team.captain, from)).run()
  }
  for (const { id, lineup } of tx.select({ id: fixture.id, lineup: fixture.lineup }).from(fixture).all()) {
    const next = JSON.stringify(readIds(lineup).map((each) => ids.get(each) ?? each))
    if (next !== lineup) tx.update(fixture).set({ lineup: next }).where(eq(fixture.id, id)).run()
  }
}

/**
 * Whether the team that came is here already under another ID. Then it gets the shared one, like those of its players who have an
 * account in common. Everybody else stays: in the team, or in one of their own when it is the own team. Returns the accounts
 * that only this app knew, by player, and the new IDs, or null when it is a new team.
 */
function join(tx: Tx, incoming: EntryOf<'team'>, people: EntryOf<'player'>[], standing: Map<string, Standing>, kept: Map<string, Kept>, player: string | null, leftover: string, at: number): { extra: Map<string, EntryAccount[]>; ids: Map<string, string> } | null {
  const members = [...standing.values()].filter((each) => each.kind === 'player')
  const teams = tx
    .select()
    .from(team)
    .where(eq(team.kind, incoming.value.kind))
    .all()
    // One that is shared already is another team.
    .filter(({ id }) => !kept.has(entryId({ kind: 'team', key: id })))
    .map(({ id }) => ({ id, players: members.filter(({ value }) => value.team === id).map(({ key, value }) => ({ id: key, accounts: value.accounts })) }))
  const there = people.map(({ key, value }) => ({ id: key, accounts: value.accounts }))
  const found = incoming.value.kind === 'own' ? teams[0] : sameTeam(teams, there)
  if (!found) return null

  const me = tx.select({ id: teamPlayer.id }).from(teamPlayer).where(and(eq(teamPlayer.teamId, found.id), eq(teamPlayer.me, true))).get()?.id
  // Whoever uses this app is the player of its code, whatever their accounts say.
  const asShared = (id: string) => (id === me && there.some((each) => each.id === player) ? player! : id)
  const same = samePlayers(found.players.map((each) => ({ ...each, id: asShared(each.id) })), there)
  const ids = new Map([[found.id, incoming.key]])
  const extra = new Map<string, EntryAccount[]>()
  const shared = new Set(there.flatMap(({ accounts }) => accounts).map(accountKey))
  const others: string[] = []
  for (const { id, accounts } of found.players) {
    const other = same.get(asShared(id))
    const unshared = accounts.filter((each) => !shared.has(accountKey(each)))
    if (other) {
      ids.set(id, other.id)
      if (id !== me) extra.set(other.id, unshared)
    } else if (accounts.length > 0 && unshared.length === 0) {
      // All of them are there, with somebody who is found already.
      takeAway(tx, { kind: 'player', key: id } as Entry, at)
    } else others.push(id)
  }
  if (incoming.value.kind === 'own' && others.length > 0) {
    const id = randomUUID()
    tx.insert(team).values({ id, kind: 'enemy', name: leftover, createdAt: at, kept: false, updatedAt: at }).run()
    if (me !== undefined && others.includes(me)) setAccounts(tx, me, ownAccounts(tx), at)
    tx.update(teamPlayer).set({ teamId: id, me: false, updatedAt: at }).where(inArray(teamPlayer.id, others)).run()
  }
  rename(tx, ids)
  return { extra, ids }
}

// ----

/** As it was last. Nothing for one that was never shared. */
export function bringTeamBack(tx: Tx, teamId: string, at: number): void {
  const last = readKept(tx, { kind: 'team', id: teamId }).get(entryId({ kind: 'team', key: teamId }))
  if (last) put(tx, last, at, null)
}

/** `write` runs a change that touches no games of Riot. `changed` is called when matches of accounts may have changed. */
export function createEntryStore(db: Db, write: (change: () => void) => void, changed: () => void, renamed: Renamed): EntryStore {
  const state = () => db.select().from(sharedEntryPlace).get()
  const note = (values: Partial<typeof sharedEntryPlace.$inferInsert>) => write(() => void db.update(sharedEntryPlace).set(values).run())
  /** In one step. Teams and players bring accounts, or take them away with their games. */
  function inStep(entries: Entry[], work: (tx: Tx) => void): void {
    if (!entries.some(({ kind }) => kind === 'team' || kind === 'player')) return write(() => db.transaction(work))
    db.transaction(work)
    changed()
  }
  /** What is different here now. */
  function compare(tx: Reader, player: string | null, at: number, part?: Part) {
    const kept = readKept(tx, part)
    const standing = readStanding(tx, kept, player, part)
    const isHere = (id: string) => standing.has(entryId({ kind: 'team', key: id }))
    const comparedAt = state()?.comparedAt ?? null
    return { kept, standing, changeOf: (id: string) => changeOf(kept.get(id), standing.get(id), isHere, comparedAt, at) }
  }

  /** Of the enemy of a match, as the team is called now, or was last. */
  function nameOf({ team: teamId, teamName }: EntryOf<'match'>['value']): string {
    if (teamId === null) return teamName
    const last = readKept(db, { kind: 'team', id: teamId }).get(entryId({ kind: 'team', key: teamId }))
    return db.select({ name: team.name }).from(team).where(eq(team.id, teamId)).get()?.name ?? (last?.kind === 'team' ? last.value.name : teamName)
  }

  return {
    begin({ databaseId, player, place }, at) {
      const known = state()
      if (known?.databaseId === databaseId && known.player === player && BigInt(known.place) <= BigInt(place)) return known.place
      const before = known?.lastPlayer ?? null
      const values = { databaseId, player, lastPlayer: player ?? before, place: '0', comparedAt: null, updatedAt: at }
      inStep([{ kind: 'team' } as Entry], (tx) => {
        // What was only taken for the player before is not the pool of this one. spec: TEAM-003.S6
        if (before !== null && player !== null && before !== player) {
          const kept = readKept(tx)
          const standing = readStanding(tx, kept, before)
          for (const { id, championId, note } of tx.select().from(poolEntry).all()) {
            const [last, here] = [kept, standing].map((all) => all.get(entryId({ kind: 'pool', key: `${before}/${championId}` })))
            if (note === '' && last && here && isSameEntry(last, here)) tx.delete(poolEntry).where(eq(poolEntry.id, id)).run()
          }
        }
        settleMe(tx, player, at)
        tx.delete(sharedEntry).run()
        tx.insert(sharedEntryPlace).values({ id: 'entries', ...values }).onConflictDoUpdate({ target: sharedEntryPlace.id, set: values }).run()
      })
      return '0'
    },

    player: () => state()?.lastPlayer ?? null,

    unknown(news) {
      const versions = new Map(db.select({ kind: sharedEntry.kind, key: sharedEntry.key, version: sharedEntry.version }).from(sharedEntry).all().map((row) => [entryId(row), row.version]))
      return news.filter((each) => (versions.get(entryId(each)) ?? 0) < each.version)
    },

    accountsOfMe(news, player) {
      const mine = news.find((each) => each.kind === 'player' && each.key === player && !each.deleted) as (News & EntryOf<'player'>) | undefined
      if (!mine) return { added: [], gone: [] }
      const kept = readKept(db).get(entryId(mine)) as EntryOf<'player'> | undefined
      const keysOf = (accounts: EntryAccount[] = []) => new Set(accounts.map(accountKey))
      const [own, before, now] = [keysOf(ownAccounts(db)), keysOf(kept?.value.accounts), keysOf(mine.value.accounts)]
      return {
        added: mine.value.accounts.filter((each) => !own.has(accountKey(each)) && !before.has(accountKey(each))),
        // spec: A-363 — nobody else decides that.
        gone: mine.mine ? ownAccounts(db).flatMap((each) => (before.has(accountKey(each)) && !now.has(accountKey(each)) ? each.id : [])) : [],
      }
    },

    take(news, player, leftover, at) {
      // An app that joins takes the shared teams as they are. Later two people can enter the same enemy, and the last change counts.
      const isJoining = state()?.place === '0'
      inStep(news, (tx) => {
        let now = compare(tx, player, at)
        align(tx, now.standing, news)
        /** Those of a team that is here under another ID. */
        const joined = new Set<string>()
        /** Those of them that may have been changed here later than there. */
        const open = new Set<string>()
        const extra = new Map<string, EntryAccount[]>()
        for (const each of news) {
          const id = entryId(each)
          // Given meanwhile.
          if ((now.kept.get(id)?.version ?? 0) >= each.version) continue
          if (each.kind === 'team' && !each.deleted && !now.standing.has(id)) {
            const people = news.filter((other) => other.kind === 'player' && !other.deleted && other.value.team === each.key) as (News & EntryOf<'player'>)[]
            const found = join(tx, each, people, now.standing, now.kept, player, leftover, at)
            if (found) {
              // The own team is joined once, and then it is the shared one.
              if (!isJoining && each.value.kind === 'enemy') for (const part of [each, ...people]) open.add(entryId(part))
              joined.add(id)
              renamed.note(found.ids)
              for (const [key, accounts] of found.extra) extra.set(key, accounts)
              for (const person of people) joined.add(entryId(person))
              now = compare(tx, player, at)
            }
          }
          const standing = now.standing.get(id)
          const change = joined.has(id) ? null : now.changeOf(id)
          // Of the own accounts nobody else decides, so they are no reason to leave the rest of the player as it is.
          const last = (now.kept.get(id) ?? each) as Entry
          const onlyAccounts = each.key === player && standing?.kind === 'player' && last.kind === 'player' && isSameButAccounts(standing, last)
          if (change && !onlyAccounts) {
            if (!isAsSent(change, each)) {
              mergeHere(tx, now.kept.get(id), standing, each, at)
              continue
            }
          } else settle(tx, (open.has(id) && withNewer(each, standing)) || each, player)
          keep(tx, each)
          // Its players and notes went with it.
          if (each.kind === 'team' && each.deleted && standing) now = compare(tx, player, at)
          const more = each.kind === 'player' && !each.deleted ? (extra.get(each.key) ?? []) : []
          if (more.length > 0 && each.kind === 'player') setAccounts(tx, each.key, [...each.value.accounts, ...more], at)
        }
      })
    },

    taken: (place, at) => note({ place, updatedAt: at }),

    changes(player, at) {
      const { kept, standing, changeOf } = compare(db, player, at)
      const own = [...standing.values()].find((each) => each.kind === 'team' && each.value.kind === 'own')
      // spec: TEAM-007.S6 — the first own team is the one in which the code knows its player.
      const waits = own !== undefined && !kept.has(entryId(own)) && !(player !== null && standing.has(entryId({ kind: 'player', key: player })))
      return [...new Set([...standing.keys(), ...kept.keys()])].flatMap((id) => {
        const change = changeOf(id)
        return change === null || (waits && teamOf(change) === own.key) ? [] : change
      })
    },

    given(sent, answers, player, at) {
      const pairs = sent.flatMap((change) => {
        const answer = answers.get(entryId(change))
        return answer ? { change, answer, isMine: isAsSent(change, answer) } : []
      })
      let [overtaken, left] = [false, false]
      inStep(pairs.filter(({ isMine }) => !isMine).map(({ change }) => change), (tx) => {
        const now = pairs.every(({ isMine }) => isMine) ? null : compare(tx, player, at)
        if (now) align(tx, now.standing, pairs.filter(({ isMine }) => !isMine).map(({ answer }) => answer))
        for (const { change, answer, isMine } of pairs) {
          if (isMine) keep(tx, answer)
          else {
            const standing = now!.standing.get(entryId(change))
            const last = now!.kept.get(entryId(change))
            if (mergeHere(tx, last, standing, answer, at)) {
              left = true
              continue
            }
            // Changed once more meanwhile: that is given the next time.
            if (change.deleted ? standing : !standing || !isSameEntry(standing, change)) continue
            settle(tx, answer, player)
            // What only came from Riot is no change of this player. It is looked for once more. spec: TEAM-007.S11
            const isByHand = change.kind !== 'match' || !last || change.at > last.at
            keep(tx, answer, isByHand ? (answer.writer ?? (answer.mine ? undefined : answer.by)) : undefined)
            overtaken = true
          }
        }
      })
      return { overtaken, left }
    },

    done: (at) => note({ comparedAt: at, updatedAt: at }),

    news(kind, id, at) {
      const { kept, standing, changeOf } = compare(db, null, at, { kind, id })
      const before = [...kept.values()]
      const own = [...new Set([...kept.keys(), ...standing.keys()])].flatMap((each) => changeOf(each) ?? [])
      const last = [...own.map((change) => ({ by: null, at: change.at })), ...before.map((each) => ({ by: each.mine ? null : each.by, at: each.at }))].sort((a, b) => b.at - a.at)[0]
      const overtakenBy = before.find(({ overtakenBy }) => overtakenBy !== null)?.overtakenBy ?? null
      return last ? { ...last, isShared: kept.has(entryId({ kind, key: id })), overtakenBy } : null
    },

    read: (kind, id) => write(() => void db.update(sharedEntry).set({ overtakenBy: null }).where(ofPart({ kind, id })).run()),

    overtakenOn: (page) => db.select({ by: sharedEntry.overtakenBy }).from(sharedEntry).where(and(inArray(sharedEntry.kind, ENTRY_PAGES[page]), ne(sharedEntry.key, LOOK_KEY), isNotNull(sharedEntry.overtakenBy))).get()?.by ?? null,

    readOn: (page) => write(() => void db.update(sharedEntry).set({ overtakenBy: null }).where(inArray(sharedEntry.kind, ENTRY_PAGES[page])).run()),

    deleted(kind, at) {
      const here = new Set(db.select({ id: kind === 'team' ? team.id : fixture.id }).from(kind === 'team' ? team : fixture).all().map(({ id }) => id))
      const gone = (db.select().from(sharedEntry).where(eq(sharedEntry.kind, kind)).all() as Kept[]).filter(({ key }) => !here.has(key))
      const found = gone.flatMap((each): DeletedEntry[] => {
        if (each.deleted && each.at <= at - BACK_DAYS * DAY) return []
        const when = each.deleted ? { by: each.mine ? null : each.by, at: each.at } : { by: null, at: null }
        if (each.kind === 'match') return [{ id: each.key, name: nameOf(each.value), date: each.value.date, ...when }]
        // spec: SCOUT-003 — the own team cannot be deleted.
        return each.kind === 'team' && each.value.kind === 'enemy' ? [{ id: each.key, name: each.value.name, date: null, ...when }] : []
      })
      return found.sort((a, b) => (b.at ?? at) - (a.at ?? at))
    },

    bringBack(kind, id, at) {
      const last = readKept(db).get(entryId({ kind, key: id }))
      if (last) inStep([last], (tx) => put(tx, last, at, null))
    },

    movesLoads(news) {
      if (news.some(({ kind }) => kind !== 'match' && kind !== 'note' && kind !== 'live')) return true
      return news.some((each) => {
        if (each.kind !== 'match') return false
        const last = readKept(db, { kind: 'match', id: each.key }).get(entryId(each)) as (Kept & EntryOf<'match'>) | undefined
        if (!last || last.deleted || each.deleted) return true
        const of = ({ team, date, lineup, riotGames }: EntryOf<'match'>['value']) => JSON.stringify([team, date, lineup, riotGames])
        return of(last.value) !== of(each.value)
      })
    },

    isLiveMine() {
      const last = db.select().from(sharedEntry).where(eq(sharedEntry.kind, 'live')).get() as (Kept & EntryOf<'live'>) | undefined
      const here = db.select({ match: liveMatch.fixtureId }).from(liveMatch).get()
      // Another one than the others know of was set live here just now.
      return !last || last.deleted || last.mine || last.value.match !== here?.match
    },

    poolOf(player) {
      return [...readKept(db).values()].flatMap((each) => {
        const [owner, champion] = each.key.split('/')
        return each.kind === 'pool' && !each.deleted && owner === player ? { ...each.value, championId: Number(champion) } : []
      })
    },
  }
}
