// The numbers of champions nobody of us plays: the lane on the blind pick page, and the pairs of the next enemy. spec: CNTR-018, SYN-014
import { beforeEach, expect, it } from 'vitest'
import type { Role } from '../../src/core/match'
import { addDays, dayOf, type PlayerInput } from '../../src/core/team'
import { createFixtures } from '../../src/main/fixtures'
import { counterInputs } from '../../src/main/inputs'
import { createTeamService } from '../../src/main/teamService'
import { ALL_CHAMPIONS, type FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AATROX, AHRI, DARIUS, LUX, JINX, THRESH, ZED, LEONA, YASUO, SYLAS] = [266, 103, 122, 99, 222, 412, 238, 89, 157, 517]
const IDS = ALL_CHAMPIONS.map(({ key }) => Number(key))
const MID = 'MIDDLE'

let world: World
beforeEach(async () => {
  world = createWorld({ withSources: true, withTeams: true })
  await world.service.submitKey(KEY)
  await world.update()
  // The first one is played most, in every role.
  for (const role of ['TOP', 'JUNGLE', MID, 'BOTTOM', 'UTILITY']) IDS.forEach((id, i) => world.sources.strength(id, role, 50, 30_000 - i * 1_000))
  return () => world.close()
})

let minute = 0
function play(player: FakePlayer, role: Role, championId: number, games: number) {
  for (let i = 0; i < games; i++) world.riot.play([player], { startedAt: world.now() - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: i % 2 === 0, against: { [role]: ZED } })
}
/** With these champions in the pool, whose numbers are loaded. */
async function withPool(...champions: number[]) {
  const player = world.riot.player('Rowan')
  for (const id of champions) play(player, MID, id, 6)
  await world.add('Rowan#EUW')
  world.sources.requests.length = 0
}
const page = async (role: Role = MID) => {
  const found = await world.service.getBlindPick(role, [])
  if (found.kind === 'empty') throw new Error(found.reason)
  return found
}
const verdict = async (id: number, role: Role = MID) => (await page(role)).general.find(({ champion }) => champion.id === id)!.verdict
/** What was asked for, once for both sources. */
const asked = () => [...new Set(world.sources.requests.filter(({ champion }) => champion > 0).map(({ champion, role }) => `${champion} ${role}`))]
const open = async (role: Role | null = MID) => {
  await world.service.wantOnPage(role && { kind: 'lane', role })
  await world.idle()
}

it('@spec CNTR-018.S1 asks for those of the 15 most played that are missing, the most played first, and says how far it is', async () => {
  const pool = [IDS[3]!, IDS[0]!, IDS[16]!, IDS[7]!, IDS[8]!, IDS[14]!]
  await withPool(...pool)
  expect((await page()).most).toEqual({ loaded: 5, wanted: 15 })
  const seen = new Set<string>()
  const watching: Promise<void>[] = []
  world.changed.mockImplementation(() => void watching.push(page().then(({ most, general }) => void seen.add(`${most.loaded} of ${most.wanted}, ${general.filter((row) => row.verdict !== 'none').length} rows`))))
  await open()
  await Promise.all(watching)
  const missing = IDS.slice(0, 15).filter((id) => !pool.includes(id))
  expect(missing).toHaveLength(10)
  expect(asked()).toEqual(missing.map((id) => `${id} ${MID}`))
  expect([...seen]).toEqual(expect.arrayContaining(['5 of 15, 6 rows', '6 of 15, 7 rows', '15 of 15, 16 rows']))
  // One after the other with a pause, each source once, and nothing about a player.
  expect(world.sources.requests).toHaveLength(20)
  const gaps = world.sources.requests.slice(1).map(({ at }, i) => at - world.sources.requests[i]!.at)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1_500)
  expect(world.together).toBe(1)
  expect(JSON.stringify(world.sources.requests)).not.toMatch(/Rowan|EUW/i)
  // Opened again on the same patch, nothing is due.
  await open()
  expect(world.sources.requests).toHaveLength(20)
})

it('@spec CNTR-018.S1 @spec CNTR-001 the own pool comes before the rest of the lane', async () => {
  const player = world.riot.player('Rowan')
  play(player, MID, IDS[15]!, 7)
  play(player, MID, IDS[16]!, 6)
  await world.service.wantOnPage({ kind: 'lane', role: MID })
  await world.add('Rowan#EUW')
  world.sources.requests.length = 0
  world.pass(4 * DAY)
  await world.update()
  expect(asked().slice(0, 3)).toEqual([`${IDS[15]} ${MID}`, `${IDS[16]} ${MID}`, `${IDS[0]} ${MID}`])
  expect(asked()).toHaveLength(17)
})

