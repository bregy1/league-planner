import { beforeEach, expect, it } from 'vitest'
import { strengths } from '../../src/core/counters'
import { ROLES, type Role } from '../../src/core/match'
import { addDays, dayOf, type ComparisonPage, type FactsPage, type PlayerInput, type TeamInput } from '../../src/core/team'
import { createComparison } from '../../src/main/comparison'
import { wantedCounters } from '../../src/main/service'
import { createTeamService } from '../../src/main/teamService'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, HOUR, DAY, KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true, withSources: true })
  await world.service.submitKey(KEY)
  // Like at the start of the app: the names of the champions.
  await world.update()
  return async () => {
    await world.close()
    expect(world.riot.overLimit).toBe(0)
  }
})

const AATROX = 266
const AHRI = 103
const DARIUS = 122
const JINX = 222
const THRESH = 412

const clock = () => ({ now: world.now, wait: async () => {} })
const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })
const comparison = () =>
  createComparison({ store: world.store, teamLoad: world.teamLoad, counterLoad: world.counterLoad, clock: clock() })

/** Like the app, which lets the public numbers be looked at again when a load of the teams has ended. */
async function loaded() {
  await world.idle()
  world.counterLoad.start()
  await world.idle()
}

/** Both teams as SCR-facts shows them. */
async function compare(teamId: string | null = null, lineup: string[] = []): Promise<FactsPage> {
  const page = await comparison().getFacts(teamId, lineup)
  if (page.kind !== 'facts') throw new Error(page.kind)
  return page
}
/** Both teams in the first game of the match against them, in which these champions are banned. */
async function draftWithout(teamId: string, gone: number[]): Promise<ComparisonPage> {
  const [match] = await world.store.fixtures.list()
  expect(match!.team.id).toBe(teamId)
  const log = gone.map((champion) => ({ kind: 'ban' as const, side: 'us' as const, champion }))
  await world.store.fixtures.saveGame(match!.id, { ...match!.games[0]!, log }, world.now())
  return (await comparison().getDraft(match!.id, 1))!.comparison!
}
const lane = async (role: Role, ...input: Parameters<typeof compare>) => (await compare(...input)).lanes.find((each) => each.role === role)!

function person(name: string, mastery: Record<number, number> = {}): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  player.mastery = mastery
  return player
}
let minute = 0
/** Ranked games with one champion in one role, half of them won. */
function play(player: FakePlayer, role: Role, championId: number, games: number) {
  for (let i = 0; i < games; i++) {
    world.riot.play([player], { startedAt: world.now() - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: i % 2 === 0 })
  }
}

