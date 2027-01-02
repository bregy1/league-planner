// The daily look at the Alpine League: what it makes of our matches, and when it asks. spec: IMP-008, IMP-009
import { beforeEach, expect, it } from 'vitest'
import type { PlayerInput, TeamInput } from '../../src/core/team'
import { ALPINE_URL } from '../../src/sources/alpineLeague'
import { alpineMatchPath, type FakeAlpineMatch, type FakeAlpineTeam } from '../leaguePages'
import { createWorld, DAY, HOUR, KEY, MINUTE, type World } from './world'

let world: World
beforeEach(() => {
  world = createWorld()
  return () => world.close()
})

const US = ['Ada#EUW', 'Ben#EUW', 'Cleo#EUW', 'Dara#EUW', 'Emil#EUW', 'Fynn#EUW']
const THEM = ['Gila#EUW', 'Hugo#EUW', 'Ines#EUW', 'Jona#EUW', 'Kaya#EUW', 'Levi#EUW']
const WE: FakeAlpineTeam = { slug: 'gletscher', name: 'Gletscherwölfe', riotIds: US }
const THEY: FakeAlpineTeam = { slug: 'nebel', name: 'Nebelkrähen', riotIds: THEM }
const ID = '0a1b2c3d-0000-4000-8000-00000000000a'
const at = (day: number, hours = 20) => new Date(2027, 0, day, hours).getTime()
const next = (change: Partial<FakeAlpineMatch> = {}): FakeAlpineMatch => ({ id: ID, at: at(16), sides: [WE, THEY], ...change })

const player = (riotId: string): PlayerInput => ({ id: null, name: riotId.split('#')[0]!, me: false, role: null, substitute: false, riotIds: [riotId] })
const enter = (kind: TeamInput['kind'], name: string, riotIds: string[], more: Partial<TeamInput> = {}, of = world) =>
  of.store.teams.save({ id: null, kind, name, region: 'euw1', players: riotIds.map(player), ...more }, of.now())
const ownWithLink = (of = world) => enter('own', WE.name, US, { pages: { alpine: WE.slug } }, of)
function atLeague(matches: FakeAlpineMatch[], of = world) {
  Object.assign(of.sources.alpine, { teams: [WE, THEY], matches })
}
async function tick(of = world) {
  of.leagueLook.tick()
  await of.idle()
}
async function update(of = world) {
  await of.leagueLook.update()
  await of.idle()
}
const fixtures = (of = world) => of.store.fixtures.list()
const teams = async (of = world) => (await of.store.teams.list()).filter(({ kind }) => kind === 'enemy')
const asked = (of = world) => of.sources.alpineRequests.map(({ path }) => path)
const status = (of = world) => of.leagueLook.getLeagueStatus()

it('@spec IMP-008.S1 IMP-008.S2 IMP-008.S6 IMP-008.S10 makes the next match with its enemy, without a Riot key', async () => {
  await ownWithLink()
  atLeague([next(), next({ id: `${ID}b`, at: new Date(2026, 11, 18).getTime(), isOver: true })])
  await tick()
  const [fixture, more] = await fixtures()
  const [enemy, second] = await teams()
  expect([more, second]).toEqual([undefined, undefined])
  expect(fixture).toMatchObject({ id: `alpine-${ID}`, date: '2027-01-16', startsAt: at(16), league: 'alpine', team: { id: enemy!.id, name: THEY.name }, withDraft: true, fearless: true, page: { bestOf: 3, found: true } })
  expect(enemy!.players.map(({ accounts }) => accounts.map(({ name, tag }) => `${name}#${tag}`))).toEqual(THEM.map((riotId) => [riotId]))
  expect(enemy!.pages).toEqual({ alpine: 'nebel' })
  // Only names without a tag say who plays.
  expect(fixture!.lineup).toEqual([])

  expect((await world.fixtures.getFixtures()).fresh).toEqual([fixture!.id])
  await world.fixtures.noteOpened(fixture!.id)
  expect((await world.fixtures.getFixtures()).fresh).toEqual([])
  expect(await status()).toEqual({ team: 'gletscher', lookedAt: world.now(), isLooking: false, off: false, problem: null, nextAt: world.now() + 10 * MINUTE })
})

