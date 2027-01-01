import { beforeEach, expect, it } from 'vitest'
import { createTeamLoad } from '../../src/main/teamLoad'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import { ROLES } from '../../src/core/match'
import { TOURNAMENT, type FakePlayer, type GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, DAY, HOUR, KEY, MINUTE, OTHER_KEY, type World } from './world'

let world: World
beforeEach(async () => {
  world = createWorld()
  await world.service.submitKey(KEY)
  world.riot.requests.length = 0
  return async () => {
    await world.close()
    // ACC-011.S3: never more than Riot allows.
    expect(world.riot.overLimit).toBe(0)
  }
})

/** Ranked games, one every hour, the newest one an hour ago. */
function play(players: FakePlayer[], count: number, options: GameOptions = {}, offset = 0): string[] {
  const ids: string[] = []
  for (let i = count; i > 0; i--) ids.push(world.riot.play(players, { startedAt: world.now() - i * HOUR + offset, minutes: 14, ...options }))
  return ids
}
function person(name: string, games = 0): FakePlayer {
  const player = world.riot.player(name, 'EUW', 'euw1', { tier: 'GOLD', rank: 'II', leaguePoints: 45 })
  player.mastery = { 266: 1_000 }
  play([player], games)
  return player
}

const member = (name: string, ...riotIds: string[]): PlayerInput => ({
  ...{ id: null, name, me: false, role: null, substitute: false },
  riotIds: riotIds.length > 0 ? riotIds : [`${name}#EUW`],
})
/** A match against the team, so many days from today. */
const matchIn = (teamId: string, days: number) =>
  world.store.fixtures.add({ teamId, date: addDays(dayOf(world.now()), days), league: 'alpine', withDraft: true, fearless: true }, 'us', world.now())
/** A team with a match so many days from today. */
async function enemy(players: (string | PlayerInput)[], days = 5, name = 'Owls'): Promise<string> {
  const id = await world.store.teams.save(
    {
      ...{ id: null, kind: 'enemy', name, region: 'euw1' },
      players: players.map((each) => (typeof each === 'string' ? member(each) : each)),
    },
    world.now(),
  )
  await matchIn(id, days)
  return id
}
const ownTeam = (players: (string | PlayerInput)[]) =>
  world.store.teams.save(
    {
      ...{ id: null, kind: 'own', name: '', region: 'euw1' },
      players: players.map((each) => (typeof each === 'string' ? member(each) : each)),
    },
    world.now(),
  )

async function settled() {
  while (world.teamLoad.isRunning()) await new Promise((done) => setTimeout(done, 1))
}
async function load() {
  world.teamLoad.start()
  await settled()
}
/** The page of these teams is open, and what that begins has ended. spec: SCOUT-008 */
async function opened(...teamIds: string[]) {
  await world.refresh.show(teamIds, [])
  await settled()
}

type Kind = 'lookup' | 'rank' | 'mastery' | 'list' | 'match'
function kindOf(path: string): Kind {
  if (path.startsWith('/riot/')) return 'lookup'
  if (path.startsWith('/lol/league/')) return 'rank'
  if (path.startsWith('/lol/champion-mastery/')) return 'mastery'
  return path.includes('/by-puuid/') ? 'list' : 'match'
}
/** Without the lists of tournament games, which have their own tests (ACC-009.S4). */
const kinds = () => world.riot.requests.filter(({ path }) => !path.includes('type=tourney')).map(({ path }) => kindOf(path))
const matchRequests = () => world.riot.matchRequests()
/** Riot lists the match but does not deliver it. */
const withhold = (id: string) => {
  world.riot.fault = (_host, path) => (path.endsWith(id) ? { status: 404 } : undefined)
}

const accountNamed = async (name: string) => (await world.store.allAccounts()).find((each) => each.name === name)!
const loadOf = async (name: string) => (await world.teamLoad.state()).accounts.get((await accountNamed(name)).id)!
const teamNames = async () => (await world.store.teams.list()).map(({ name }) => name)

it('@spec SCOUT-006.S2 looks up everybody, then rank and mastery, then the lists, then the matches', async () => {
  for (const name of ['Ash', 'Birch', 'Cedar']) person(name, 2)
  await enemy(['Ash', 'Birch', 'Cedar'])
  await load()
  expect(kinds()).toEqual([
    ...['lookup', 'lookup', 'lookup'],
    ...['rank', 'mastery', 'rank', 'mastery', 'rank', 'mastery'],
    ...['list', 'list', 'list'],
    ...Array<string>(6).fill('match'),
  ])
  const ash = await accountNamed('Ash')
  expect(ash).toMatchObject({ ranks: { solo: { tier: 'GOLD', division: 'II', points: 45 } }, notFound: false })
  expect(await world.store.mastery([ash.id])).toEqual(new Map([[266, 1_000]]))
  expect(await loadOf('Ash')).toEqual({ open: 0, loaded: 2, notFound: false, looked: true, planned: true, looking: false, doneAt: null, since: null })
  const [team] = await world.store.teams.list()
  expect(team!.lookedAt).not.toBeNull()
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: null })
})

it('@spec SCOUT-008.S7 asks for nothing at all when the team was loaded an hour ago', async () => {
  person('Ash', 5)
  await enemy(['Ash'])
  await load()
  world.riot.requests.length = 0
  world.pass(HOUR)
  await load()
  expect(world.riot.requests).toEqual([])
})