const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] },
  ...change,
})
const me = member('Myself', { me: true, riotIds: [] })
/** Stores a team and, for an enemy, a match so many days from today, both before the loader looks at them. */
async function save(players: PlayerInput[], { days = 3, ...change }: Partial<TeamInput> & { days?: number } = {}): Promise<string> {
  const input: TeamInput = { ...{ id: null, kind: 'enemy', name: 'Owls', region: 'euw1' }, players, ...change }
  await world.teamLoad.stop()
  const quiet = { ...world.teamLoad, start: () => {} }
  const service = createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: quiet, counterLoad: world.counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })
  const result = await service.saveTeam(input)
  if (!result.ok) throw new Error(result.reason)
  if (input.kind === 'enemy') {
    const date = addDays(dayOf(world.now()), days)
    await world.store.fixtures.add({ teamId: result.id, date, league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
  }
  world.teamLoad.start()
  return result.id
}
const saveOwn = (players: PlayerInput[]) => save(players, { kind: 'own', name: '' })

it('@spec SCOUT-012.S1 SCOUT-014.S1 entering an enemy team leads to a filled comparison', async () => {
  const mine = person('Myself')
  play(mine, 'TOP', AATROX, 12)
  play(person('Mate'), 'MIDDLE', AHRI, 12)
  await world.add('Myself#EUW')
  await saveOwn([me, member('Mate')])

  const carry = person('Carry', { [DARIUS]: 90_000 })
  play(carry, 'TOP', DARIUS, 24)
  play(carry, 'TOP', THRESH, 12)
  play(person('Mage'), 'MIDDLE', JINX, 24)
  const id = await save([member('Carry'), member('Mage')])
  await loaded()

  const page = await compare()
  expect(page.team).toMatchObject({ id, name: 'Owls', match: { league: 'alpine', daysLeft: 3 } })
  expect(page).toMatchObject({ loading: false, own: { id: expect.any(String) }, loadedAt: expect.any(Number) })
  expect(page.lanes.map(({ role }) => role)).toEqual(ROLES)
  const top = page.lanes[0]!
  expect(top.them).toMatchObject({ name: 'Carry', games: 36, gamesInRole: 36, stage: 'games' })
  expect(top.them!.accounts).toMatchObject([{ name: 'Carry', rank: { tier: 'GOLD', division: 'II' } }])
  expect(top.us).toMatchObject({ name: 'Myself', me: true, gamesInRole: 12 })
  expect(top.theirs[0]).toMatchObject({ champion: { id: DARIUS, name: 'Darius' }, games: 24, winRate: 50, mastery: 90_000 })
  expect(top.theirs[0]!.share).toBeCloseTo(2 / 3)
  expect(top.theirs[0]!.ban).toMatchObject({ verdict: expect.any(String) })
  expect(top.theirs[0]!.answers[0]).toMatchObject({ champion: { id: AATROX }, games: 12, known: expect.any(Boolean) })
  expect(top.ours[0]!.against.map(({ champion }) => champion.id).sort()).toEqual([DARIUS, THRESH])
  expect(page.lanes[2]).toMatchObject({ them: { name: 'Mage' }, us: { name: 'Mate', me: false } })
  // The public numbers for our champions were loaded, so the matchups are known.
  expect(top.theirs[0]!.answers[0]!.known).toBe(true)
  expect(page.public).toMatchObject({ loading: false, loaded: 2, wanted: 2 })
  expect(page.public.sources.map(({ loadedAt }) => loadedAt)).toEqual([expect.any(Number), expect.any(Number)])
})

it('@spec CNTR-001.S5 asks for the champions of the own team after the own ones, and never for those of an enemy', async () => {
  const mine = person('Myself')
  play(mine, 'TOP', AATROX, 6)
  const mate = person('Mate')
  play(mate, 'MIDDLE', AHRI, 12)
  play(mate, 'MIDDLE', THRESH, 9)
  play(person('Foe'), 'TOP', DARIUS, 30)
  await world.add('Myself#EUW')
  await save([member('Foe')])
  await world.idle()
  await saveOwn([me, member('Mate')])
  await loaded()

  const wanted = await wantedCounters(world.store, strengths([]), world.now())
  // Thresh has 9 games only, and Aatrox is in the pool and not often enough in the role to be named twice.
  expect(wanted).toEqual([{ championId: AATROX, role: 'TOP' }, { championId: AHRI, role: 'MIDDLE' }])
  expect(new Set(world.sources.asked())).toEqual(new Set([AATROX, AHRI]))
})

it('@spec CNTR-001.S5 A-77 takes at most six champions of each player, and none twice', async () => {
  const mine = person('Myself')
  play(mine, 'TOP', AATROX, 20)
  const mate = person('Mate')
  const played = [AHRI, DARIUS, JINX, THRESH, 64, 157, 238]
  played.forEach((champion, i) => play(mate, 'MIDDLE', champion, 16 - i))
  await world.add('Myself#EUW')
  await saveOwn([me, member('Mate')])
  await world.idle()

  const wanted = await wantedCounters(world.store, strengths([]), world.now())
  expect(wanted.map(({ championId }) => championId)).toEqual([AATROX, ...played.slice(0, 6)])
})

it('@spec SCOUT-003.S2 shows the enemy without an own team, and says when there is no enemy', async () => {
  expect(await comparison().getFacts(null, [])).toEqual({ kind: 'noTeam', own: null })
  play(person('Mate'), 'MIDDLE', AHRI, 3)
  await saveOwn([member('Mate')])
  await world.idle()
  expect(await comparison().getFacts(null, [])).toEqual({ kind: 'noTeam', own: { id: expect.any(String) } })

  world = await fresh()
  play(person('Foe'), 'TOP', DARIUS, 3)
  await save([member('Foe')])
  await world.idle()
  const page = await compare()
  expect(page.own).toBeNull()
  expect(page.lanes[0]).toMatchObject({ them: { name: 'Foe' }, us: null, ours: [] })
})
/** Another, empty world within one test. */
async function fresh(): Promise<World> {
  await world.close()
  const next = createWorld({ withTeams: true })
  await next.service.submitKey(KEY)
  return next
}

it('@spec SCOUT-012.S8 asks for the next opponent when all are in the archive, and still compares a chosen one', async () => {
  world.offline = true
  const old = await save([member('A')], { name: 'Old', days: 0 })
  await save([member('B')], { name: 'Older', days: -1 })
  world.pass(15 * DAY)
  expect(await comparison().getFacts(null, [])).toEqual({ kind: 'noTeam', own: null })
  expect(await compare(old)).toMatchObject({ team: { id: old, match: { daysLeft: -15 } }, teams: [{ name: 'Old' }] })
  await save([member('C')], { name: 'Next' })
  expect((await compare()).teams.map(({ name }) => name)).toEqual(['Next'])
  expect((await compare(old)).teams.map(({ name }) => name)).toEqual(['Next', 'Old'])
})

it('@spec SCOUT-012.S6 chooses the next match day, or the team that was chosen', async () => {
  world.offline = true
  const later = await save([member('A')], { name: 'Later', days: 9 })
  await save([member('B')], { name: 'Past', days: -1 })
  const next = await save([member('C')], { name: 'Next' })
  expect((await compare()).team.id).toBe(next)
  expect((await compare(later)).team.name).toBe('Later')
  expect((await compare('deleted')).team.id).toBe(next)
  expect((await compare()).teams.map(({ name }) => name)).toEqual(['Next', 'Later', 'Past'])
})

it('@spec SCOUT-013.S1 SCOUT-013.S2 shows mastery while the games are to come, and then the games', async () => {
  const foe = person('Foe', { [JINX]: 5_000, [DARIUS]: 90_000 })
  play(foe, 'TOP', DARIUS, 30)
  let early: FactsPage | undefined
  // Riot lets 20 requests through, then the loader waits: rank and mastery are there, not yet 20 games.
  world.waiting = async () => {
    early ??= await compare()
  }
  await save([member('Foe', { role: 'TOP' })])
  await world.idle()

  expect(early!.lanes[0]!.them).toMatchObject({ stage: 'mastery', few: false })
  expect(early!.lanes[0]!.theirs.map(({ champion, mastery, ban }) => [champion.id, mastery, ban])).toEqual([
    [DARIUS, 90_000, null],
    [JINX, 5_000, null],
  ])
  expect(early).toMatchObject({ loading: true, bans: [] })
  const after = await lane('TOP')
  expect(after.them).toMatchObject({ stage: 'games', games: 30 })
  expect(after.theirs[0]!.ban).not.toBeNull()
})

it('@spec SCOUT-018.S1 leaves out what is gone, for both teams', async () => {
  play(person('Mate'), 'TOP', AATROX, 12)
  const foe = person('Foe')
  play(foe, 'TOP', DARIUS, 18)
  play(foe, 'TOP', JINX, 12)
  await saveOwn([member('Mate')])
  const id = await save([member('Foe')])
  await world.idle()
  const top = (await draftWithout(id, [DARIUS, AATROX])).lanes[0]!
  expect(top.theirs.map(({ champion, gone, share }) => [champion.id, gone, share])).toEqual([[JINX, false, 1], [DARIUS, true, 0]])
  expect(top.theirs[0]!.answers).toEqual([])
  expect(top.ours).toMatchObject([{ champion: { id: AATROX }, gone: true }])
})

it('@spec SCOUT-020.S1 SCOUT-020.S2 takes the substitute who was chosen, on both sides', async () => {
  play(person('Mate'), 'TOP', AATROX, 12)
  play(person('Spare'), 'TOP', AHRI, 12)
  play(person('Foe'), 'TOP', DARIUS, 12)
  play(person('Bench'), 'TOP', JINX, 12)
  await saveOwn([member('Mate', { role: 'TOP' }), member('Spare', { role: 'TOP' })])
  await save([member('Foe', { role: 'TOP' }), member('Bench', { role: 'TOP' })])
  await world.idle()

  const first = await lane('TOP')
  expect(first.choice.them.map(({ name }) => name)).toEqual(['Foe', 'Bench'])
  expect(first.choice.us.map(({ name }) => name)).toEqual(['Mate', 'Spare'])
  const ids = [first.choice.them[1]!.id, first.choice.us[1]!.id]
  const other = await lane('TOP', null, ids)
  expect(other.them).toMatchObject({ name: 'Bench', substitute: true })
  expect(other.us).toMatchObject({ name: 'Spare', substitute: true })
  expect(other.theirs.map(({ champion }) => champion.id)).toEqual([JINX])
  expect(other.theirs[0]!.answers.map(({ champion }) => champion.id)).toEqual([AHRI])
  // The choice stays in its order, whoever is chosen.
  expect(other.choice).toEqual(first.choice)
})

it('@spec SCOUT-008.S2 shows a past team that was never loaded as complete, not as loading', async () => {
  play(person('Foe', { [DARIUS]: 90_000 }), 'TOP', DARIUS, 3)
  await save([member('Foe', { role: 'TOP' })], { days: -2 })
  await world.idle()
  const page = await compare()
  expect(page).toMatchObject({ loading: false, loadedAt: null })
  expect(page.lanes[0]!.them).toMatchObject({ stage: 'nothing', games: 0 })
})

it('@spec SCOUT-012.S1 keeps the time of the last look while matches are still to come', async () => {
  play(person('Foe'), 'TOP', DARIUS, 3)
  await save([member('Foe')])
  await world.idle()
  const { loadedAt } = await compare()
  expect(loadedAt).toEqual(expect.any(Number))
  const [account] = await world.store.teams.followed()
  await world.store.addJobs(account!.id, ['EUW1_9999999999'], world.now())
  expect(await compare()).toMatchObject({ loadedAt, loading: true })
})

it('@spec SCOUT-011.S5 names the players who have no role yet, of both teams', async () => {
  play(person('Foe'), 'TOP', DARIUS, 3)
  person('Newcomer')
  person('Quiet')
  await saveOwn([member('Quiet')])
  await save([member('Foe'), member('Newcomer')])
  await world.idle()
  const page = await compare()
  expect(page.unplaced).toEqual({ them: ['Newcomer'], us: ['Quiet'] })
})

/** Ranked games of two players on one side, `wins` won, with a champion of the enemy in the middle. */
function together(two: FakePlayer[], champions: number[], roles: Role[], games: number, wins: number, against?: number) {
  for (let i = 0; i < games; i++) {
    const startedAt = world.now() - HOUR - ++minute * 60_000
    world.riot.play(two, { startedAt, minutes: 30, champions, roles, win: i < wins, ...(against && { against: { MIDDLE: against } }) })
  }
}
const YASUO = 157
const VIKTOR = 112

it('@spec DRAFT-002.S3 DRAFT-003.S1 knows which games two of us played together, and how we did against their champions', async () => {
  const carry = person('Carry')
  const helper = person('Helper')
  together([carry, helper], [JINX, THRESH], ['BOTTOM', 'UTILITY'], 11, 7, YASUO)
  play(carry, 'BOTTOM', JINX, 4)
  play(helper, 'UTILITY', THRESH, 3)
  play(person('Mage'), 'MIDDLE', YASUO, 24)
  // With Yasuo on their own side, and one game that was over before it began.
  const startedAt = world.now() - 5 * HOUR
  world.riot.play([carry, person('Friend')], { startedAt, minutes: 30, champions: [JINX, YASUO], roles: ['BOTTOM', 'MIDDLE'], win: true })
  world.riot.play([carry, helper], { startedAt: startedAt - HOUR, minutes: 3, remake: true, champions: [JINX, THRESH], roles: ['BOTTOM', 'UTILITY'], win: true, against: { MIDDLE: YASUO } })
  await saveOwn([member('Carry'), member('Helper')])
  await save([member('Mage')])
  await loaded()

  const page = await compare()
  expect(page.pairs).toMatchObject({ bot: [{ champions: [{ id: JINX }, { id: THRESH }], games: 11, wins: 7 }], mid: [], top: [] })
  const met = page.met.filter(({ foe }) => foe === YASUO)
  expect(met).toHaveLength(2)
  expect(met).toContainEqual({ role: 'BOTTOM', player: 'Carry', champion: { id: JINX, name: 'Jinx' }, foe: YASUO, games: 11, wins: 7 })
  expect(met).toContainEqual({ role: 'UTILITY', player: 'Helper', champion: { id: THRESH, name: 'Thresh' }, foe: YASUO, games: 11, wins: 7 })
})

it('@spec DRAFT-008.S1 DRAFT-008.S4 finds the facts in the stored games', async () => {
  expect(await comparison().getFacts(null, [])).toEqual({ kind: 'noTeam', own: null })
  const duo = [person('Firn'), person('Nebel')]
  const id = await save([member('Firn'), member('Nebel')])
  await loaded()
  // Nobody has a game or a role. That is a fact as soon as Riot was asked.
  expect((await compare()).facts).toMatchObject([
    { kind: 'unknown', players: [{ name: 'Firn' }], numbers: [0], face: null },
    { kind: 'unknown', players: [{ name: 'Nebel' }], numbers: [0], face: null },
  ])

  together(duo, [JINX, THRESH], ['BOTTOM', 'UTILITY'], 40, 20)
  world.pass(HOUR)
  await teams().renewTeam(id)
  await loaded()
  const page = await compare()
  expect(page).toMatchObject({ team: { id, name: 'Owls', match: { daysLeft: 3 } }, own: null, loading: false, loadedAt: expect.any(Number) })
  const found = new Map(page.facts.map((fact) => [`${fact.kind} ${fact.players[0]!.name}`, fact]))
  expect(found.get('one Firn')).toMatchObject({ champions: [{ id: JINX }], shares: [1] })
  expect(found.get('duo Firn')).toMatchObject({ players: [{ name: 'Firn' }, { name: 'Nebel' }], numbers: [40, 40] })
})

it('@spec DRAFT-008.S5 SCOUT-020.S1 the facts are about the same players as the draft', async () => {
  play(person('First'), 'MIDDLE', YASUO, 40)
  play(person('Second'), 'MIDDLE', VIKTOR, 40)
  const id = await save([member('First', { role: 'MIDDLE' }), member('Second', { role: 'MIDDLE', substitute: true })])
  await loaded()
  const played = async (lineup: string[]) => (await compare(id, lineup)).facts.filter(({ kind }) => kind === 'one' || kind === 'bench').map(({ kind, players }) => [kind, ...players.map(({ name }) => name)])
  expect(await played([])).toEqual([['one', 'First'], ['bench', 'Second', 'First']])
  const second = (await lane('MIDDLE')).choice.them.find(({ name }) => name === 'Second')!
  expect((await lane('MIDDLE', id, [second.id])).them).toMatchObject({ name: 'Second' })
  expect(await played([second.id])).toEqual([['one', 'Second'], ['bench', 'First', 'Second']])
})
