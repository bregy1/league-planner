// The opponents of a lane without an answer: what the page gets, and whose numbers are loaded for it. spec: POOL-014 to POOL-016
import { beforeEach, expect, it } from 'vitest'
import type { GapsPage } from '../../src/core/gaps'
import { KITS } from '../../src/core/kits'
import type { Role } from '../../src/core/match'
import { counterInputs, poolInputs } from '../../src/main/inputs'
import { createLabels } from '../../src/main/labels'
import { ALL_CHAMPIONS, type FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AHRI, LUX, JINX, ZED, YASUO, SYLAS, SYNDRA] = [103, 99, 222, 238, 157, 517, 134]
const IDS = ALL_CHAMPIONS.map(({ key }) => Number(key))
const MID = 'MIDDLE'

let world: World
let player: FakePlayer
beforeEach(async () => {
  world = createWorld({ withSources: true, shipped: KITS })
  await world.service.submitKey(KEY)
  await world.update()
  player = world.riot.player('Rowan')
  return () => world.close()
})

let minute = 0
/** So many games of the own account, `ago` days ago. Half of them are won, and nobody of the lane is met. */
function play(championId: number, games: number, role: Role = MID, ago = 0) {
  for (let i = 0; i < games; i++) world.riot.play([player], { startedAt: world.now() - ago * DAY - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: i % 2 === 0, against: { [role]: 266 } })
}
/** The champions of a lane with their share in percent. Nobody else is played there. */
function lane(shares: Record<number, number>, role: Role = MID) {
  for (const id of IDS) world.sources.strength(id, role, 50, (shares[id] ?? 0) * 1_000)
}
/** At both sources and on the pages of both champions, with so many games that it counts in full. */
function good(champion: number, enemy: number, points: number, role: Role = MID) {
  for (const [own, other, value] of [[champion, enemy, points], [enemy, champion, -points]] as const) {
    world.sources.pair('lolalytics', own, role, other, value, 1e9)
    world.sources.pair('opgg', own, role, other, 50 + value, 1_000)
  }
}
/** The games are loaded, and with them the numbers of the own champions. */
async function begin() {
  await world.add('Rowan#EUW')
  world.sources.requests.length = 0
}
const gaps = async (role: Role | null = MID): Promise<GapsPage> => {
  const found = await world.gaps.getGaps(role)
  if (found.kind === 'empty') throw new Error(found.reason)
  return found
}
const ids = (list: { champion: { id: number } }[]) => list.map(({ champion }) => champion.id)
const openOnes = (page: GapsPage) => ids(page.opponents.filter(({ state }) => state === 'open'))
/** What was asked for, once for both sources. */
const asked = () => [...new Set(world.sources.requests.filter(({ champion }) => champion > 0).map(({ champion, role }) => `${champion} ${role}`))]
const open = async (role: Role | null = MID) => {
  await world.service.wantOnPage(role && { kind: 'gaps', role })
  await world.idle()
}
const LANE = { [ZED]: 30, [YASUO]: 25, [AHRI]: 20, [LUX]: 15, [SYLAS]: 10 }

it('@spec POOL-014.S6 opens with the lane played most in the last 90 days, and knows every other one', async () => {
  play(AHRI, 12)
  play(JINX, 14, 'BOTTOM', 100)
  lane(LANE)
  await begin()
  const first = await gaps(null)
  expect([first.role, first.counting]).toEqual([MID, 1])
  // Nobody of the own ones is played there: nobody has an answer, and nothing is unknown.
  const jungle = await gaps('JUNGLE')
  expect([jungle.role, jungle.counting, jungle.answered, jungle.unknown]).toEqual(['JUNGLE', 0, 0, 0])
  expect(jungle.open).toBe(jungle.opponents.length)
  expect(poolInputs.getGaps.safeParse(['MID']).success).toBe(false)
  expect([null, 'TOP'].map((role) => poolInputs.getGaps.safeParse([role]).success)).toEqual([true, true])
})

it('@spec POOL-014.S1 POOL-014.S4 counts the champions of the lane with their share, and what the own ones have against them', async () => {
  play(AHRI, 12)
  play(LUX, 12)
  lane(LANE)
  good(AHRI, ZED, 3)
  good(LUX, AHRI, 3)
  await begin()
  const page = await gaps()
  expect([page.answered, page.open, page.unknown]).toEqual([2, 3, 0])
  expect(openOnes(page)).toEqual([YASUO, LUX, SYLAS])
  expect(page.opponents.map(({ share }) => share)).toEqual([25, 15, 10, 30, 20])
  expect(page.openShare).toBe(50)
  expect(page.opponents.find(({ champion }) => champion.id === ZED)!.best).toMatchObject({ champion: { id: AHRI }, edge: 3 })
})

it('@spec POOL-016.S1 asks only for the open opponents that are not there yet, and says how far it is', async () => {
  play(AHRI, 12)
  play(LUX, 12)
  lane(LANE)
  await begin()
  // The own champions are opponents as well, and their numbers are there.
  expect((await gaps()).public).toMatchObject({ loaded: 2, wanted: 5 })
  const seen = new Set<string>()
  const watching: Promise<void>[] = []
  world.changed.mockImplementation(() => void watching.push(gaps().then(({ public: { loaded, wanted } }) => void seen.add(`${loaded} of ${wanted}`))))
  await open()
  await Promise.all(watching)
  expect(asked()).toEqual([ZED, YASUO, SYLAS].map((id) => `${id} ${MID}`))
  expect([...seen]).toEqual(expect.arrayContaining(['2 of 5', '3 of 5', '5 of 5']))
  // One after the other with a pause, each source once, and nothing about a player.
  expect(world.sources.requests).toHaveLength(6)
  const pauses = world.sources.requests.slice(1).map(({ at }, i) => at - world.sources.requests[i]!.at)
  expect(Math.min(...pauses)).toBeGreaterThanOrEqual(1_500)
  expect(world.together).toBe(1)
  expect(JSON.stringify(world.sources.requests)).not.toMatch(/Rowan|EUW/i)
  // Opened again on the same patch, nothing is due.
  await open()
  expect(world.sources.requests).toHaveLength(6)
})