it('@spec SCOUT-006.S3 takes the nearest match day first, the own team second, and gives 20 to everybody before anyone gets more', async () => {
  const names = ['Ash', 'Birch', 'Cedar', 'Dove', 'Elm']
  const players = names.map((name) => person(name, 30))
  const nameOf = (id: string) => players.findIndex((player) => world.riot.matchText(id, KEY).includes(world.riot.puuid(player, KEY)))
  await enemy(['Dove'], 9, 'Later')
  await enemy(['Ash', 'Birch'], 2, 'Sooner')
  await ownTeam(['Cedar'])
  await enemy(['Elm'], 12, 'Latest')
  await load()
  const order = matchRequests().map((id) => names[nameOf(id)]!)
  expect(order).toHaveLength(150)
  // Ash and Birch in turns until both are complete, then the own team, then the later teams one after the other.
  for (let i = 2; i <= 60; i += 2) {
    const first = order.slice(0, i)
    expect(first.filter((name) => name === 'Ash')).toHaveLength(i / 2)
    expect(first.filter((name) => name === 'Birch')).toHaveLength(i / 2)
  }
  expect(order.slice(60)).toEqual([...Array<string>(30).fill('Cedar'), ...Array<string>(30).fill('Dove'), ...Array<string>(30).fill('Elm')])
  // Newest first.
  const started = (id: string) => Number(id.split('_')[1])
  const ash = matchRequests().filter((id) => nameOf(id) === 0)
  expect(ash).toEqual([...ash].sort((a, b) => started(b) - started(a)))
})

it('@spec SCOUT-006.S3 lets a player catch up who has fewer games, before anybody goes past 20', async () => {
  person('Ash', 40)
  await enemy(['Ash'])
  world.answered = () => {
    if (matchRequests().length === 26) void world.teamLoad.stop()
  }
  await load()
  world.answered = undefined
  person('Birch', 40)
  const [team] = await world.store.teams.list()
  await world.store.teams.save(
    {
      ...{ id: team!.id, kind: 'enemy', name: 'Owls', region: 'euw1' },
      players: [{ ...member('Ash'), id: team!.players[0]!.id }, member('Birch')],
    },
    world.now(),
  )
  const before = matchRequests().length
  await load()
  const birch = await accountNamed('Birch')
  const first = matchRequests().slice(before, before + 25)
  const linked = await world.store.knownMatches(birch.id)
  expect(first.every((id) => linked.has(id))).toBe(true)
})

it('@spec SCOUT-006.S4 loads the newest 100 of both accounts together', async () => {
  const main = person('Ash')
  const second = person('Ashtwo')
  const all: string[] = []
  for (let i = 140; i > 0; i--) all.push(...play([i % 2 ? main : second], 1, {}, -(i - 1) * HOUR))
  await enemy([member('Ash', 'Ash#EUW', 'Ashtwo#EUW')])
  await load()
  expect([...matchRequests()].sort()).toEqual(all.slice(-100).sort())
  expect((await loadOf('Ash')).loaded + (await loadOf('Ashtwo')).loaded).toBe(100)
  expect((await loadOf('Ash')).open + (await loadOf('Ashtwo')).open).toBe(0)
})

it('@spec SCOUT-006.S5 asks once for a match of several players, and not for a stored one', async () => {
  const ash = person('Ash')
  const birch = person('Birch')
  const rowan = person('Rowan')
  const [shared] = play([ash, birch], 1)
  const [own] = play([rowan, ash], 1, {}, MINUTE)
  await world.add('Rowan#EUW')
  world.riot.requests.length = 0
  await enemy(['Ash', 'Birch'])
  await load()
  expect(matchRequests()).toEqual([shared])
  expect(matchRequests()).not.toContain(own)
  expect((await loadOf('Ash')).loaded).toBe(2)
  expect((await loadOf('Birch')).loaded).toBe(1)
  expect(await world.store.countMatches()).toBe(1)
})

it('@spec SCOUT-006.S6 SCOUT-007.S1 goes on after a restart, and says how far it is', async () => {
  person('Ash', 100)
  await enemy(['Ash'])
  world.answered = () => {
    if (matchRequests().length === 41) void world.teamLoad.stop()
  }
  await load()
  world.answered = undefined
  expect(await loadOf('Ash')).toEqual({ open: 60, loaded: 40, notFound: false, looked: true, planned: true, looking: false, doneAt: null, since: null })
  const first = matchRequests()
  await world.restart()
  world.riot.requests.length = 0
  await load()
  expect(kinds()).toEqual(Array<string>(60).fill('match'))
  expect(matchRequests().filter((id) => first.slice(0, 40).includes(id))).toEqual([])
  expect((await loadOf('Ash')).loaded).toBe(100)
})

it('@spec SCOUT-007.S1 expects an end while it is loading', async () => {
  person('Ash', 100)
  await enemy(['Ash'])
  let seen: Awaited<ReturnType<typeof world.teamLoad.state>> | undefined
  let at = 0
  world.waiting = async () => {
    if (seen) return
    seen = await world.teamLoad.state()
    at = world.now()
  }
  await load()
  expect(seen).toMatchObject({ running: true, waiting: null })
  // 100 matches at 70 requests in 2 minutes.
  const { doneAt } = [...seen!.accounts.values()][0]!
  expect(doneAt! - at).toBeGreaterThan(MINUTE)
  expect(doneAt! - at).toBeLessThan(3 * MINUTE)
})

