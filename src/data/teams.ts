// The teams, and the accounts that only they need. spec: SCOUT-010, ADR-0006
import { and, asc, eq, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { randomUUID } from 'node:crypto'
import { sameRiotId, type Role } from '../core/match'
import type { TeamPages } from '../core/leagueMatch'
import type { RegionId } from '../core/regions'
import { parseRiotId } from '../core/rules'
import { isDay, mergeTeam, type TeamInput, type TeamKind, type TeamMatch } from '../core/team'
import { removeAnalysesOf } from './ask'
import { moveGuest } from './guestAccounts'
import { readTeamPages } from './leagues'
import { removeNotesOf } from './preparation'
import type { Renamed } from './renamed'
import { askAnew, moveLooks, movePast, moveSeen, withRanks, type AccountRow } from './ranks'
import { account, accountRank, fixture, guestAccount, mastery, match, matchCourse, matchKills, matchMeasure, matchPlayer, matchRaw, pastRank, rankLook, rankSeen, sharedEntry, sharedRequest, syncJob, team, teamAccount, teamPlayer } from './schema'

type Db = ReturnType<typeof drizzle>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export interface StoredPlayer {
  id: string
  name: string
  /** The chosen one. */
  role: Role | null
  substitute: boolean
  me: boolean
  captain: boolean
  /** In the order they were entered. None for `me`: there the own accounts that are not removed count. */
  accounts: AccountRow[]
}

export interface StoredTeam {
  id: string
  kind: TeamKind
  name: string
  /** When it was entered. */
  createdAt: number
  /** The matches against it, in no particular order. */
  matches: Omit<TeamMatch, 'daysLeft'>[]
  lookedAt: number | null
  renewedAt: number | null
  /** spec: SCOUT-022 */
  wholeSeason: boolean
  /** What the leagues call it. Missing: nobody ever entered it. spec: IMP-001, IMP-008 */
  pages?: TeamPages
  players: StoredPlayer[]
}

/** What somebody else waits for, and this app loads. spec: TEAM-006 */
export interface AcceptedRequest {
  /** By the clock of this PC. */
  askedAt: number
  /** Every match of the season. */
  whole: boolean
  /** And the course of each. */
  courses: boolean
}

export interface TeamStore {
  /** Every team, in no particular order, with its players in the order they were entered. */
  list(): Promise<StoredTeam[]>
  /**
   * Adds or changes a team, and returns its ID. It needs no connection. `before`: as it was when the form was opened; what
   * somebody else changed since then stays. spec: TEAM-007.S10
   */
  save(input: TeamInput, at: number, before?: TeamInput): Promise<string>
  /** Deletes a team with everything that nobody else needs. No load for it may be running. */
  remove(teamId: string, at: number): Promise<void>
  /** The accounts that a team or a request of the others needs, and that the own update does not load. */
  followed(): Promise<AccountRow[]>
  /** Those that are not done, the oldest first. */
  requests(): Promise<(AcceptedRequest & { account: AccountRow })[]>
  /** Finds the account by its Riot ID, or adds it, and returns its ID. It stays as long as the request is known here. */
  accept(name: { region: RegionId; name: string; tag: string }, request: AcceptedRequest & { seasonFrom: number }, at: number): Promise<string>
  requestsDone(accountIds: string[], at: number): Promise<void>
  /** Forgets those that were done before, with what nobody else needs. */
  dropRequests(before: number, at: number): Promise<void>
  /** Riot says that two rows are one person. The one that goes must not be an own account. */
  replaceAccount(oldId: string, newId: string, at: number): Promise<void>
  /**
   * The player typed the right Riot ID for one that was wrong: every team that had the wrong one gets the row of that
   * person, which may be a new one. No row becomes another person. No load for these teams may be running.
   */
  correct(accountId: string, found: Person, region: RegionId, at: number): Promise<{ id: string; existed: boolean }>
  /** Whether a team that has this account has the person somewhere else already, so that a correction would be one too many. */
  holds(accountId: string, found: Person, region: RegionId): Promise<boolean>
  /** Sets `checkedAt` and `listedFrom`, but not of an account that has become an own one in the meantime. */
  accountChecked(accountId: string, at: number, listedFrom: number | null): Promise<void>
  setRole(playerId: string, role: Role | null, at: number): Promise<void>
  /** Every player of the team was looked at. */
  looked(teamId: string, at: number): Promise<void>
  /** The player of the app asked for a new look (SCOUT-008.S3). */
  /** `wholeSeason`: from now on not only the newest games. */
  renew(teamId: string, at: number, wholeSeason?: boolean): Promise<void>
}

/** Somebody as Riot describes them. */
export interface Person {
  /** Null for somebody Riot was not asked about yet. */
  puuid: string | null
  name: string
  tag: string
}

type Row = typeof account.$inferSelect

export const isShown = (row: Pick<Row, 'own' | 'removedAt'>) => row.own && row.removedAt === null
/** The accounts of a team, and those that are loaded for the others. Only of these the others learn. spec: TEAM-006, LOOK-003.S4 */
export const OF_TEAMS = sql`(select ${teamAccount.accountId} from ${teamAccount} union select ${sharedRequest.accountId} from ${sharedRequest})`
/** All that stay although they are no own ones. spec: SCOUT-010, LOOK-003 */
const NEEDED = sql`(select ${guestAccount.accountId} from ${guestAccount} union select ${teamAccount.accountId} from ${teamAccount} union select ${sharedRequest.accountId} from ${sharedRequest})`
/** Which of several rows with the same name is linked: an own one rather than one of another team. */
const rank = (row: Pick<Row, 'own' | 'removedAt'>) => (isShown(row) ? 0 : row.own ? 1 : 2)

/** Without a player ID only the name can tell, like when an account is added. */
export const isPerson = (row: Row, found: Person, region: RegionId) =>
  row.puuid === null || found.puuid === null ? row.region === region && sameRiotId(`${row.name}#${row.tag}`, `${found.name}#${found.tag}`) : row.puuid === found.puuid

/** spec: SCOUT-009.S3 — a match stays as long as somebody else played it. */
function deleteUnused(tx: Tx, matchIds: string[]): void {
  for (const matchId of new Set(matchIds)) {
    const linked = tx
      .select({ id: matchPlayer.id })
      .from(matchPlayer)
      .where(and(eq(matchPlayer.matchId, matchId), isNotNull(matchPlayer.accountId)))
      .limit(1)
      .get()
    // Somebody who still has it on their list played it too.
    const listed = tx
      .select({ id: syncJob.id })
      .from(syncJob)
      .innerJoin(match, eq(match.riotId, syncJob.riotMatchId))
      .where(eq(match.id, matchId))
      .limit(1)
      .get()
    if (linked || listed) continue
    tx.delete(matchCourse).where(eq(matchCourse.matchId, matchId)).run()
    tx.delete(matchKills).where(eq(matchKills.matchId, matchId)).run()
    tx.delete(matchRaw).where(eq(matchRaw.matchId, matchId)).run()
    tx.delete(matchMeasure).where(eq(matchMeasure.matchId, matchId)).run()
    tx.delete(matchPlayer).where(eq(matchPlayer.matchId, matchId)).run()
    tx.delete(match).where(eq(match.id, matchId)).run()
  }
}

/** Of these accounts, deletes those that are no own ones and that no team and no guest needs any more. */
export function cleanUp(tx: Tx, accountIds: string[], at: number): void {
  const unused = tx
    .select({ id: account.id })
    .from(account)
    .where(and(inArray(account.id, accountIds), eq(account.own, false), sql`${account.id} not in ${NEEDED}`))
    .all()
    .map(({ id }) => id)
  if (unused.length === 0) return
  const played = tx.select({ id: matchPlayer.matchId }).from(matchPlayer).where(inArray(matchPlayer.accountId, unused)).all()
  // And stored ones that were only on their list, because somebody else had played them as well.
  const listed = tx
    .select({ id: match.id })
    .from(syncJob)
    .innerJoin(match, eq(match.riotId, syncJob.riotMatchId))
    .where(inArray(syncJob.accountId, unused))
    .all()
  tx.update(matchPlayer).set({ accountId: null, updatedAt: at }).where(inArray(matchPlayer.accountId, unused)).run()
  tx.delete(mastery).where(inArray(mastery.accountId, unused)).run()
  tx.delete(accountRank).where(inArray(accountRank.accountId, unused)).run()
  tx.delete(rankSeen).where(inArray(rankSeen.accountId, unused)).run()
  tx.delete(rankLook).where(inArray(rankLook.accountId, unused)).run()
  tx.delete(pastRank).where(inArray(pastRank.accountId, unused)).run()
  tx.delete(syncJob).where(inArray(syncJob.accountId, unused)).run()
  tx.delete(account).where(inArray(account.id, unused)).run()
  deleteUnused(tx, [...played, ...listed].map(({ id }) => id))
}

const newAccount = (name: string, tag: string, region: RegionId, at: number): Row => ({
  ...{ id: randomUUID(), updatedAt: at, name, tag, region, position: 0, own: false, selected: false, notFound: false },
  ...{ puuid: null, checkedAt: null, listedFrom: null, nameCheckedAt: null, masteryAt: null, sideListedAt: null, openedOn: null, followedUntil: null, level: null, levelAt: null, icon: null, removedAt: null },
  ...{ normalsWanted: 0, normalsEnd: false, pastAskedAt: null, pastLoadedAt: null },
})

/** Finds accounts by their Riot IDs, or adds those that only a team needs. spec: SCOUT-004 */
export function findAccounts(tx: Tx, at: number): (wanted: Pick<Row, 'region' | 'name' | 'tag'>) => string {
  const { id, region, name, tag, own, removedAt } = account
  const rows = tx.select({ id, region, name, tag, own, removedAt }).from(account).all()
  return ({ region, name, tag }) => {
    const named = rows.filter((row) => row.region === region && sameRiotId(`${row.name}#${row.tag}`, `${name}#${tag}`))
    const found = named.sort((a, b) => rank(a) - rank(b))[0]
    if (found) return found.id
    const row = newAccount(name, tag, region, at)
    tx.insert(account).values(row).run()
    rows.push(row)
    return row.id
  }
}

/** The row of somebody whom Riot, or the player, has described. One that is shown in the sidebar stays as it is. */
export function rowOf(tx: Tx, found: Person, region: RegionId, at: number, rather?: string): string {
  const rows = tx.select().from(account).all().filter((row) => isPerson(row, found, region))
  const same = rows.sort((a, b) => rank(a) - rank(b) || Number(b.id === rather) - Number(a.id === rather))[0]
  const nameCheckedAt = found.puuid === null ? null : at
  if (!same) {
    const row = { ...newAccount(found.name, found.tag, region, at), puuid: found.puuid, nameCheckedAt }
    tx.insert(account).values(row).run()
    return row.id
  }
  // The sidebar's own update looks after an account that is shown there.
  if (!isShown(same)) tx.update(account).set({ ...found, ...askAnew(tx, same.id, found), notFound: false, nameCheckedAt, updatedAt: at }).where(eq(account.id, same.id)).run()
  return same.id
}

/** When something that the others know as well was deleted here. Without that the last exchange counts. spec: TEAM-007.S4 */
export function noteRemoved(tx: Tx, kind: 'team' | 'player' | 'match', key: string, at: number): void {
  tx.update(sharedEntry).set({ removedAt: at }).where(and(eq(sharedEntry.kind, kind), eq(sharedEntry.key, key))).run()
}

/** Deletes a team with its players and everything that is only about it, and says which accounts they had. spec: SCOUT-009 */
export function removeTeam(tx: Tx, teamId: string, at: number): string[] {
  const players = tx.select({ id: teamPlayer.id }).from(teamPlayer).where(eq(teamPlayer.teamId, teamId)).all().map(({ id }) => id)
  const accounts = tx.select({ id: teamAccount.accountId }).from(teamAccount).where(inArray(teamAccount.playerId, players)).all()
  tx.delete(teamAccount).where(inArray(teamAccount.playerId, players)).run()
  tx.delete(teamPlayer).where(eq(teamPlayer.teamId, teamId)).run()
  // spec: MATCH-005.S3 — its matches stay, with its name.
  removeAnalysesOf(tx, teamId)
  removeNotesOf(tx, teamId)
  const name = tx.select({ name: team.name }).from(team).where(eq(team.id, teamId)).get()?.name
  if (name !== undefined) tx.update(fixture).set({ teamId: null, teamName: name, updatedAt: at }).where(eq(fixture.teamId, teamId)).run()
  tx.delete(team).where(eq(team.id, teamId)).run()
  noteRemoved(tx, 'team', teamId, at)
  return accounts.map(({ id }) => id)
}

/** `changed` is called when matches of accounts may have changed. `bringBack`: a team that somebody else deleted. */
export function createTeamStore(db: Db, changed: () => void, season: () => number | null, renamed: Renamed, bringBack: (tx: Tx, teamId: string, at: number) => void): TeamStore {
  const playersOf = (tx: Tx, teamId: string) =>
    tx.select().from(teamPlayer).where(eq(teamPlayer.teamId, teamId)).orderBy(asc(teamPlayer.position), asc(teamPlayer.id)).all()
  const linksOf = (tx: Tx, playerIds: string[]) =>
    tx.select().from(teamAccount).where(inArray(teamAccount.playerId, playerIds)).orderBy(asc(teamAccount.position)).all()

  /** As the form would show it now. */
  function asInput(tx: Tx, { id, kind, name, captain, ...row }: typeof team.$inferSelect, region: RegionId): TeamInput {
    const pages = readTeamPages(row.pages)
    const players = playersOf(tx, id)
    const links = linksOf(tx, players.map((player) => player.id))
    const rows = new Map(tx.select().from(account).where(inArray(account.id, links.map(({ accountId }) => accountId))).all().map((row) => [row.id, `${row.name}#${row.tag}`]))
    return {
      ...{ id, kind, name, region, ...(pages && { pages }) },
      players: players.map(({ id, name, me, role, substitute }) => ({
        ...{ id, name, me, role, substitute, captain: id === captain },
        riotIds: me ? [] : links.filter(({ playerId }) => playerId === id).map(({ accountId }) => rows.get(accountId)!),
      })),
    }
  }

  /** With the IDs that the team and its players have by now. */
  function asNow(tx: Tx, input: TeamInput): TeamInput {
    const isTeam = (id: string) => tx.select({ id: team.id }).from(team).where(eq(team.id, id)).get() !== undefined
    const isPlayer = (id: string) => tx.select({ id: teamPlayer.id }).from(teamPlayer).where(eq(teamPlayer.id, id)).get() !== undefined
    return {
      ...input,
      id: input.id && renamed.current(input.id, isTeam),
      players: input.players.map((player) => ({ ...player, id: player.id && renamed.current(player.id, isPlayer) })),
    }
  }

  /** spec: SCOUT-004 — the rows of the accounts of a team, with those that exist already, so that nothing is loaded again. */
  function accountsFor(tx: Tx, input: TeamInput, current: Set<string>, at: number): (riotId: string) => string {
    const rows = tx.select().from(account).all()
    return (riotId) => {
      const { name, tag } = parseRiotId(riotId)!
      const named = rows.filter((row) => sameRiotId(`${row.name}#${row.tag}`, `${name}#${tag}`))
      const inRegion = (row: Row) => row.region === input.region
      const found =
        // What the team has already stays, also when it is from another region than the form says now.
        named.find((row) => current.has(row.id) && (inRegion(row) || !row.notFound)) ??
        named.filter(inRegion).sort((a, b) => rank(a) - rank(b))[0]
      if (found) return found.id
      const row = newAccount(name, tag, input.region, at)
      tx.insert(account).values(row).run()
      rows.push(row)
      return row.id
    }
  }

  // `updatedAt` says when the team was changed by hand, so it stays. spec: TEAM-007.S2
  const set = (teamId: string, values: Partial<typeof team.$inferInsert>) => void db.update(team).set(values).where(eq(team.id, teamId)).run()

  return {
    async list() {
      const teams = db.select().from(team).all()
      // Two people may have added one at the same time. spec: TEAM-007.S1
      const players = db.select().from(teamPlayer).orderBy(asc(teamPlayer.position), asc(teamPlayer.id)).all()
      const links = db
        .select({ playerId: teamAccount.playerId, account })
        .from(teamAccount)
        .innerJoin(account, eq(account.id, teamAccount.accountId))
        .orderBy(asc(teamAccount.position))
        .all()
      const ranked = new Map(withRanks(db, links.map((link) => link.account), season()).map((row) => [row.id, row]))
      const matches = db
        .select({ teamId: fixture.teamId, id: fixture.id, date: fixture.date, league: fixture.league })
        .from(fixture)
        .where(isNotNull(fixture.teamId))
        .all()
      const withPages = (text: string | null) => {
        const pages = readTeamPages(text)
        return pages && { pages }
      }
      return teams.map(({ updatedAt, createdAt, league: _, matchDay: __, kept: ___, captain, pages, ...each }) => ({
        ...each,
        ...withPages(pages),
        createdAt: createdAt ?? updatedAt,
        // A day that cannot be read is no day.
        matches: matches.filter((found) => found.teamId === each.id && isDay(found.date)).map(({ teamId: _, ...found }) => found),
        players: players
          .filter(({ teamId }) => teamId === each.id)
          .map(({ id, name, role, substitute, me }) => {
            const accounts = links.filter(({ playerId }) => playerId === id).map((link) => ranked.get(link.account.id)!)
            return { id, name, role, substitute, me, captain: id === captain, accounts }
          }),
      }))
    },

    /** spec: SCOUT-001, SCOUT-003, SCOUT-004 */
    async save(input, at, opened) {
      const teamId = db.transaction((tx) => {
        const [typed, before] = [asNow(tx, input), opened && asNow(tx, opened)]
        // spec: SCOUT-003 — there is only one own team.
        const wanted = typed.kind === 'own' ? eq(team.kind, 'own') : and(eq(team.id, typed.id ?? ''), eq(team.kind, 'enemy'))
        const find = () => tx.select().from(team).where(wanted).get()
        let old = find()
        if (!old && typed.kind === 'enemy' && typed.id !== null) {
          // Somebody else deleted it while the form stood open. Who stores it still needs it. spec: A-373
          if (before) bringBack(tx, typed.id, at)
          old = find()
          if (!old) throw new Error('Unknown team')
        }
        const next = old && before ? mergeTeam(before, typed, asInput(tx, old, typed.region)) : typed
        const id = old?.id ?? randomUUID()
        const values = { name: next.name.trim(), ...(next.pages && { pages: JSON.stringify(next.pages) }), updatedAt: at }
        if (old) tx.update(team).set(values).where(eq(team.id, id)).run()
        else tx.insert(team).values({ id, kind: next.kind, kept: false, createdAt: at, ...values }).run()

        const players = playersOf(tx, id)
        const links = linksOf(tx, players.map((player) => player.id))
        const linked = new Set(links.map((link) => link.accountId))
        const accountOf = accountsFor(tx, next, linked, at)
        const taken = new Set<string>()
        const staying = new Set<string>()
        const stayingLinks = new Set<string>()
        let me = false
        let captain: string | null = null
        for (const [position, player] of next.players.entries()) {
          const known = players.find((each) => each.id === player.id && !staying.has(each.id))
          const playerId = known?.id ?? randomUUID()
          staying.add(playerId)
          const isMe: boolean = next.kind === 'own' && player.me && !me
          me ||= isMe
          // spec: SCOUT-024
          if (next.kind === 'own' && player.captain) captain ??= playerId
          const row = { name: player.name.trim(), role: player.role, substitute: player.substitute, position, me: isMe, updatedAt: at }
          if (known) tx.update(teamPlayer).set(row).where(eq(teamPlayer.id, playerId)).run()
          else tx.insert(teamPlayer).values({ id: playerId, teamId: id, ...row }).run()

          let place = 0
          for (const riotId of isMe ? [] : player.riotIds) {
            const accountId = accountOf(riotId)
            // spec: SCOUT-001.S4
            if (taken.has(accountId)) continue
            taken.add(accountId)
            const link = links.find((each) => each.playerId === playerId && each.accountId === accountId)
            const linkId = link?.id ?? randomUUID()
            stayingLinks.add(linkId)
            if (link) tx.update(teamAccount).set({ position: place++, updatedAt: at }).where(eq(teamAccount.id, linkId)).run()
            else tx.insert(teamAccount).values({ id: linkId, playerId, accountId, position: place++, updatedAt: at }).run()
          }
        }
        tx.update(team).set({ captain }).where(eq(team.id, id)).run()
        const goneLinks = links.filter((link) => !stayingLinks.has(link.id)).map((link) => link.id)
        const gonePlayers = players.filter((player) => !staying.has(player.id)).map((player) => player.id)
        tx.delete(teamAccount).where(inArray(teamAccount.id, goneLinks)).run()
        tx.delete(teamPlayer).where(inArray(teamPlayer.id, gonePlayers)).run()
        for (const player of gonePlayers) noteRemoved(tx, 'player', player, at)
        cleanUp(tx, [...linked], at)
        return id
      })
      changed()
      return teamId
    },

    /** spec: SCOUT-009 */
    async remove(teamId, at) {
      db.transaction((tx) => cleanUp(tx, removeTeam(tx, teamId, at), at))
      changed()
    },

    async followed() {
      return withRanks(db, db.select().from(account).where(sql`${account.id} in ${NEEDED}`).all().filter((row) => !isShown(row)), season())
    },

    async replaceAccount(oldId, newId, at) {
      if (oldId === newId) return
      db.transaction((tx) => {
        const old = tx.select().from(account).where(eq(account.id, oldId)).get()
        const next = tx.select().from(account).where(eq(account.id, newId)).get()
        if (!old || !next) return
        if (old.own) throw new Error('An own account is never replaced')
        for (const link of tx.select().from(teamAccount).where(eq(teamAccount.accountId, oldId)).all()) {
          const both = and(eq(teamAccount.playerId, link.playerId), eq(teamAccount.accountId, newId))
          if (tx.select().from(teamAccount).where(both).get()) tx.delete(teamAccount).where(eq(teamAccount.id, link.id)).run()
          else tx.update(teamAccount).set({ accountId: newId, updatedAt: at }).where(eq(teamAccount.id, link.id)).run()
        }
        moveGuest(tx, oldId, newId, at)
        const moved = tx.update(matchPlayer).set({ accountId: newId, updatedAt: at }).where(eq(matchPlayer.accountId, oldId)).run()
        tx.delete(mastery).where(eq(mastery.accountId, oldId)).run()
        tx.delete(accountRank).where(eq(accountRank.accountId, oldId)).run()
        // spec: STAT-033 — the same person: what was seen stays.
        moveSeen(tx, oldId, newId)
        moveLooks(tx, oldId, newId)
        movePast(tx, oldId, newId)
        tx.delete(syncJob).where(eq(syncJob.accountId, oldId)).run()
        // spec: TEAM-006
        const request = tx.select().from(sharedRequest).where(eq(sharedRequest.accountId, oldId)).get()
        tx.delete(sharedRequest).where(eq(sharedRequest.accountId, oldId)).run()
        if (request) tx.insert(sharedRequest).values({ ...request, accountId: newId }).onConflictDoNothing().run()
        // spec: ACC-017
        if (old.normalsWanted > next.normalsWanted) tx.update(account).set({ normalsWanted: old.normalsWanted, normalsEnd: false, updatedAt: at }).where(eq(account.id, newId)).run()
        tx.delete(account).where(eq(account.id, oldId)).run()
        // An own account that got matches this way has to be looked at from the start, or older ones would never come.
        if (next.own && moved.changes > 0) tx.update(account).set({ checkedAt: null, updatedAt: at }).where(eq(account.id, newId)).run()
      })
      changed()
    },

    /** spec: TEAM-006 */
    async requests() {
      const rows = db.select().from(sharedRequest).innerJoin(account, eq(account.id, sharedRequest.accountId)).where(isNull(sharedRequest.doneAt)).orderBy(asc(sharedRequest.askedAt)).all()
      const accounts = withRanks(db, rows.map((row) => row.account), season())
      return rows.map(({ shared_request: { accountId: _, doneAt: __, ...request } }, i) => ({ ...request, account: accounts[i]! }))
    },
    async accept({ region, name, tag }, { seasonFrom, ...request }, at) {
      return db.transaction((tx) => {
        const rows = tx.select().from(account).where(eq(account.region, region)).all()
        const found = rows.filter((row) => sameRiotId(`${row.name}#${row.tag}`, `${name}#${tag}`)).sort((a, b) => rank(a) - rank(b))[0]
        const row = found ?? newAccount(name, tag, region, at)
        if (!found) tx.insert(account).values(row).run()
        const values = { ...request, doneAt: null }
        tx.insert(sharedRequest).values({ accountId: row.id, ...values }).onConflictDoUpdate({ target: sharedRequest.accountId, set: values }).run()
        // A list that begins later than wanted is made again from the start.
        if (request.whole && !isShown(row) && row.listedFrom !== null && row.listedFrom > seasonFrom) tx.update(account).set({ listedFrom: null, updatedAt: at }).where(eq(account.id, row.id)).run()
        return row.id
      })
    },
    async requestsDone(accountIds, at) {
      db.update(sharedRequest).set({ doneAt: at }).where(and(inArray(sharedRequest.accountId, accountIds), isNull(sharedRequest.doneAt))).run()
    },
    async dropRequests(before, at) {
      const old = db.select({ id: sharedRequest.accountId }).from(sharedRequest).where(lt(sharedRequest.doneAt, before)).all().map(({ id }) => id)
      if (old.length === 0) return
      db.transaction((tx) => {
        tx.delete(sharedRequest).where(inArray(sharedRequest.accountId, old)).run()
        cleanUp(tx, old, at)
      })
      changed()
    },

    /** spec: SCOUT-005.S1, SCOUT-010 */
    async correct(accountId, found, region, at) {
      const result = db.transaction((tx) => {
        const rows = tx.select().from(account).all()
        const old = rows.find((row) => row.id === accountId)
        if (!old) throw new Error('Unknown account')
        const id = rowOf(tx, found, region, at, old.id)
        if (id !== old.id) {
          tx.update(teamAccount).set({ accountId: id, updatedAt: at }).where(eq(teamAccount.accountId, old.id)).run()
          moveGuest(tx, old.id, id, at)
          cleanUp(tx, [old.id], at)
        }
        return { id, existed: rows.some((row) => row.id === id) }
      })
      changed()
      return result
    },

    /** spec: SCOUT-005.S3 */
    async holds(accountId, found, region) {
      const rows = db.select().from(account).all()
      const players = db.select().from(teamPlayer).all()
      const links = db
        .select({ teamId: teamPlayer.teamId, accountId: teamAccount.accountId })
        .from(teamAccount)
        .innerJoin(teamPlayer, eq(teamPlayer.id, teamAccount.playerId))
        .all()
      // "Me" stands for every account in the sidebar.
      const sidebar = rows.filter(isShown).map(({ id }) => id)
      const withMe = players.filter(({ me }) => me).map(({ teamId }) => teamId)
      const members = [...links, ...withMe.flatMap((teamId) => sidebar.map((id) => ({ teamId, accountId: id })))]
      const teams = new Set(members.filter((each) => each.accountId === accountId).map(({ teamId }) => teamId))
      const others = new Set(members.filter((each) => teams.has(each.teamId) && each.accountId !== accountId).map((each) => each.accountId))
      return rows.some((row) => others.has(row.id) && isPerson(row, found, region))
    },

    async accountChecked(accountId, at, listedFrom) {
      const row = db.select().from(account).where(eq(account.id, accountId)).get()
      if (row && !isShown(row)) db.update(account).set({ checkedAt: at, listedFrom, updatedAt: at }).where(eq(account.id, accountId)).run()
    },
    async setRole(playerId, role, at) {
      db.update(teamPlayer).set({ role, updatedAt: at }).where(eq(teamPlayer.id, playerId)).run()
    },
    looked: async (teamId, at) => set(teamId, { lookedAt: at }),
    renew: async (teamId, at, wholeSeason) => set(teamId, { renewedAt: at, ...(wholeSeason && { wholeSeason }) }),
  }
}