it('@spec IMP-008.S3 IMP-008.S8 finds the team and the match that were entered by hand, and adds who is missing', async () => {
  await ownWithLink()
  const teamId = await enter('enemy', 'Crows', [...THEM.slice(0, 3), 'Nora#EUW'])
  const saved = await world.fixtures.saveFixture({ id: null, teamId, date: '2027-01-10', league: 'alpine', withDraft: false, fearless: false })
  atLeague([next()])
  await tick()
  const [enemy, second] = await teams()
  expect(second).toBeUndefined()
  expect(enemy).toMatchObject({ id: teamId, name: 'Crows', pages: { alpine: 'nebel' } })
  expect(enemy!.players.map(({ name }) => name)).toEqual(['Gila', 'Hugo', 'Ines', 'Nora', 'Jona', 'Kaya', 'Levi'])
  const [fixture, more] = await fixtures()
  expect([fixture!.id, more]).toEqual([(saved as { id: string }).id, undefined])
  // The day was entered by hand, so it stays until somebody decides.
  expect(fixture).toMatchObject({ date: '2027-01-10', withDraft: false })
  expect((await world.leagues.getPageNews(fixture!.id))!.offers).toEqual({ when: at(16) })
  expect((await world.fixtures.getFixtures()).fresh).toEqual([])
  // A-470: our own team stays as it is.
  atLeague([next({ sides: [{ ...WE, riotIds: [...US, 'New#EUW'] }, THEY] })])
  world.pass(DAY)
  await tick()
  expect((await world.store.teams.list()).find(({ kind }) => kind === 'own')!.players).toHaveLength(6)
})

it('@spec IMP-008.S5 leaves a match away that somebody deleted', async () => {
  await ownWithLink()
  atLeague([next()])
  await tick()
  await world.fixtures.removeFixture(`alpine-${ID}`)
  world.pass(DAY)
  await tick()
  expect(asked().filter((path) => path === alpineMatchPath(ID))).toHaveLength(2)
  expect(await fixtures()).toEqual([])
})

it('@spec IMP-008.S7 IMP-010.S1 waits for the opponent, and moves the match with the page', async () => {
  await ownWithLink()
  atLeague([next({ sides: [WE] })])
  await tick()
  expect([await fixtures(), await teams(), (await status())!.problem]).toEqual([[], [], null])
  atLeague([next()])
  world.pass(DAY)
  await tick()
  expect((await fixtures())[0]!.date).toBe('2027-01-16')
  atLeague([next({ at: at(18, 19) })])
  world.pass(DAY)
  await tick()
  expect((await fixtures())[0]).toMatchObject({ date: '2027-01-18', startsAt: at(18, 19) })
  expect((await world.leagues.getPageNews(`alpine-${ID}`))!.movedFrom).toBe(at(16))
})

it('@spec IMP-009.S2 IMP-009.S6 asks once a day, two seconds apart, and with "Update" after ten minutes', async () => {
  await ownWithLink()
  const second = '0a1b2c3d-0000-4000-8000-00000000000c'
  atLeague([next({ id: second, at: at(23) }), next()])
  await tick()
  const round = ['/robots.txt', '/team/gletscher', alpineMatchPath(ID), alpineMatchPath(second)]
  expect(asked()).toEqual(round)
  const times = world.sources.alpineRequests.map(({ at }) => at)
  times.slice(1).forEach((time, i) => expect(time - times[i]!).toBeGreaterThanOrEqual(2000))
  expect(world.sources.alpineRequests[0]!.headers).toEqual({ 'user-agent': 'Planner/1.0' })

  world.pass(9 * MINUTE)
  await update()
  expect(asked()).toHaveLength(4)
  world.pass(2 * MINUTE)
  await tick()
  expect(asked()).toHaveLength(4)
  await update()
  expect(asked()).toHaveLength(8)
  world.pass(23 * HOUR)
  await world.restart()
  await tick()
  expect(asked()).toHaveLength(8)
  world.pass(HOUR)
  await tick()
  expect(asked()).toHaveLength(12)
})