it('@spec SCOUT-006.S1 SCOUT-007.S2 sends nothing for a team while the own update runs, and goes on by itself', async () => {
  const rowan = person('Rowan', 3)
  await world.add('Rowan#EUW')
  person('Ash', 40)
  await enemy(['Ash'])
  const fresh = new Set(play([rowan], 30, {}, 30 * MINUTE))
  let ownFrom = -1
  let ownTo = -1
  const asked: Promise<unknown>[] = []
  world.answered = () => {
    if (ownFrom < 0 && matchRequests().length === 3 + 10) {
      ownFrom = world.riot.requests.length
      world.sync.start(undefined, { asked: true })
    } else if (ownFrom >= 0 && world.sync.isRunning()) {
      asked.push(world.teamLoad.state().then(({ waiting }) => waiting))
    }
    if (ownTo < 0 && matchRequests().filter((id) => fresh.has(id)).length === fresh.size) ownTo = world.riot.requests.length
  }
  await load()
  await world.idle()

  const during = world.riot.requests.slice(ownFrom, ownTo)
  const team = during.filter(({ path }) => kindOf(path) === 'match' && !fresh.has(path.split('/').at(-1)!))
  expect(team).toEqual([])
  expect(ownTo).toBeGreaterThan(ownFrom)
  expect(await Promise.all(asked)).toContain('ownUpdate')
  expect((await loadOf('Ash')).loaded).toBe(40)
})

it('@spec SCOUT-006.S1 looks up a team that was just entered at once, and nothing else during the own update', async () => {
  person('Rowan', 3)
  await world.add('Rowan#EUW')
  person('Ash', 2)
  play([world.riot.player('Unused')], 1)
  await enemy(['Ash'])
  world.riot.requests.length = 0
  let release!: () => void
  const held = new Promise<void>((done) => (release = done))
  const idle = { ...world.sync, isRunning: () => !released, idle: () => held, onStart: () => () => {} }
  let released = false
  const loader = createTeamLoad({
    store: world.store,
    riot: world.riotClient,
    sync: idle,
    clock: { now: world.now, wait: async (ms) => void world.pass(ms) },
    changed: () => {},
  })
  loader.start()
  await new Promise((done) => setTimeout(done, 30))
  expect(kinds()).toEqual(['lookup'])
  expect(await loader.state()).toMatchObject({ running: true, waiting: 'ownUpdate' })
  released = true
  release()
  while (loader.isRunning()) await new Promise((done) => setTimeout(done, 1))
  expect(kinds()).toEqual(['lookup', 'rank', 'mastery', 'list', 'match', 'match'])
})

it('@spec SCOUT-006.S7 goes on after a match Riot does not deliver, and gives it up after three tries', async () => {
  const ash = person('Ash')
  const [broken, ...others] = play([ash], 4).reverse()
  await enemy(['Ash'])
  withhold(broken!)
  await load()
  expect([...matchRequests()].sort()).toEqual([broken, ...others].sort())
  expect((await loadOf('Ash')).loaded).toBe(3)
  for (const open of [1, 0, 0]) {
    world.pass(HOUR)
    await load()
    expect((await loadOf('Ash')).open).toBe(open)
  }
  expect(matchRequests().filter((id) => id === broken)).toHaveLength(3)
})

it('@spec SCOUT-006.S7 never counts a try for an own account', async () => {
  const ash = person('Ash')
  const [broken] = play([ash], 1)
  await enemy(['Ash'])
  const own = await world.store.addAccount({ name: 'Rowan', tag: 'EUW', region: 'euw1', puuid: 'somebody' }, world.now())
  await world.store.addJobs(own, [broken!], world.now())
  withhold(broken!)
  await load()
  expect(await world.store.openMatches([own])).toEqual([{ matchId: broken, accountId: own, tries: 0, tournament: false }])
  expect(await world.store.openMatches([(await accountNamed('Ash')).id])).toMatchObject([{ tries: 1 }])
})

it('@spec SCOUT-006.S8 leaves a player who is an own account to the own update', async () => {
  person('Rowan', 3)
  await world.add('Rowan#EUW')
  person('Ash', 2)
  await ownTeam([{ ...member('Me'), me: true, riotIds: [] }, member('Ash'), member('Rowan')])
  world.riot.requests.length = 0
  await load()
  expect(kinds()).toEqual(['lookup', 'rank', 'mastery', 'list', 'match', 'match'])
  expect((await world.teamLoad.state()).accounts.size).toBe(1)
})

it('@spec SCOUT-005.S1 marks a Riot ID that Riot does not know, loads the others, and this one after the correction', async () => {
  person('Ash', 2)
  person('Birch', 2)
  await enemy(['Ash', member('Birch', 'Birch#OOPS')])
  await load()
  expect(await loadOf('Birch')).toEqual({ open: 0, loaded: 0, notFound: true, looked: true, planned: true, looking: false, doneAt: null, since: null })
  expect((await loadOf('Ash')).loaded).toBe(2)
  // Not asked for again on the same day.
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])

  // What the correction does: the right name, without a mark.
  await world.store.changeAccount((await accountNamed('Birch')).id, { tag: 'EUW', notFound: false }, world.now())
  await load()
  expect((await loadOf('Birch')).loaded).toBe(2)
})