it('@spec CNTR-018.S2 with another lane or the page left, the rest is not asked for any more', async () => {
  await withPool(AHRI)
  let step = 0
  world.changed.mockImplementation(() => {
    const { length } = world.sources.requests
    if (step === 0 && length === 4) {
      step = 1
      void world.service.wantOnPage({ kind: 'lane', role: 'TOP' })
    }
    if (step === 1 && length === 8) {
      step = 2
      void world.service.wantOnPage(null)
    }
  })
  await open()
  const lanes = world.sources.requests.map(({ role }) => role)
  expect(lanes).toEqual([...Array(4).fill(MID), ...Array(4).fill('TOP')])
  world.counterLoad.start()
  await world.idle()
  expect(world.sources.requests).toHaveLength(8)
})

it('@spec CNTR-018.S2 left while the pause runs, nothing is sent at all', async () => {
  await withPool(AHRI)
  world.waiting = () => {
    void world.service.wantOnPage(null)
  }
  await open()
  expect(world.sources.requests.length).toBeLessThanOrEqual(1)
  // The question that was not sent counts as none.
  world.waiting = undefined
  world.sources.requests.length = 0
  await open()
  expect(asked().length).toBeGreaterThanOrEqual(13)
})

it('@spec CNTR-018.S3 a champion beyond the 15 is not loaded until it is clicked, and then it comes before the others', async () => {
  await withPool(AHRI)
  const [last] = IDS.slice(-1)
  expect(await verdict(last!)).toBe('none')
  let clicked = false
  world.changed.mockImplementation(() => {
    if (clicked || world.sources.requests.length !== 4) return
    clicked = true
    void world.service.loadChampion(last!)
  })
  await open()
  const order = asked()
  expect(order.indexOf(`${last} ${MID}`)).toBe(2)
  expect(order).toHaveLength(15)
  expect(await verdict(last!)).not.toBe('none')
  expect(await verdict(IDS[15]!)).toBe('none')

  // The page knows which one is on its way.
  world.sources.requests.length = 0
  const loading = world.service.loadChampion(IDS[15]!)
  expect((await page()).asked).toEqual([IDS[15]])
  await loading
  await world.idle()
  expect(asked()).toEqual([`${IDS[15]} ${MID}`])
  expect(await page()).toMatchObject({ asked: [] })
  expect(await verdict(IDS[15]!)).not.toBe('none')
})

it('@spec CNTR-018.S3 @spec CNTR-018.S2 without the page a click asks for nothing', async () => {
  await withPool(AHRI)
  await world.service.loadChampion(LUX)
  await world.idle()
  expect(world.sources.requests).toEqual([])
})

it('@spec CNTR-018.S4 without a connection what is there stays, and the rest comes once there is one', async () => {
  await withPool(AHRI, ZED)
  world.offline = true
  await open()
  expect(world.sources.requests).toEqual([])
  const found = await page()
  expect(found.most).toEqual({ loaded: 2, wanted: 15 })
  expect(found.general.filter((row) => row.verdict !== 'none')).toHaveLength(2)
  const { sources } = (await world.state()).status
  for (const name of ['opgg', 'lolalytics']) expect(sources.find(({ source }) => source === name)).toMatchObject({ state: 'failing', lastError: 'offline' })
  world.offline = false
  world.counterLoad.start()
  await world.idle()
  expect((await page()).most).toEqual({ loaded: 15, wanted: 15 })
})

it('@spec CNTR-018 the page can want only a lane or a pair of roles', () => {
  const check = (wish: unknown) => counterInputs.wantOnPage.safeParse([wish]).success
  expect([null, { kind: 'lane', role: MID }, { kind: 'pairs', lane: 'BOTTOM+UTILITY' }].map(check)).toEqual([true, true, true])
  expect([{ kind: 'lane', role: 'MID' }, { kind: 'pairs', lane: 'TOP+TOP' }, { kind: 'lane', role: MID, name: 'x' }, 'lane'].map(check)).toEqual([false, false, false, false])
})