it('@spec POOL-016.S1 @spec CNTR-001 the own champions come first, and ten opponents are looked up at most', async () => {
  play(AHRI, 12)
  IDS.forEach((id, i) => world.sources.strength(id, MID, 50, 30_000 - i * 1_000))
  await world.service.wantOnPage({ kind: 'gaps', role: MID })
  await world.add('Rowan#EUW')
  const others = IDS.filter((id) => id !== AHRI)
  // Ahri is the second most played, and one of the ten: nobody else answers her.
  expect(IDS.indexOf(AHRI)).toBeLessThan(10)
  expect(asked()).toEqual([AHRI, ...others.slice(0, 9)].map((id) => `${id} ${MID}`))
})

it('@spec POOL-016 a champion that counts here, and is played mostly in another lane, is asked for here as well', async () => {
  play(AHRI, 20, 'TOP')
  play(AHRI, 12)
  lane(LANE)
  good(AHRI, ZED, 3)
  await begin()
  // The pool asked for it in its main role. About this lane nothing is known yet.
  expect(await gaps()).toMatchObject({ counting: 1, unknown: 4, answered: 0 })
  await open()
  expect(asked()[0]).toBe(`${AHRI} ${MID}`)
  expect(await gaps()).toMatchObject({ unknown: 0, answered: 1 })
})

it('@spec POOL-016.S2 with another lane or the page left, the rest is not asked for any more', async () => {
  play(AHRI, 12)
  await begin()
  let step = 0
  world.changed.mockImplementation(() => {
    const { length } = world.sources.requests
    if (step === 0 && length === 4) {
      step = 1
      void world.service.wantOnPage({ kind: 'gaps', role: 'TOP' })
    }
    if (step === 1 && length === 8) {
      step = 2
      void world.service.wantOnPage(null)
    }
  })
  await open()
  expect(world.sources.requests.map(({ role }) => role)).toEqual([...Array(4).fill(MID), ...Array(4).fill('TOP')])
  world.counterLoad.start()
  await world.idle()
  expect(world.sources.requests).toHaveLength(8)
})

it('@spec POOL-016.S3 without a connection what is there stays, and the rest comes once there is one', async () => {
  play(AHRI, 12)
  play(LUX, 12)
  lane(LANE)
  good(AHRI, ZED, 3)
  await begin()
  world.offline = true
  await open()
  expect(world.sources.requests).toEqual([])
  const page = await gaps()
  expect(page).toMatchObject({ answered: 1, open: 4, public: { loaded: 2, wanted: 4 } })
  expect(page.public.sources.map(({ failing }) => failing)).toEqual([true, true])
  world.offline = false
  world.counterLoad.start()
  await world.idle()
  expect((await gaps()).public).toMatchObject({ loaded: 4, wanted: 4 })
})

it('@spec POOL-016 the page can want only a lane', () => {
  const check = (wish: unknown) => counterInputs.wantOnPage.safeParse([wish]).success
  expect([{ kind: 'gaps', role: MID }, { kind: 'gaps', role: 'MID' }, { kind: 'gaps' }].map(check)).toEqual([true, false, false])
})

it('@spec POOL-015.S1 POOL-015.S6 suggests who beats an open opponent, and after "Learn" it is what to play more of', async () => {
  play(AHRI, 12)
  lane(LANE)
  for (const champion of [SYNDRA, LUX, YASUO]) good(champion, ZED, 2)
  world.sources.strength(SYNDRA, MID, 51, 2_000)
  await begin()
  await open()
  const shown = async () => (await gaps()).suggestions.map(({ champion, kind, answers }) => [champion.id, kind, ids(answers)])
  // All three answer Zed, and Yasuo is the AD that Ahri lacks. Nobody else is left for the others.
  expect(await shown()).toEqual([[YASUO, 'new', [ZED]]])
  await world.service.savePlan(SYNDRA, 20, '')
  expect(await shown()).toEqual([[SYNDRA, 'more', [ZED]]])
  expect((await gaps()).suggestions[0]).toMatchObject({ inPlan: true, games: 0 })
  expect((await gaps()).opponents.find(({ champion }) => champion.id === ZED)!.nearly).toMatchObject([{ champion: { id: SYNDRA }, games: 0 }])
})

it('@spec POOL-015.S3 the labels count as they were changed by hand, also an own one', async () => {
  play(AHRI, 12)
  lane({ ...LANE, [SYNDRA]: 10 })
  for (const enemy of [ZED, YASUO, AHRI, LUX, SYLAS]) good(SYNDRA, enemy, 3)
  await begin()
  const labels = createLabels({ store: world.store, clock: { now: world.now, wait: async () => {} }, shipped: KITS })
  await open()
  // Alone among them with it, by the list of the app.
  expect((await gaps()).typical).toContain('antidive')
  await labels.setLabel(SYNDRA, 'antidive', false)
  await labels.saveOwnLabel(null, 'Bully', '')
  const { id } = (await labels.getLabels()).own[0]!
  await labels.setLabel(SYNDRA, id, true)
  const page = await gaps()
  expect(page.typical).not.toContain('antidive')
  expect(page.typical).toContain(id)
  expect(page.names).toEqual({ [id]: 'Bully' })
})