it('@spec SCOUT-005.S2 SCOUT-007.S2 waits without a connection or during a fault, and never calls anybody not found', async () => {
  person('Ash', 2)
  await enemy(['Ash'])
  world.offline = true
  await load()
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: 'offline' })
  expect((await loadOf('Ash')).notFound).toBe(false)
  world.offline = false
  world.riot.fault = () => ({ status: 503 })
  await load()
  expect(await world.teamLoad.state()).toMatchObject({ waiting: 'riot' })
  expect((await loadOf('Ash')).notFound).toBe(false)
  world.riot.fault = undefined
  await load()
  expect(await world.teamLoad.state()).toMatchObject({ waiting: null })
  expect((await loadOf('Ash')).loaded).toBe(2)
})

it('stops after four faults in a row', async () => {
  const names = ['Ash', 'Birch', 'Cedar', 'Dove', 'Elm', 'Fir']
  for (const name of names) person(name, 1)
  await enemy(names)
  world.riot.fault = () => ({ status: 503 })
  await load()
  expect(world.riot.requests).toHaveLength(4)
})

it('@spec SCOUT-007.S2 stops when the key is rejected, and goes on with a new one', async () => {
  person('Ash', 5)
  await enemy(['Ash'])
  world.answered = () => {
    if (matchRequests().length === 2) world.riot.keys.delete(KEY)
  }
  await load()
  world.answered = undefined
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: 'key' })
  const sent = world.riot.requests.length
  await load()
  expect(world.riot.requests).toHaveLength(sent)

  expect(await world.service.submitKey(OTHER_KEY)).toEqual({ ok: true })
  await world.idle()
  await load()
  expect((await loadOf('Ash')).loaded).toBe(5)
  expect(await world.teamLoad.state()).toMatchObject({ waiting: null })
})

it('waits as long as Riot asks, and says so', async () => {
  person('Ash', 3)
  await enemy(['Ash'])
  let refused = false
  world.riot.fault = (_host, path) => {
    if (refused || kindOf(path) !== 'match') return undefined
    refused = true
    return { status: 429, headers: { 'retry-after': '45' } }
  }
  let said: unknown
  let from = 0
  let sent = 0
  world.waiting = async () => {
    from = world.now()
    sent = world.riot.requests.length
    said = (await world.teamLoad.state()).waiting
  }
  await load()
  expect(said).toBe('riot')
  expect(world.riot.requests[sent]!.at - from).toBeGreaterThanOrEqual(44_000)
  expect((await loadOf('Ash')).loaded).toBe(3)
})

it('@spec SCOUT-008.S1 SCOUT-008.S2 looks for new games of a team that is opened, before and after its match, and of no other', async () => {
  const ash = person('Ash', 2)
  const id = await enemy(['Ash'], 1)
  await load()
  world.pass(DAY)
  play([ash], 2)
  world.riot.requests.length = 0
  await world.restart()
  await load()
  expect(world.riot.requests).toEqual([])
  // The match day itself.
  await opened(id)
  expect(kinds()).toEqual(['list', 'rank', 'mastery', 'match', 'match'])
  await opened()
  world.pass(3 * DAY)
  play([ash], 1)
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: null })
  await opened(id)
  expect(kinds()).toEqual(['list', 'rank', 'mastery', 'match'])
})

it('@spec SCOUT-008.S3 looks at every player again when asked, also after an hour', async () => {
  const ash = person('Ash', 2)
  person('Birch', 2)
  const id = await enemy(['Ash', 'Birch'])
  await load()
  world.pass(HOUR)
  play([ash], 1, {}, 30 * MINUTE)
  world.riot.requests.length = 0
  await world.teamLoad.renew(id)
  await settled()
  expect(kinds()).toEqual(['list', 'rank', 'mastery', 'list', 'match'])
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
})

it('@spec SCOUT-008.S3 loads a past team completely when it is asked for', async () => {
  const ash = person('Ash', 2)
  const id = await enemy(['Ash'], 1)
  await load()
  world.pass(3 * DAY)
  play([ash], 3)
  world.riot.requests.length = 0
  await world.teamLoad.renew(id)
  await settled()
  expect(matchRequests()).toHaveLength(3)
})

it('@spec SCOUT-009.S1 keeps a team of long ago with everything loaded for it, and asks for nothing', async () => {
  person('Ash', 2)
  await enemy(['Ash'], 0, 'Old')
  await load()
  const accounts = await world.store.allAccounts()
  world.pass(400 * DAY)
  world.riot.requests.length = 0
  await world.restart()
  await load()
  expect(await teamNames()).toEqual(['Old'])
  expect(await world.store.allAccounts()).toEqual(accounts)
  expect(await world.store.games(accounts.map(({ id }) => id))).toHaveLength(2)
  expect(world.riot.requests).toEqual([])
})

it('@spec SCOUT-009.S8 loads only the new games of an archived team that gets a new match', async () => {
  const ash = person('Ash', 2)
  const id = await enemy(['Ash'], 0, 'Again')
  await load()
  world.pass(100 * DAY)
  play([ash], 1)
  world.riot.requests.length = 0
  await matchIn(id, 2)
  await load()
  await opened(id)
  expect(matchRequests()).toHaveLength(1)
  expect(await world.store.games((await world.store.allAccounts()).map(({ id }) => id))).toHaveLength(3)
})