const services = () => {
  const clock = { now: world.now, wait: async () => {} }
  return {
    teams: createTeamService({
      ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
      ...{ clock, changed: world.changed, reconnect: world.service.reconnectAccount },
    }),
    matches: createFixtures({ store: world.store, teamLoad: { start: () => world.teamLoad.start() }, clock, changed: world.changed }),
  }
}
const member = (name: string, role: Role, substitute = false): PlayerInput => ({ id: null, name, me: false, role, substitute, riotIds: [`${name}#EUW`] })
async function team(kind: 'own' | 'enemy', name: string, players: PlayerInput[]) {
  const result = await services().teams.saveTeam({ id: null, kind, name, region: 'euw1', players })
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
async function match(teamId: string, days: number) {
  const result = await services().matches.saveFixture({ id: null, teamId, date: addDays(dayOf(world.now()), days), league: 'alpine', withDraft: true, fearless: false })
  if (!result.ok) throw new Error(result.reason)
  return result.id
}
async function settle() {
  await world.idle()
  world.counterLoad.start()
  await world.idle()
}
const paired = () => [...new Set(world.sources.pairRequests.map(({ champion, role }) => `${champion} ${role}`))]
/** A player with so many games on each champion. */
function player(name: string, role: Role, games: [champion: number, games: number][]) {
  const found = world.riot.player(name)
  for (const [champion, count] of games) play(found, role, champion, count)
}

it('@spec SYN-014.S1 the three most played champions of each enemy player come after our own ones, once for each patch', async () => {
  player('Carry', 'BOTTOM', [[JINX, 12]])
  player('Enemybot', 'BOTTOM', [[LUX, 2], [ZED, 5], [YASUO, 4], [AHRI, 3]])
  player('Enemytop', 'TOP', [[DARIUS, 6], [AATROX, 1]])
  player('Enemysub', 'TOP', [[LEONA, 9]])
  await team('own', '', [member('Carry', 'BOTTOM')])
  const owls = await team('enemy', 'Owls', [member('Enemybot', 'BOTTOM'), member('Enemytop', 'TOP'), member('Enemysub', 'TOP', true)])
  await settle()
  // Without a match ahead nobody of them is asked for.
  expect(paired()).toEqual([`${JINX} BOTTOM`])
  await match(owls, 15)
  await settle()
  expect(paired()).toEqual([`${JINX} BOTTOM`])

  const id = await match(owls, 14)
  await settle()
  const theirs = [`${DARIUS} TOP`, `${AATROX} TOP`, `${ZED} BOTTOM`, `${YASUO} BOTTOM`, `${AHRI} BOTTOM`]
  expect(paired()).toEqual([`${JINX} BOTTOM`, ...theirs])
  expect(world.sources.pairRequests).toHaveLength(4 * 6)
  expect(JSON.stringify(world.sources.pairRequests)).not.toMatch(/Enemy|Owls|Carry|EUW/i)
  // The pages count our own champions as before.
  expect((await world.synergies.getSynergyPairs({ lane: 'BOTTOM+UTILITY', champion: null, ours: false, worst: false, count: 10, chosen: null })).numbers).toMatchObject({ wanted: 1, toCome: 0 })
  await settle()
  expect(world.sources.pairRequests).toHaveLength(4 * 6)

  // The substitute who plays this match counts in place of the starter.
  const sub = (await world.store.teams.list()).find((each) => each.id === owls)!.players.find(({ name }) => name === 'Enemysub')!
  await services().matches.setFixtureLineup(id, [sub.id])
  await settle()
  expect(paired().slice(6)).toEqual([`${LEONA} TOP`])
})

it('@spec SYN-014.S3 the loading starts by itself when a substitute is chosen for the match', async () => {
  player('Enemytop', 'TOP', [[AATROX, 5]])
  player('Enemysub', 'TOP', [[LEONA, 9]])
  const owls = await team('enemy', 'Owls', [member('Enemytop', 'TOP'), member('Enemysub', 'TOP', true)])
  const id = await match(owls, 3)
  let started = 0
  const matches = createFixtures({ store: world.store, teamLoad: { start: () => started++ }, clock: { now: world.now, wait: async () => {} }, changed: world.changed })
  await matches.setFixtureLineup(id, [(await world.store.teams.list()).find((each) => each.id === owls)!.players.find(({ name }) => name === 'Enemysub')!.id])
  expect(started).toBe(1)
})

it('@spec SYN-014.S1 a match of today counts, one of yesterday does not', async () => {
  player('Enemyone', MID, [[SYLAS, 5]])
  player('Enemytwo', MID, [[THRESH, 5]])
  await match(await team('enemy', 'Owls', [member('Enemyone', MID)]), 0)
  await match(await team('enemy', 'Foxes', [member('Enemytwo', MID)]), -1)
  await settle()
  expect(paired()).toEqual([`${SYLAS} ${MID}`])
})

it('@spec SYN-014.S2 @spec SYN-014.S3 the enemy of the next match first, and what is stored stays when the enemy changes', async () => {
  player('Enemyone', MID, [[SYLAS, 5]])
  player('Enemytwo', MID, [[LUX, 5]])
  player('Enemythree', MID, [[ZED, 5]])
  world.sources.synergy(LUX, MID, JINX, 'BOTTOM', 53, 3_000)
  const [owls, foxes, bears] = [
    await team('enemy', 'Owls', [member('Enemyone', MID)]),
    await team('enemy', 'Foxes', [member('Enemytwo', MID)]),
    await team('enemy', 'Bears', [member('Enemythree', MID)]),
  ]
  await world.idle()
  // Both days are entered before the loader looks.
  await world.store.fixtures.add({ teamId: owls, date: addDays(dayOf(world.now()), 9), league: 'alpine', withDraft: true, fearless: false }, 'us', world.now())
  const next = await match(foxes, 2)
  await settle()
  expect(paired()).toEqual([`${LUX} ${MID}`, `${SYLAS} ${MID}`])

  const { matches } = services()
  await matches.saveFixture({ id: next, teamId: bears, date: addDays(dayOf(world.now()), 2), league: 'alpine', withDraft: true, fearless: false })
  await settle()
  expect(paired()).toEqual([`${LUX} ${MID}`, `${SYLAS} ${MID}`, `${ZED} ${MID}`])
  expect((await world.store.synergyStats()).filter(({ championId }) => championId === LUX)).toMatchObject([{ partnerId: JINX, games: 3_000 }])
})