it('@spec IMP-009.S3 does not ask for a day after a refusal, whoever presses', async () => {
  await ownWithLink()
  atLeague([next()])
  world.sources.alpineFault = (path) => (path.startsWith('/team/') ? { status: 403 } : undefined)
  await tick()
  expect(asked()).toEqual(['/robots.txt', '/team/gletscher'])
  expect(await status()).toMatchObject({ off: true, problem: null })
  world.sources.alpineFault = undefined
  world.pass(23 * HOUR)
  await update()
  expect(asked()).toHaveLength(2)
  world.pass(HOUR)
  await tick()
  expect(await status()).toMatchObject({ off: false, problem: null })
  expect(await fixtures()).toHaveLength(1)

  // Its rules shut the pages.
  world.sources.alpine.rules = 'User-agent: *\nDisallow: /team/'
  world.pass(DAY)
  world.sources.alpineRequests.length = 0
  await tick()
  expect(asked()).toEqual(['/robots.txt'])
  expect(await status()).toMatchObject({ off: true })
  // Without a file of rules everything may be read.
  world.sources.alpine.rules = null
  world.pass(DAY)
  await tick()
  expect(await status()).toMatchObject({ off: false, problem: null, lookedAt: world.now() })
})

it('@spec IMP-009.S4 keeps everything without a connection or with a page of another form, and says since when', async () => {
  await ownWithLink()
  atLeague([next()])
  await tick()
  const seen = (await status())!.lookedAt
  const before = await fixtures()
  world.pass(DAY)
  world.offline = true
  await tick()
  expect(await status()).toMatchObject({ lookedAt: seen, problem: 'offline', off: false })
  world.offline = false
  // Not again with every minute, but at once when somebody presses.
  const count = asked().length
  await tick()
  expect(asked()).toHaveLength(count)
  world.sources.alpineFault = (path, body) => (path.startsWith('/tournament/') ? { body: body.replace('canonical', 'new') } : undefined)
  await update()
  expect(await status()).toMatchObject({ lookedAt: seen, problem: 'unexpected' })
  expect(await fixtures()).toEqual(before)
  world.sources.alpineFault = undefined
  world.pass(DAY)
  await tick()
  expect(await status()).toMatchObject({ problem: null, lookedAt: world.now() })
})

it('@spec IMP-009.S8 asks once more after an hour without an answer, and then once a day', async () => {
  await ownWithLink()
  atLeague([next()])
  const rounds = async (hours: number) => {
    world.sources.alpineRequests.length = 0
    for (let hour = 0; hour < hours; hour++) {
      world.pass(HOUR)
      await tick()
    }
    return asked().filter((path) => path === '/team/gletscher').length
  }
  world.sources.alpineFault = (path) => (path.startsWith('/team/') ? { status: 503 } : undefined)
  await tick()
  expect(await status()).toMatchObject({ problem: 'server', off: false, lookedAt: null })
  expect(await rounds(1)).toBe(1)
  expect(await rounds(23)).toBe(0)
  expect(await rounds(48)).toBe(2)
  world.sources.alpineFault = undefined
  expect(await rounds(24)).toBe(1)
  expect(await status()).toMatchObject({ problem: null })
  expect(await fixtures()).toHaveLength(1)
})

it('@spec IMP-009.S8 a link that leads nowhere is asked about once a day, and another one at once', async () => {
  const id = await enter('own', WE.name, US, { pages: { alpine: 'gletsher' } })
  atLeague([next()])
  await tick()
  const wrong = ['/robots.txt', '/team/gletsher']
  expect([asked(), await status()]).toEqual([wrong, expect.objectContaining({ problem: 'notFound', off: false, lookedAt: world.now(), nextAt: world.now() + 10 * MINUTE })])
  world.pass(23 * HOUR)
  await tick()
  expect(asked()).toEqual(wrong)
  const own = (await world.store.teams.list()).find((team) => team.kind === 'own')!
  await world.store.teams.save({ id, kind: 'own', name: own.name, region: 'euw1', players: own.players.map(({ id, name }, i) => ({ ...player(US[i]!), id, name })), pages: { alpine: WE.slug } }, world.now())
  expect(await status()).toMatchObject({ problem: null, lookedAt: null })
  await tick()
  expect(asked().slice(2)).toEqual(['/robots.txt', '/team/gletscher', alpineMatchPath(ID)])
  expect(await status()).toMatchObject({ problem: null, lookedAt: world.now() })
})