it('puts two rows together that turn out to be one person, and keeps the own one', async () => {
  const rowan = person('Rowan', 2)
  await world.add('Rowan#EUW')
  rowan.name = 'Rowena'
  world.riot.play([rowan])
  await enemy([member('Rowena')])
  await load()
  expect((await world.store.allAccounts()).map(({ name, own }) => [name, own])).toEqual([['Rowan', true]])
  expect((await world.state()).accounts).toHaveLength(1)
  expect((await world.store.teams.list())[0]!.players[0]!.accounts.map(({ name }) => name)).toEqual(['Rowan'])
})

/** The same riot ID in a second own row, as an earlier version of the app or a rename could leave it behind. */
async function secondRow(name: string, removed: boolean): Promise<string> {
  const id = await world.store.addAccount({ name, tag: 'EUW', region: 'euw1', puuid: '' }, world.now())
  await world.store.changeAccount(id, { puuid: null, removedAt: removed ? world.now() : null }, world.now())
  return id
}

it('looks up an own account that was removed only once, although another own row is the same person', async () => {
  person('Rowan', 2)
  const [first] = await world.add('Rowan#EUW')
  await world.service.removeAccount(first!)
  await enemy(['Rowan'])
  await world.store.changeAccount(first!, { puuid: null }, world.now())
  const second = await secondRow('Rowan', false)
  world.riot.requests.length = 0
  world.answered = () => {
    if (world.riot.requests.length > 20) void world.teamLoad.stop()
  }
  await load()
  expect(kinds().filter((kind) => kind === 'lookup')).toHaveLength(1)
  // Neither own row is replaced.
  expect((await world.store.accounts()).map(({ id }) => id).sort()).toEqual([first, second].sort())
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
})

it('prefers the own account in the sidebar over a removed one for the same person', async () => {
  person('Rowan', 1)
  await enemy(['Rowan'])
  await secondRow('Rowan', true)
  const shown = await secondRow('Rowan', false)
  await load()
  expect((await world.store.teams.list())[0]!.players[0]!.accounts.map(({ id }) => id)).toEqual([shown])
  expect((await world.store.accounts()).length).toBe(2)
})

/** Every call of the service that an own page reads. */
async function ownPages(): Promise<unknown> {
  const { service } = world
  const champions = (await service.getChampions()).map(({ id }) => id)
  const answers = [
    await service.getState(),
    await service.getOverview(ALL_GAMES, 100),
    await service.getOverview({ ...ALL_GAMES, period: 'season' }, 100),
    await world.strengths.getStrengths(ALL_GAMES, null),
    await Promise.all(champions.map((id) => service.getChampion(ALL_GAMES, id, 'lane', 100))),
    await service.getPool(),
    champions,
    await service.getPlayedIn(),
    await Promise.all(ROLES.map((role) => service.getCounterPick(role, null, 'with'))),
  ]
  // The clock of the test goes on: times of the last answer move, and older games weigh less in the last digits.
  return JSON.parse(
    JSON.stringify(answers, (key, value: unknown) =>
      key === 'lastSuccessAt' ? undefined : typeof value === 'number' && !Number.isInteger(value) ? Number(value.toFixed(3)) : value,
    ),
  )
}

it('@spec SCOUT-010.S1 SCOUT-010.S2 loading a team changes nothing on the own pages, also with shared matches', async () => {
  const rowan = person('Rowan', 3)
  const foe = person('Foe', 2)
  world.riot.play([rowan, foe], { startedAt: world.now() - 10 * HOUR })
  await world.add('Rowan#EUW')
  await world.update()
  // One that the own update has not seen yet, and one of a new season.
  const unseen = world.riot.play([rowan, foe], { startedAt: world.now() - MINUTE, minutes: 14 })
  world.riot.play([foe], { patch: '17.1', championId: 157, minutes: 14 })
  const before = await ownPages()
  await enemy(['Foe'])
  await load()
  expect((await loadOf('Foe')).loaded).toBe(5)
  expect(await ownPages()).toEqual(before)

  // The own update links the stored match without asking for it.
  world.riot.requests.length = 0
  await world.update()
  expect(matchRequests()).not.toContain(unseen)
  expect((await world.overview()).games).toBe(5)
})

it('@spec SCOUT-008.S4 asks only for the list of a player without new games, and counts the requests', async () => {
  const names = ['Ash', 'Birch', 'Cedar', 'Dove', 'Elm', 'Fir', 'Gum']
  const players = names.map((name) => person(name, 3))
  const id = await enemy(names, 9)
  const count = async () => {
    world.riot.requests.length = 0
    await load()
    await opened(id)
    const found: Partial<Record<Kind, number>> = {}
    for (const kind of kinds()) found[kind] = (found[kind] ?? 0) + 1
    return found
  }
  expect(await count()).toEqual({ lookup: 7, rank: 7, mastery: 7, list: 7, match: 21 })
  world.pass(HOUR)
  expect(await count()).toEqual({})
  await world.restart()
  expect(await count()).toEqual({})
  world.pass(DAY)
  expect(await count()).toEqual({ list: 7 })
  world.pass(DAY)
  for (const player of players) play([player], 1)
  players[0]!.rank = { tier: 'PLATINUM', rank: 'IV', leaguePoints: 1 }
  expect(await count()).toEqual({ list: 7, rank: 7, mastery: 7, match: 7 })
  expect((await accountNamed('Ash')).ranks.solo?.tier).toBe('PLATINUM')
})

