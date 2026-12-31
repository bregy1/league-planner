// What is kept of the ranks of every season, and which one counts. spec: STAT-033
import Database from 'better-sqlite3'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { countingRank, rankHistory, seasonOfRank, type SeenRank } from '../../src/core/seen'
import { openStore, type Store } from '../../src/data/store'
import { createRiot } from '../../src/sources/riot'

const day = (year: number, month: number, date: number) => Date.UTC(year, month - 1, date, 12)
const rank = (tier: string, division = 'II', points = 0) => ({ tier, division, points })

describe('@spec STAT-033.S2 STAT-033.S3 the season of a rank that is fetched', () => {
  const last = (season: number, games: number | null) => ({ season, games })
  it('is the current one without an earlier look, and in the same season', () => {
    expect(seasonOfRank(16, undefined, 100, day(2026, 12, 1))).toBe(16)
    expect(seasonOfRank(16, last(16, 100), 101, day(2026, 12, 1))).toBe(16)
    expect(seasonOfRank(17, undefined, 3, day(2027, 1, 9))).toBe(17)
  })
  it('stays the season before until 14 January while the games have not fallen or are not known', () => {
    for (const at of [day(2027, 1, 8), day(2027, 1, 14)]) {
      expect(seasonOfRank(17, last(16, 100), 100, at)).toBe(16)
      expect(seasonOfRank(17, last(16, null), 5, at)).toBe(16)
      expect(seasonOfRank(17, last(16, 100), null, at)).toBe(16)
    }
    expect(seasonOfRank(17, last(16, 100), 100, day(2027, 1, 15))).toBe(17)
    expect(seasonOfRank(17, last(16, null), null, day(2027, 1, 15))).toBe(17)
  })
  it('is the new one as soon as the games have fallen', () => {
    expect(seasonOfRank(17, last(16, 100), 5, day(2027, 1, 8))).toBe(17)
    // The reset before the first patch of its season.
    expect(seasonOfRank(16, last(16, 100), 5, day(2027, 1, 7))).toBe(17)
    expect(seasonOfRank(16, last(17, 5), 8, day(2027, 1, 7))).toBe(17)
    // Within a year nothing begins anew.
    expect(seasonOfRank(16, last(16, 100), 5, day(2026, 12, 20))).toBe(16)
  })
  it('does not go back to a season that is long over', () => {
    expect(seasonOfRank(18, last(16, 100), 100, day(2028, 1, 3))).toBe(18)
  })
})

const seen = (season: number, more: Partial<SeenRank> = {}): SeenRank => ({
  ...{ accountId: 'a', queue: 'solo', season, games: 100, since: day(2010 + season, 12, 27) },
  peak: { ...rank('DIAMOND', 'II', 42), at: day(2010 + season, 12, 28) },
  last: { ...rank('DIAMOND', 'III', 10), at: day(2010 + season, 12, 30) },
  ...more,
})

it('@spec STAT-033.S5 STAT-033.S6 counts the last one of the season before while there is none, and says its year', () => {
  expect(countingRank(rank('GOLD'), seen(16), 16)).toEqual(rank('GOLD'))
  expect(countingRank(undefined, seen(16), 16)).toBeNull()
  expect(countingRank(undefined, undefined, 17)).toBeNull()
  expect(countingRank(undefined, seen(16), 17)).toEqual({ ...rank('DIAMOND', 'III', 10), year: 2026 })
  // Riot still says it, and it belongs to the season before.
  expect(countingRank(rank('DIAMOND', 'III', 10), seen(16), 17)).toEqual({ ...rank('DIAMOND', 'III', 10), year: 2026 })
  expect(countingRank(undefined, seen(15), 17)).toBeNull()
  // Found by the games before the patch.
  expect(countingRank(rank('GOLD'), seen(17), 16)).toEqual(rank('GOLD'))
})