it('@spec IMP-009.S3 a refusal counts for every link', async () => {
  const id = await ownWithLink()
  atLeague([next()])
  world.sources.alpineFault = () => ({ status: 429 })
  await tick()
  world.sources.alpineFault = undefined
  const own = (await world.store.teams.list()).find((team) => team.kind === 'own')!
  await world.store.teams.save({ id, kind: 'own', name: own.name, region: 'euw1', players: own.players.map(({ id, name }, i) => ({ ...player(US[i]!), id, name })), pages: { alpine: THEY.slug } }, world.now())
  await tick()
  await update()
  expect([asked(), (await status())!.off]).toEqual([['/robots.txt'], true])
})

it('@spec IMP-009.S4 a fault of this app does not ask the league again with every minute', async () => {
  await ownWithLink()
  atLeague([next()])
  const { list } = world.store.fixtures
  world.store.fixtures.list = async () => { throw new TypeError('ours') }
  await tick()
  const count = asked().length
  expect(count).toBe(3)
  expect(await status()).toMatchObject({ problem: 'unexpected' })
  world.pass(MINUTE)
  await tick()
  world.store.fixtures.list = list
  world.pass(HOUR)
  await tick()
  expect(asked()).toHaveLength(count)
})

it('@spec IMP-008.S8 a match that was played already is not the next one', async () => {
  await ownWithLink()
  const teamId = await enter('enemy', THEY.name, THEM)
  const saved = await world.fixtures.saveFixture({ id: null, teamId, date: '2027-01-09', league: 'alpine', withDraft: true, fearless: true })
  const [first] = await fixtures()
  await world.fixtures.saveGame(first!.id, { ...first!.games[0]!, result: 'won' })
  atLeague([next()])
  await tick()
  expect((await fixtures()).map(({ id, date, page }) => [id, date, page?.id])).toEqual(expect.arrayContaining([[(saved as { id: string }).id, '2027-01-09', undefined], [`alpine-${ID}`, '2027-01-16', `alpine-${ID}`]]))
})

it('@spec IMP-009.S5 NFR-PRIV-001.S3 asks nothing without a link, and keeps the matches once it is gone', async () => {
  const leagueAsked = () => world.fetch.mock.calls.filter(([url]) => url.startsWith(ALPINE_URL)).length
  await world.service.submitKey(KEY)
  await enter('own', WE.name, US)
  await enter('enemy', THEY.name, THEM)
  atLeague([next()])
  await tick()
  await update()
  expect([leagueAsked(), await status()]).toEqual([0, null])

  const own = (await world.store.teams.list()).find(({ kind }) => kind === 'own')!
  const change = (pages: TeamInput['pages']) => world.store.teams.save({ id: own.id, kind: 'own', name: own.name, region: 'euw1', players: own.players.map(({ id, name }, i) => ({ ...player(US[i]!), id, name })), pages }, world.now())
  await change({ alpine: WE.slug })
  await tick()
  expect([leagueAsked(), (await fixtures()).length]).toEqual([3, 1])
  await change({})
  world.pass(2 * DAY)
  await tick()
  await update()
  expect([leagueAsked(), (await fixtures()).length, await status()]).toEqual([3, 1, null])
  // Another link is asked about at once.
  await change({ alpine: 'nebel' })
  await tick()
  expect(asked().at(3)).toBe('/robots.txt')
})

it('a wrong clock holds back no look', async () => {
  await ownWithLink()
  atLeague([next()])
  await world.store.leagues.saveLook({ off: true, at: world.now() + 30 * DAY, team: WE.slug })
  await tick()
  expect(await fixtures()).toHaveLength(1)
})