it('@spec SCOUT-008.S4 does not ask for ever for a mastery that Riot refuses', async () => {
  person('Ash', 1)
  const id = await enemy(['Ash'])
  world.riot.fault = (_host, path) => (kindOf(path) === 'mastery' ? { status: 403 } : undefined)
  await load()
  world.pass(DAY)
  world.riot.requests.length = 0
  await opened(id)
  expect(kinds()).toEqual(['list'])
})

it('@spec SCOUT-008.S2 finishes what a click on a past team asked for, but looks for nothing new on the next day', async () => {
  const ash = person('Ash', 2)
  const id = await enemy(['Ash'], 1)
  await load()
  world.pass(3 * DAY)
  play([ash], 3)
  world.answered = () => {
    if (world.riot.matchRequests().length === 3) void world.teamLoad.stop()
  }
  await world.teamLoad.renew(id)
  await settled()
  world.answered = undefined
  world.pass(DAY)
  play([ash], 1)
  world.riot.requests.length = 0
  await load()
  // The matches from the click, not the new one.
  expect(kinds()).toEqual(['match', 'match', 'match'])
  world.pass(DAY)
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
})

it('says which accounts a team that is loaded at the moment needs', async () => {
  person('Ash', 1)
  person('Birch', 1)
  const past = await enemy(['Ash'], -2, 'Past')
  await enemy(['Birch'], 2, 'Next')
  expect(await loadOf('Ash')).toMatchObject({ planned: false, looked: false })
  expect(await loadOf('Birch')).toMatchObject({ planned: true, looked: false })
  await world.store.teams.renew(past, world.now())
  expect(await loadOf('Ash')).toMatchObject({ planned: true })
})

const PHASES = ['lookup', 'rank', 'mastery', 'list', 'match', 'limit'] as const

it.each(PHASES)('@spec SCOUT-006.S1 stops at once when an own update starts during the request (%s)', async (phase) => {
  for (const name of ['Ash', 'Birch']) person(name, 2)
  await enemy([member('Ash', 'Ash#EUW', 'Birch#EUW')])
  // An own update that starts and does not end.
  let running = false
  const listeners = new Set<() => void>()
  const loader = createTeamLoad({
    store: world.store,
    riot: world.riotClient,
    sync: {
      isRunning: () => running,
      idle: () => (running ? new Promise<void>(() => {}) : Promise.resolve()),
      onStart: (listener) => (listeners.add(listener), () => void listeners.delete(listener)),
    },
    // Waits until it is stopped, and like a timer says nothing about a signal that was aborted before.
    clock: { now: world.now, wait: (_ms, signal) => new Promise((_done, fail) => signal?.addEventListener('abort', () => fail(signal.reason))) },
    changed: () => {},
  })
  if (phase === 'limit') world.riot.fault = (_host, path) => (kindOf(path) === 'match' ? { status: 429, headers: { 'retry-after': '45' } } : undefined)
  world.answered = () => {
    if (running || kindOf(world.riot.requests.at(-1)!.path) !== (phase === 'limit' ? 'match' : phase)) return
    running = true
    listeners.forEach((listener) => listener())
  }
  loader.start()
  while (!running) await new Promise((done) => setTimeout(done, 1))
  await new Promise((done) => setTimeout(done, 20))
  const stopped = await Promise.race([loader.stop().then(() => true), new Promise((done) => setTimeout(() => done(false), 500))])
  expect(stopped).toBe(true)
})

it('@spec SCOUT-007.S1 expects the first team earlier than the second, about when each of them is done', async () => {
  person('Ash', 100)
  person('Birch', 100)
  person('Cedar', 100)
  await enemy(['Ash', 'Birch'], 2, 'Sooner')
  await enemy(['Cedar'], 9, 'Later')
  const expected: Record<string, number> = {}
  world.waiting = async () => {
    if (expected.Cedar !== undefined || matchRequests().length === 0) return
    for (const name of ['Ash', 'Birch', 'Cedar']) expected[name] = (await loadOf(name)).doneAt!
  }
  const done: Record<string, number> = {}
  world.answered = () => {
    const count = matchRequests().length
    if (count === 200) done.first = world.now()
    if (count === 300) done.second = world.now()
  }
  await load()
  expect(Math.abs(expected.Ash! - done.first!)).toBeLessThan(MINUTE / 2)
  expect(Math.abs(expected.Birch! - done.first!)).toBeLessThan(MINUTE / 2)
  expect(Math.abs(expected.Cedar! - done.second!)).toBeLessThan(MINUTE / 2)
  expect(done.second! - done.first!).toBeGreaterThan(MINUTE)
})

const LOADED = async () => {
  const rowan = person('Rowan', 1)
  await world.add('Rowan#EUW')
  person('Ash', 2)
  const id = await enemy(['Ash'])
  await load()
  return { id, rowan }
}