it('@spec STAT-033.S4 STAT-033.S6 lists the peak of this season and the seasons before, the newest first', () => {
  const rows = [
    seen(15, { since: 5 }),
    seen(16, { last: { ...rank('MASTER', 'I', 5), at: 2 } }),
    seen(17, { peak: { ...rank('PLATINUM'), at: 3 } }),
    seen(16, { accountId: 'b', peak: { ...rank('CHALLENGER'), at: 1 } }),
    seen(16, { queue: 'flex' }),
  ]
  const history = rankHistory(rows, 'a', null, 17)!
  expect(history).toMatchObject({ queue: 'solo', since: 5, peak: { tier: 'PLATINUM' } })
  expect(history.past.queue).toBe('solo')
  expect(history.past.years).toMatchObject([
    { year: 2026, peak: { tier: 'DIAMOND' }, end: { tier: 'MASTER' } },
    { year: 2025, peak: { division: 'II' }, end: { division: 'III' } },
  ])
  // Nothing of this season: no empty row for it.
  expect(rankHistory(rows, 'b', 'solo', 17)!.peak).toBeNull()
  // Found by the games before the patch.
  expect(rankHistory(rows, 'a', 'solo', 16)!.peak).toMatchObject({ tier: 'PLATINUM' })
  expect(rankHistory(rows, 'a', 'flex', 17)!.queue).toBe('flex')
  expect(rankHistory(rows, 'a', 'flex', 17)!.past).toMatchObject({ queue: 'flex', years: [{ year: 2026 }] })
  // Nothing was seen in this queue, so the seasons before are those of solo, and say so.
  expect(rankHistory(rows, 'a', 'fives', 17)).toMatchObject({ queue: 'fives', since: null, peak: null, past: { queue: 'solo', years: [{ year: 2026 }, { year: 2025 }] } })
  expect(rankHistory(rows, 'nobody', null, 17)).toBeNull()
  expect(rankHistory([seen(16)], 'a', 'tournament', 16)).toMatchObject({ queue: 'solo', past: { years: [] }, peak: { tier: 'DIAMOND' } })
})

let folder: string
let file: string
let store: Store
function open(migrations = 'drizzle'): Store {
  const opened = openStore(file, migrations)
  if (!opened.ok) throw new Error(opened.problem)
  return opened.store
}
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-ranks-'))
  file = join(folder, 'planner.sqlite')
  store = open()
})
afterEach(() => store.close())

const patch = (version: string, at: number) => store.recordSuccess('dataDragon', at, version)
const add = (name: string) => store.addAccount({ name, tag: 'EUW', region: 'euw1', puuid: `puuid-${name}` }, 1)
const solo = (tier: string, division: string, points: number, games?: number) => ({ solo: { tier, division, points, ...(games !== undefined && { games }) } })
const account = async (id: string) => (await store.allAccounts()).find((each) => each.id === id)!

it('@spec STAT-033.S1 keeps the highest with its day and the last one', async () => {
  await patch('16.24.1', day(2026, 12, 27))
  const id = await add('One')
  await store.saveRanks(id, solo('DIAMOND', 'II', 30, 100), day(2026, 12, 27))
  await store.saveRanks(id, solo('DIAMOND', 'III', 75, 103), day(2026, 12, 30))
  // No rank from Riot changes nothing of what was seen.
  await store.saveRanks(id, {}, day(2026, 12, 31))
  expect(await store.seenRanks()).toEqual([
    {
      ...{ accountId: id, queue: 'solo', season: 16, games: 103, since: day(2026, 12, 27) },
      peak: { ...rank('DIAMOND', 'II', 30), at: day(2026, 12, 27) },
      last: { ...rank('DIAMOND', 'III', 75), at: day(2026, 12, 30) },
    },
  ])
  expect((await account(id)).ranks).toEqual({})
})