it('@spec SCOUT-007.S2 says what a new look waits for, also when every player is loaded', async () => {
  const { id, rowan } = await LOADED()
  expect(await loadOf('Ash')).toMatchObject({ looking: false, doneAt: null })
  const look = async () => {
    const { waiting } = await world.teamLoad.state()
    const { looking, open, doneAt } = await loadOf('Ash')
    return { waiting, looking, open, doneAt }
  }
  const pending = (waiting: string) => ({ waiting, looking: true, open: 0, doneAt: null })
  world.pass(HOUR)

  world.offline = true
  await world.teamLoad.renew(id)
  await settled()
  expect(await look()).toEqual(pending('offline'))
  world.offline = false

  world.riot.fault = () => ({ status: 503 })
  await load()
  expect(await look()).toEqual(pending('riot'))
  world.riot.fault = undefined

  play([rowan], 1)
  let during: unknown
  world.answered = () => {
    if (!during && world.sync.isRunning()) during = look()
  }
  world.sync.start(undefined, { asked: true })
  await load()
  expect(await during).toEqual(pending('ownUpdate'))
  await world.idle()
  world.answered = undefined

  world.riot.keys.delete(KEY)
  world.pass(DAY)
  await world.teamLoad.renew(id)
  await settled()
  expect(await look()).toEqual(pending('key'))
})

it('@spec SCOUT-007.S2 names a fault that only left the mastery missing', async () => {
  person('Ash', 1)
  await enemy(['Ash'])
  world.riot.fault = (_host, path) => (kindOf(path) === 'mastery' ? { status: 503 } : undefined)
  await load()
  expect(await loadOf('Ash')).toMatchObject({ looking: true, loaded: 1 })
  expect((await world.teamLoad.state()).waiting).toBe('riot')
})

const loadAll = async (teamId: string) => {
  world.riot.requests.length = 0
  await world.teamLoad.renew(teamId, true)
  await settled()
}

it('@spec SCOUT-022.S1 SCOUT-006.S4 loads the rest of the season after a click, the newest first', async () => {
  const ash = person('Ash')
  const other = person('Ashtwo')
  const ids: string[] = []
  // More than a page of Riot's list for the first account.
  for (let i = 230; i > 0; i--) ids.push(...play([i % 5 === 0 ? other : ash], 1, {}, -(i - 1) * HOUR))
  const id = await enemy([member('Ash', 'Ash#EUW', 'Ashtwo#EUW')])
  await load()
  expect([...matchRequests()].sort()).toEqual(ids.slice(-100).sort())
  await load()
  expect(matchRequests()).toHaveLength(100)

  await loadAll(id)
  expect(matchRequests()).toEqual(ids.slice(0, -100).reverse())
  expect((await loadOf('Ash')).loaded + (await loadOf('Ashtwo')).loaded).toBe(230)
  expect((await loadOf('Ash')).open + (await loadOf('Ashtwo')).open).toBe(0)
}, 60_000)

it('@spec SCOUT-022.S2 every player of every team gets the newest games before the rest of a season goes on', async () => {
  const played = [play([person('Ash')], 130), play([person('Birch')], 120), play([person('Cedar')], 110)]
  const first = await enemy(['Ash', 'Birch'], 2, 'Sooner')
  await enemy(['Cedar'], 9, 'Later')
  await loadAll(first)
  const order = matchRequests().map((id) => played.findIndex((ids) => ids.includes(id)))
  // 200 of the first team, 100 of the second, and only then the older ones of the first.
  expect(order.slice(200, 300)).toEqual(Array<number>(100).fill(2))
  expect(order.slice(300).sort()).toEqual([...Array<number>(30).fill(0), ...Array<number>(20).fill(1)])
}, 60_000)

it('@spec SCOUT-022.S3 loads the last season as well as long as a player has few games in this one', async () => {
  const ash = person('Ash')
  const birch = person('Birch')
  const lastYear = (player: FakePlayer, count: number, year = 2025) =>
    Array.from({ length: count }, (_, i) => world.riot.play([player], { startedAt: Date.UTC(year, 5, 1) + i * HOUR, patch: `${year - 2010}.11`, minutes: 14 }))
  const wanted = lastYear(ash, 105)
  lastYear(ash, 1, 2024)
  const unwanted = lastYear(birch, 3)
  play([ash], 20)
  play([birch], 115)
  const id = await enemy(['Ash', 'Birch'])
  await load()
  // The newest 100, whatever season they are from.
  expect((await loadOf('Ash')).loaded).toBe(100)
  await loadAll(id)
  expect((await loadOf('Ash')).loaded).toBe(125)
  expect((await loadOf('Birch')).loaded).toBe(115)
  expect(matchRequests()).toEqual(expect.arrayContaining(wanted.slice(0, 25)))
  expect(unwanted.some((each) => matchRequests().includes(each))).toBe(false)
  // Both look the same way when the team is opened on the next day: one request each.
  world.pass(DAY)
  world.riot.requests.length = 0
  await opened(id)
  expect(kinds()).toEqual(['list', 'list'])
}, 60_000)

it('@spec SCOUT-022.S4 stays complete with more than 100 new games, and a new player gets the whole season too', async () => {
  const ash = person('Ash', 110)
  person('Birch', 130)
  const id = await enemy(['Ash'], 9)
  await loadAll(id)
  world.pass(6 * DAY)
  play([ash], 120)
  await opened(id)
  expect((await loadOf('Ash')).loaded).toBe(230)

  const [stored] = await world.store.teams.list()
  const kept = { ...member('Ash'), id: stored!.players[0]!.id }
  await world.store.teams.save(
    { id, kind: 'enemy', name: 'Owls', region: 'euw1', players: [kept, member('Birch')] },
    world.now(),
  )
  await load()
  expect((await loadOf('Birch')).loaded).toBe(130)
  expect((await loadOf('Ash')).loaded).toBe(230)
}, 60_000)