it('@spec STAT-033.S2 STAT-033.S3 STAT-033.S5 goes through the change of the season', async () => {
  await patch('16.24.1', day(2026, 12, 27))
  const id = await add('One')
  await store.saveRanks(id, solo('DIAMOND', 'II', 30, 100), day(2026, 12, 27))
  await patch('17.1.1', day(2027, 1, 7))
  expect((await account(id)).ranks).toEqual({ solo: { ...rank('DIAMOND', 'II', 30), year: 2026 } })
  await store.saveRanks(id, solo('DIAMOND', 'II', 60, 102), day(2027, 1, 7))
  expect((await store.seenRanks()).map(({ season, last }) => [season, last.points])).toEqual([[16, 60]])
  await store.saveRanks(id, {}, day(2027, 1, 9))
  expect((await account(id)).ranks).toEqual({ solo: { ...rank('DIAMOND', 'II', 60), year: 2026 } })
  await store.saveRanks(id, solo('EMERALD', 'I', 0, 5), day(2027, 1, 10))
  expect((await account(id)).ranks).toEqual({ solo: rank('EMERALD', 'I', 0) })
  expect((await store.seenRanks()).map(({ season, peak, last }) => [season, peak.points, last.tier])).toEqual([[16, 60, 'DIAMOND'], [17, 0, 'EMERALD']])
})

it('@spec STAT-033 keeps what was seen when two rows were one person, and takes it along when an account goes', async () => {
  await patch('16.24.1', day(2026, 12, 27))
  const own = await add('One')
  const teamId = await store.teams.save({ id: null, kind: 'enemy', name: 'Owls', region: 'euw1', players: [{ id: null, name: 'Two', me: false, role: null, substitute: false, riotIds: ['Two#EUW'] }] }, 1)
  const theirs = (await store.teams.list())[0]!.players[0]!.accounts[0]!.id
  await store.saveRanks(own, solo('GOLD', 'I', 0, 10), day(2026, 12, 28))
  await store.saveRanks(theirs, solo('PLATINUM', 'I', 0, 9), day(2026, 12, 27))
  await store.teams.replaceAccount(theirs, own, day(2026, 12, 29))
  expect((await store.seenRanks()).map(({ accountId, peak, last, since }) => [accountId, peak.tier, last.tier, since])).toEqual([[own, 'PLATINUM', 'GOLD', day(2026, 12, 27)]])
  await store.teams.remove(teamId, day(2026, 12, 30))
  const another = await store.teams.save({ id: null, kind: 'enemy', name: 'Foxes', region: 'euw1', players: [{ id: null, name: 'Six', me: false, role: null, substitute: false, riotIds: ['Six#EUW'] }] }, 1)
  const gone = (await store.teams.list())[0]!.players[0]!.accounts[0]!.id
  await store.saveRanks(gone, solo('GOLD', 'I', 0), day(2026, 12, 30))
  await store.teams.remove(another, day(2026, 12, 31))
  expect((await store.seenRanks()).map(({ accountId }) => accountId)).toEqual([own])
})

/** A data file of the version before, with one rank stored on this day. */
async function before(fetched: number, version: string | null) {
  const migrations = join(folder, 'drizzle')
  cpSync('drizzle', migrations, { recursive: true })
  const journalFile = join(migrations, 'meta/_journal.json')
  const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: { tag: string }[] }
  writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, journal.entries.findIndex(({ tag }) => tag.endsWith('_rank_seen'))) }))
  store.close()
  file = join(folder, `old-${fetched}.sqlite`)
  open(migrations).close()
  const db = new Database(file)
  db.prepare("insert into account (id, updated_at, name, tag, region, position, selected, not_found) values ('a', 1, 'One', 'EUW', 'euw1', 0, 1, 0)").run()
  // An account of a team with a rank, and one without.
  const theirs = db.prepare("insert into account (id, updated_at, name, tag, region, position, selected, not_found, own, mastery_at) values (?, 1, ?, 'EUW', 'euw1', 0, 1, 0, 0, 5)")
  theirs.run('b', 'Two')
  theirs.run('c', 'Three')
  db.prepare("insert into account_rank (id, updated_at, account_id, queue, tier, division, points) values ('r2', ?, 'b', 'solo', 'GOLD', 'I', 0)").run(fetched)
  db.prepare("insert into account_rank (id, updated_at, account_id, queue, tier, division, points) values ('r', ?, 'a', 'solo', 'DIAMOND', 'II', 42)").run(fetched)
  if (version) db.prepare("insert into source_state (id, updated_at, source, version) values ('s', 1, 'dataDragon', ?)").run(version)
  db.close()
  store = open()
}