it('@spec SCOUT-022.S4 loads the whole season of a player that another team had with the newest games on the same day', async () => {
  person('Ash', 130)
  await enemy(['Ash'], 2, 'Sooner')
  await load()
  const id = await enemy(['Ash'], 9, 'Later')
  await load()
  expect((await loadOf('Ash')).loaded).toBe(100)
  await loadAll(id)
  expect(kinds().filter((kind) => kind !== 'match')).toEqual(['list', 'list'])
  expect((await loadOf('Ash')).loaded).toBe(130)
}, 60_000)

it('@spec SCOUT-022.S5 goes on with a season that was asked for on the match day, also after midnight', async () => {
  person('Ash', 130)
  const id = await enemy(['Ash'], 0)
  await load()
  world.answered = () => {
    if (matchRequests().length === 11) void world.teamLoad.stop()
  }
  await loadAll(id)
  world.answered = undefined
  expect((await loadOf('Ash')).loaded).toBe(110)
  world.pass(DAY)
  await load()
  expect((await loadOf('Ash')).loaded).toBe(130)
}, 60_000)

it('@spec SCOUT-006.S4 SCOUT-022.S1 the season stops with the team that wanted it, also when another team has the same player', async () => {
  person('Ash', 130)
  const id = await enemy(['Ash'], 2, 'Sooner')
  await enemy(['Ash'], 9, 'Later')
  await load()
  world.answered = () => {
    if (matchRequests().length === 11) void world.teamLoad.stop()
  }
  await loadAll(id)
  world.answered = undefined
  expect(await loadOf('Ash')).toMatchObject({ loaded: 110, open: 20 })
  await world.store.teams.remove(id, world.now())
  expect((await loadOf('Ash')).open).toBe(0)
  await load()
  expect((await loadOf('Ash')).loaded).toBe(110)
}, 60_000)

it('@spec SCOUT-022.S5 SCOUT-006.S6 loads the season of a past team after a click, also when the app was closed in between', async () => {
  person('Ash', 130)
  const id = await enemy(['Ash'], 1)
  await load()
  world.pass(20 * DAY)
  world.answered = () => {
    if (matchRequests().length === 11) void world.teamLoad.stop()
  }
  await loadAll(id)
  world.answered = undefined
  expect((await loadOf('Ash')).loaded).toBe(110)
  await world.restart()
  await load()
  expect((await loadOf('Ash')).loaded).toBe(130)
  world.pass(DAY)
  world.riot.requests.length = 0
  await load()
  expect(world.riot.requests).toEqual([])
}, 60_000)

const tournamentLists = () => world.riot.requests.filter(({ path }) => path.includes('type=tourney')).length

it('@spec ACC-009.S4 asks for the tournament games of a player of a team once a day, and after a click', async () => {
  const ash = person('Ash', 2)
  const [tournament] = play([ash], 1, { queue: TOURNAMENT }, MINUTE)
  const id = await enemy(['Ash'])
  await load()
  expect(tournamentLists()).toBe(1)
  // Before the ranked ones of the same account.
  expect(matchRequests()[0]).toBe(tournament)
  expect((await loadOf('Ash')).loaded).toBe(3)

  world.riot.requests.length = 0
  world.pass(MINUTE)
  await world.teamLoad.renew(id)
  await settled()
  expect(tournamentLists()).toBe(1)
  expect(matchRequests()).toEqual([])

  world.riot.requests.length = 0
  world.pass(DAY)
  await opened(id)
  expect(tournamentLists()).toBe(1)
})

it('@spec ACC-009.S4 SCOUT-006.S4 loads tournament games besides the newest 100, not instead of some of them', async () => {
  const ash = person('Ash')
  const ranked = play([ash], 110, {}, -DAY)
  const tournaments = play([ash], 3, { queue: TOURNAMENT })
  await enemy(['Ash'])
  await load()
  expect([...matchRequests()].sort()).toEqual([...ranked.slice(-100), ...tournaments].sort())
  expect((await loadOf('Ash')).open).toBe(0)

  // A later look adds nothing older.
  world.riot.requests.length = 0
  world.pass(DAY)
  await load()
  expect(matchRequests()).toEqual([])
})

it('@spec ACC-009.S4 loads everything else when the tournament list fails', async () => {
  person('Ash', 2)
  person('Birch', 2)
  await enemy(['Ash', 'Birch'])
  world.riot.fault = (_host, path) => (path.includes('type=tourney') ? { status: 400 } : undefined)
  await load()
  expect((await loadOf('Ash')).loaded).toBe(2)
  expect((await loadOf('Birch')).loaded).toBe(2)
  expect(await world.teamLoad.state()).toMatchObject({ running: false, waiting: null })
})

it('@spec SET-024.S2 before a restart for an update the match of a team on its way is stored, and the rest later', async () => {
  person('Ash', 6)
  await enemy(['Ash'])
  let finished: Promise<void> | undefined
  world.answered = () => {
    if (matchRequests().length === 2) finished ??= world.teamLoad.finish()
  }
  await load()
  await finished
  expect(matchRequests()).toHaveLength(2)
  expect(await loadOf('Ash')).toMatchObject({ loaded: 2, open: 4 })
  world.answered = undefined
  await load()
  expect(matchRequests()).toHaveLength(2)
  world.teamLoad.resume()
  await settled()
  expect(await loadOf('Ash')).toMatchObject({ loaded: 6, open: 0 })
})