it('@spec STAT-030.S2 what OP.GG said goes to the row that stays, and is erased with the account', async () => {
  const team = (name: string, riotIds: string[]) =>
    store.teams.save({ id: null, kind: 'enemy', name, region: 'euw1', players: [{ id: null, name, me: false, role: null, substitute: false, riotIds }] }, day(2026, 12, 28))
  const said = (year: number) => [{ year, end: rank('GOLD', 'II', 5), peak: { ...rank('DIAMOND', 'IV', 1), at: 7 } }]
  await team('Owls', ['Two#EUW', 'Three#EUW'])
  const [two, three] = (await store.allAccounts()).map(({ id }) => id)
  const [own, other] = [await add('One'), await add('Four')]
  await store.savePastRanks(two!, said(2024), 100)
  await store.savePastRanks(three!, said(2023), 100)
  await store.savePastRanks(other, said(2025), 200)
  await store.teams.replaceAccount(two!, own, 300)
  await store.teams.replaceAccount(three!, other, 300)
  expect(await store.pastRanks(own)).toEqual(said(2024))
  expect(await account(own)).toMatchObject({ pastLoadedAt: 100 })
  // What is there already stays.
  expect(await store.pastRanks(other)).toEqual(said(2025))
  expect(await account(other)).toMatchObject({ pastLoadedAt: 200 })

  const gone = await team('Eagles', ['Five#EUW'])
  const five = (await store.allAccounts()).find(({ name }) => name === 'Five')!.id
  await store.savePastRanks(five, said(2022), 400)
  await store.teams.remove(gone, 500)
  expect(await store.pastRanks(five)).toEqual([])
  // An answer that comes too late has nowhere to go.
  await store.savePastRanks(five, said(2022), 600)
  expect(await store.pastRanks(five)).toEqual([])
})

it.each([
  ['in December, the patch of the old season', day(2026, 12, 30), '16.24.1', 16],
  ['in December, updated only in the new season', day(2026, 12, 30), '17.1.1', 16],
  ['in the first days of January', day(2027, 1, 3), '16.24.1', 16],
  ['without a patch', day(2026, 12, 30), null, 16],
])('@spec STAT-033.S7 takes over a rank stored before, fetched %s', async (_, fetched, version, season) => {
  await before(fetched, version)
  const stored = { ...rank('DIAMOND', 'II', 42), at: fetched }
  expect((await store.seenRanks()).filter(({ accountId }) => accountId === 'a')).toEqual([
    { accountId: 'a', queue: 'solo', season, games: null, since: fetched, peak: stored, last: stored },
  ])
  // Only what has a rank without a number of games is asked for once more.
  expect((await store.allAccounts()).filter(({ own }) => !own).map(({ id, masteryAt }) => [id, masteryAt])).toEqual([['b', null], ['c', 5]])
})

it('@spec STAT-033.S2 reads how many games a rank of Riot has, and lives without it', async () => {
  const entry = { queueType: 'RANKED_SOLO_5x5', tier: 'GOLD', rank: 'II', leaguePoints: 45 }
  const ranks = async (more: object) => {
    const riot = createRiot({ fetch: async () => new Response(JSON.stringify([{ ...entry, ...more }])), clock: { now: () => 0, wait: async () => {} }, paused: () => {} })
    riot.setKey('a-key')
    return riot.ranks('euw1', 'p')
  }
  expect((await ranks({ wins: 60, losses: 40 })).solo).toEqual({ ...rank('GOLD', 'II', 45), games: 100 })
  expect((await ranks({})).solo).toEqual(rank('GOLD', 'II', 45))
  expect((await ranks({ wins: 'many', losses: 1 })).solo).toEqual(rank('GOLD', 'II', 45))
})
