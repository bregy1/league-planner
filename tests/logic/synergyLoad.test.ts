import { beforeEach, expect, it } from 'vitest'
import { KITS } from '../../src/core/kits'
import { ROLES, type Role } from '../../src/core/match'
import type { PlayerInput } from '../../src/core/team'
import { strengths } from '../../src/core/counters'
import { wantedPartners } from '../../src/main/service'
import { createTeamService } from '../../src/main/teamService'
import type { FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AATROX, AHRI, DARIUS, LUX, JINX, THRESH, ZED, LEONA] = [266, 103, 122, 99, 222, 412, 238, 89]

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true, withSources: true, shipped: KITS })
  await world.service.submitKey(KEY)
  await world.update()
  return () => world.close()
})

const clock = () => ({ now: world.now, wait: async () => {} })
const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
    ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
  })

let minute = 0
function play(player: FakePlayer, role: Role, championId: number, games: number) {
  for (let i = 0; i < games; i++) world.riot.play([player], { startedAt: world.now() - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: i % 2 === 0 })
}
const member = (name: string, change: Partial<PlayerInput> = {}): PlayerInput => ({ ...{ id: null, name, me: false, role: null, substitute: false, riotIds: [`${name}#EUW`] }, ...change })

async function loaded() {
  await world.idle()
  world.counterLoad.start()
  await world.idle()
}
/** A bot lane of us: a carry who knows Jinx, and a support who knows Thresh and Leona. */
async function botLane() {
  const carry = world.riot.player('Carry')
  play(carry, 'BOTTOM', JINX, 20)
  play(carry, 'BOTTOM', LUX, 2)
  const support = world.riot.player('Support')
  play(support, 'UTILITY', THRESH, 12)
  play(support, 'UTILITY', LEONA, 10)
  await teams().saveTeam({
    ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] },
    players: [member('Carry', { role: 'BOTTOM' }), member('Support', { role: 'UTILITY' })],
  })
  await loaded()
}
const asked = () => world.sources.pairRequests.map(({ champion, role, partnerRole }) => `${champion} ${role} ${partnerRole}`)
const pairs = (change: Partial<Parameters<World['synergies']['getSynergyPairs']>[0]> = {}) =>
  world.synergies.getSynergyPairs({ lane: 'BOTTOM+UTILITY', champion: null, ours: false, worst: false, count: 10, chosen: null, ...change })

it('@spec SYN-003.S1 asks for the known champions of us, the most played first, four roles each, and for nobody else', async () => {
  await botLane()
  expect(asked()).toEqual(
    [
      [JINX, 'BOTTOM'],
      [THRESH, 'UTILITY'],
      [LEONA, 'UTILITY'],
    ].flatMap(([champion, role]) => ROLES.filter((each) => each !== role).map((partner) => `${champion} ${role} ${partner}`)),
  )
  // After the counters, one at a time and with the same pause.
  const all = [...world.sources.requests, ...world.sources.pairRequests].sort((a, b) => a.at - b.at)
  expect(world.sources.pairRequests[0]!.at).toBeGreaterThanOrEqual(world.sources.requests.at(-1)!.at + 1_500)
  expect(Math.min(...all.slice(1).map(({ at }, i) => at - all[i]!.at))).toBeGreaterThanOrEqual(1_500)
  expect(world.together).toBe(1)
})

it('@spec SYN-003 asks once for each patch', async () => {
  await botLane()
  const first = asked().length
  world.pass(4 * DAY)
  world.counterLoad.start()
  await world.idle()
  expect(asked()).toHaveLength(first)
  world.riot.patch = '16.25.1'
  world.pass(2 * DAY)
  await world.update()
  expect(asked()).toHaveLength(2 * first)
})

it('@spec SYN-003.S5 a thin answer just after a patch leaves the stored one, and is asked again three days later', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  await botLane()
  const first = asked().length
  const jinx = () => asked().filter((each) => each === `${JINX} BOTTOM UTILITY`).length
  const later = async (days: number) => {
    world.pass(days * DAY)
    await world.update()
  }
  const shown = async () => {
    const { rows, numbers } = await pairs()
    return [rows.map(({ games }) => games), numbers.patch, numbers.toCome]
  }
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 60, 500)
  world.riot.patch = '16.25.1'
  await later(2)
  expect(jinx()).toBe(2)
  expect(await shown()).toEqual([[2_000], '16.24', 0])
  // Not before the third day.
  await later(2)
  expect(jinx()).toBe(2)
  await later(1.5)
  expect(jinx()).toBe(3)
  expect(await shown()).toEqual([[2_000], '16.24', 0])
  // Half of the games is enough.
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 60, 1_000)
  await later(3.5)
  expect(await shown()).toEqual([[1_000], '16.25', 0])
  expect(asked().length).toBeGreaterThan(first)
})

it('@spec SYN-003.S5 after two weeks the thin answer is taken, and an empty one counts as thin', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  await botLane()
  world.sources.clearSynergies()
  world.riot.patch = '16.25.1'
  for (const days of [2, 3.5, 3.5, 3.5]) {
    world.pass(days * DAY)
    await world.update()
  }
  expect((await pairs()).rows).toHaveLength(1)
  world.pass(5 * DAY)
  await world.update()
  expect((await pairs()).rows).toEqual([])
})

it('@spec SYN-003.S7 no question about pairs twice within a day, also when the patch changes its name', async () => {
  await botLane()
  const first = asked().length
  world.riot.patch = '16.25.1'
  world.pass(HOUR)
  await world.update()
  expect(asked()).toHaveLength(first)
  world.pass(DAY)
  await world.update()
  expect(asked()).toHaveLength(2 * first)
})

/** Public numbers of one champion against others, in points. */
async function matchups(championId: number, role: Role, against: [number, Role][], edge: number, source: 'lolalytics' | 'opgg' = 'lolalytics') {
  const values = against.map(([opponentId, opponentRole]) => ({ source, championId, role, opponentId, opponentRole, games: 100_000, edge }))
  await world.store.savePublic({ source, championId, role, askedAt: world.now(), loadedAt: world.now(), patch: '16.24', games: 400_000, missing: false, newerSince: null }, { values }, world.now())
}

it('@spec SYN-004.S5 a pair with fewer than three matchups known stands below the others, however high its sum', async () => {
  await botLane()
  // Champions nobody of us asks about, so only what is written here is known.
  const them: [number, Role][] = [[DARIUS, 'BOTTOM'], [AHRI, 'UTILITY']]
  // Thresh is badly off into both, so is Jinx; nothing at all is known about Leona.
  await matchups(JINX, 'BOTTOM', them, -5)
  await matchups(THRESH, 'UTILITY', them, -5)
  // Nothing is left of what was loaded about Leona, from neither source.
  for (const source of ['lolalytics', 'opgg'] as const) await matchups(LEONA, 'UTILITY', [], 0, source)
  const { rows } = await world.synergies.getSynergyAnswers({ lane: 'BOTTOM+UTILITY', theirs: [DARIUS, AHRI], ours: true, count: 10 })
  expect(rows.map(({ a, b, known }) => [a.id, b.id, known])).toEqual([
    [JINX, THRESH, 4],
    [JINX, LEONA, 2],
  ])
  expect(rows[1]!.total).toBeGreaterThan(rows[0]!.total)
})

it('@spec SYN-004.S6 beside a chosen pair the answers follow "What we can play"', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  world.sources.synergy(THRESH, 'UTILITY', AATROX, 'BOTTOM', 58, 8_000)
  world.sources.synergy(LEONA, 'UTILITY', ZED, 'BOTTOM', 55, 8_000)
  await botLane()
  const beside = async (ours: boolean) => (await pairs({ ours, chosen: [JINX, THRESH] })).chosen!.answers.map(({ a, b }) => [a.id, b.id])
  expect(await beside(false)).toContainEqual([ZED, LEONA])
  // Our only other carry is Jinx, who is theirs here.
  expect(await beside(true)).toEqual([])
})

it('@spec POOL-012.S6 @spec POOL-012.S7 "What we can play" is without what I am bad at, and who plays a pair says so', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 55, 8_000)
  world.sources.synergy(LUX, 'BOTTOM', THRESH, 'UTILITY', 54, 8_000)
  const mine = world.riot.player('Rowan')
  play(mine, 'BOTTOM', JINX, 20)
  play(mine, 'BOTTOM', LUX, 12)
  play(world.riot.player('Mate'), 'UTILITY', THRESH, 12)
  await world.add('Rowan#EUW')
  await teams().saveTeam({
    ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] },
    players: [member('Rowan', { me: true, role: 'BOTTOM', riotIds: [] }), member('Mate', { role: 'UTILITY' })],
  })
  await loaded()
  const shown = async () => {
    const answers = await world.synergies.getSynergyAnswers({ lane: 'BOTTOM+UTILITY', theirs: [DARIUS, AHRI], ours: true, count: 10 })
    const page = await pairs({ ours: true, chosen: [JINX, THRESH] })
    const both = (rows: { a: { id: number }; b: { id: number } }[]) => rows.map(({ a, b }) => [a.id, b.id]).toSorted()
    return { pairs: both(page.rows), answers: both(answers.rows), toCome: page.numbers.wanted }
  }
  const both = [[JINX, THRESH], [LUX, THRESH]].toSorted()
  const before = await shown()
  expect(before).toEqual({ pairs: both, answers: both, toCome: 3 })
  await world.service.setPoolStatus(JINX, 'bad')
  expect(await shown()).toEqual({ pairs: [[LUX, THRESH]], answers: [[LUX, THRESH]], toCome: 3 })
  // Among all pairs it stays, and the games on it are no secret.
  const { rows, chosen } = await pairs({ chosen: [JINX, THRESH] })
  expect(rows.map(({ a }) => a.id)).toContain(JINX)
  expect(chosen!.players).toEqual([[{ name: 'Rowan', games: 20, wins: 10, held: 'bad' }], [{ name: 'Mate', games: 12, wins: 6 }]])
  // spec: POOL-012.S7 — the sentence in place of an empty list knows why it is empty.
  const why = async (theirs: [number, number] = [DARIUS, AHRI]) => {
    const page = await pairs({ ours: true })
    const answers = await world.synergies.getSynergyAnswers({ lane: 'BOTTOM+UTILITY', theirs, ours: true, count: 10 })
    return [page.rows.length, page.onlyBad, answers.rows.length, answers.onlyBad]
  }
  expect(await why()).toEqual([1, false, 1, false])
  await world.service.setPoolStatus(LUX, 'bad')
  expect(await why()).toEqual([0, true, 0, true])
  // With Thresh on their side no answer of ours is left, whatever I am bad at.
  expect((await why([DARIUS, THRESH])).slice(2)).toEqual([0, false])
  expect(await pairs({ ours: true, champion: DARIUS })).toMatchObject({ rows: [], onlyBad: false })
  expect(await pairs({ chosen: [JINX, THRESH] })).toMatchObject({ onlyBad: false, chosen: { onlyBad: false } })
  await world.service.setPoolStatus(LUX, null)
  // Beside a pair of ours stands what answers it: here only Lux could, with Thresh, who is taken.
  // The marks of my pool are none of a team mate.
  await world.service.setPoolStatus(THRESH, 'bad')
  expect(await shown()).toMatchObject({ pairs: [[LUX, THRESH]] })
  await world.service.setPoolStatus(JINX, 'parked')
  await world.service.setPoolStatus(THRESH, null)
  expect(await shown()).toEqual(before)
})

it('@spec SYN-001.S4 the page knows why a list is empty', async () => {
  const numbers = async () => (await pairs({ ours: true })).numbers
  const me = world.riot.player('Rowan')
  expect(await numbers()).toMatchObject({ team: false, entered: false })
  await world.add('Rowan#EUW')
  expect(await numbers()).toMatchObject({ team: false, entered: true, wanted: 0 })
  expect(me).toBeDefined()
})

it('@spec SYN-002.S3 @spec SYN-003.S2 a pair answered for one of its champions counts', async () => {
  world.sources.synergy(THRESH, 'UTILITY', AATROX, 'BOTTOM', 55, 4_000)
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 53, 8_000)
  await botLane()
  const page = await pairs()
  expect(page.numbers).toMatchObject({ toCome: 0, wanted: 3, patch: '16.24', loading: false, failing: false })
  expect(page.rows.map(({ a, b, games, sure }) => [a.id, b.id, games, sure])).toEqual([
    [AATROX, THRESH, 4_000, 'solid'],
    [JINX, THRESH, 8_000, 'solid'],
  ])
  expect(page.rows[1]!.labels[0]).toContain('late')
  expect(page.luck).toMatchObject({ pairs: 2 })
})

it('@spec SYN-002.S4 one champion, what we can play, and the worst first', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 55, 8_000)
  world.sources.synergy(JINX, 'BOTTOM', ZED, 'UTILITY', 45, 8_000)
  world.sources.synergy(THRESH, 'UTILITY', AATROX, 'BOTTOM', 52, 8_000)
  await botLane()
  const ids = async (change: Parameters<typeof pairs>[0]) => (await pairs(change)).rows.map(({ a, b }) => [a.id, b.id])
  expect(await ids({ champion: JINX })).toEqual([[JINX, THRESH], [JINX, ZED]])
  expect(await ids({ ours: true })).toEqual([[JINX, THRESH]])
  expect(await ids({ worst: true })).toEqual([[JINX, ZED], [AATROX, THRESH], [JINX, THRESH]])
  expect((await pairs({ count: 2 })).total).toBe(3)
  expect((await pairs({ count: 2 })).rows).toHaveLength(2)
})

it('@spec SYN-002.S6 the chosen pair shows its steps, what answers it and who of us can play it', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  world.sources.synergy(JINX, 'BOTTOM', ZED, 'UTILITY', 50, 2_000)
  await botLane()
  const { chosen } = await pairs({ chosen: [JINX, THRESH] })
  expect(chosen).toMatchObject({ expected: 50, won: 54, seen: 4, byLabels: 0, together: 2, share: 50, chance: expect.any(Number) })
  expect(chosen!.players[0]).toEqual([{ name: 'Carry', games: 20, wins: 10 }])
  expect(chosen!.players[1]).toEqual([{ name: 'Support', games: 12, wins: 6 }])
  expect(chosen!.answers.every(({ a, b }) => ![a.id, b.id].includes(JINX))).toBe(true)
})

it('@spec SYN-004.S2 @spec SYN-004.S4 answers from what we can play, with the matchups that are missing', async () => {
  await botLane()
  const page = await world.synergies.getSynergyAnswers({ lane: 'BOTTOM+UTILITY', theirs: [AATROX, ZED], ours: true, count: 10 })
  expect(page.theirs).toMatchObject({ a: { id: AATROX }, b: { id: ZED }, together: null })
  expect(page.rows.map(({ a, b }) => [a.id, b.id]).sort()).toEqual([[JINX, LEONA], [JINX, THRESH]].sort())
  expect(page.rows[0]!.unknownPair).toBe(true)
  // Lolalytics names the matchup of the other role for Aatrox only.
  expect(page.rows[0]!.matchups.filter(({ points }) => points === null).map(({ theirs }) => theirs.id)).not.toContain(AATROX)
  expect(page.rows[0]!.matchups).toHaveLength(4)
})

it('@spec SYN-004.S3 a rule that is met is named', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  await botLane()
  // Lux has long range, Thresh starts fights.
  const page = await world.synergies.getSynergyAnswers({ lane: 'BOTTOM+UTILITY', theirs: [LUX, ZED], ours: false, count: 10 })
  expect(page.rows.map(({ rules }) => rules.map(({ id }) => id))).toEqual([['engage-answers-range']])
})

it('@spec SYN-003.S2 says how many champions are still to come', async () => {
  world.sources.fault = (request) => ('partnerRole' in request && request.champion === THRESH && request.partnerRole === 'TOP' ? { status: 500, body: '' } : undefined)
  await botLane()
  expect((await pairs()).numbers).toMatchObject({ toCome: 1, wanted: 3 })
})

it('@spec SYN-003.S3 without a connection the last numbers stay, with their patch', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 54, 2_000)
  await botLane()
  world.offline = true
  world.pass(30 * DAY)
  world.counterLoad.start()
  await world.idle()
  const page = await pairs()
  expect(page.rows).toHaveLength(1)
  expect(page.numbers.patch).toBe('16.24')
})

it('@spec SYN-003.S4 a source that says no is left alone and named, and rules work without it', async () => {
  world.sources.fault = (request) => ('partnerRole' in request ? { status: 429, body: '' } : undefined)
  await botLane()
  expect(world.sources.pairRequests).toHaveLength(1)
  expect((await pairs()).numbers).toMatchObject({ failing: true, toCome: 3 })
  expect((await world.synergies.getSynergyRules()).rules).toHaveLength(2)
  world.counterLoad.start()
  await world.idle()
  expect(world.sources.pairRequests).toHaveLength(1)
})

it('@spec SYN-005.S4 @spec SYN-005.S5 rules are added, changed, removed, brought back and kept', async () => {
  const rules = async () => (await world.synergies.getSynergyRules()).rules
  await world.synergies.saveRule(null, ['late'], ['dive', 'fight'])
  await world.synergies.saveRule('engage-answers-range', ['afar'], ['front'])
  expect((await rules()).map(({ they, we, from }) => [they.join(), we.join(), from])).toEqual([
    ['fight', 'protect', 'guides'],
    ['late', 'dive,fight', 'own'],
    ['afar', 'front', 'own'],
  ])
  const [, own] = await rules()
  await world.synergies.saveRule(own!.id, ['late'], ['catch'])
  await world.synergies.removeRule('protect-answers-engage')
  await world.restart()
  expect((await rules()).map(({ we }) => we.join())).toEqual(['catch', 'front'])
  expect((await world.synergies.getSynergyRules()).removed).toBe(2)
  await world.synergies.restoreRules()
  expect((await rules()).map(({ from }) => from)).toEqual(['guides', 'guides', 'own', 'own'])
  await expect(world.synergies.saveRule(null, ['no such label'], ['fight'])).rejects.toThrow()
})

it('@spec SYN-007.S3 a check that is switched off stays off', async () => {
  await world.synergies.setCheck('front', false)
  await world.restart()
  expect((await world.synergies.getSynergyRules()).checks).toEqual([
    { check: 'cc', on: true },
    { check: 'starts', on: true },
    { check: 'front', on: false },
    { check: 'range', on: true },
    { check: 'damage', on: true },
  ])
})

it('@spec SYN-001.S3 without an own team pairs, answers and rules work, and there are no players', async () => {
  expect(await world.synergies.getDuos('all')).toBeNull()
  expect(await pairs()).toMatchObject({ rows: [], total: 0, chosen: null, numbers: { wanted: 0, toCome: 0 } })
  expect(world.sources.pairRequests).toEqual([])
})

it('@spec SYN-008.S3 our players with their ranked games together', async () => {
  const both = [world.riot.player('Carry'), world.riot.player('Support')]
  for (let i = 0; i < 12; i++) world.riot.play(both, { startedAt: world.now() - HOUR - i * 60_000, minutes: 14, queue: 440, win: i < 9 })
  await teams().saveTeam({ ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] }, players: [member('Carry'), member('Support')] })
  await loaded()
  const page = (await world.synergies.getDuos('all'))!
  expect(page.players.map(({ name, games }) => [name, games])).toEqual([['Carry', 12], ['Support', 12]])
  expect(page.duos).toMatchObject([{ a: 0, b: 1, together: { games: 12, wins: 9 }, flex: { games: 12 }, solo: { games: 0 }, expected: null }])
})

it('@spec SYN-008.S7 says so while the match histories of our players are still coming in', async () => {
  const both = [world.riot.player('Carry'), world.riot.player('Support')]
  for (let i = 0; i < 12; i++) world.riot.play(both, { startedAt: world.now() - HOUR - i * 60_000, minutes: 14, queue: 440 })
  await teams().saveTeam({ ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] }, players: [member('Carry'), member('Support')] })
  expect((await world.synergies.getDuos('all'))!.loading).toBe(true)
  await loaded()
  expect((await world.synergies.getDuos('all'))!.loading).toBe(false)
})

it('@spec SYN-003.S1 asks for the eight most played champions of a player, not more', async () => {
  const carry = world.riot.player('Carry')
  const many = [222, 99, 103, 122, 412, 89, 238, 266, 1, 2]
  // Known by their mastery, so that all matches stay among those a team loads.
  carry.mastery = Object.fromEntries(many.map((champion) => [champion, 200_000]))
  many.forEach((champion, i) => play(carry, 'BOTTOM', champion, 12 - i))
  await teams().saveTeam({ ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] }, players: [member('Carry', { role: 'BOTTOM' })] })
  await loaded()
  const champions = (await wantedPartners(world.store, strengths([]), world.now())).map(({ championId }) => championId)
  expect(champions).toEqual(many.slice(0, 8))
})

it('@spec SYN-003.S1 asks for the fifteen most played champions of the pool, not more', async () => {
  const me = world.riot.player('Rowan')
  const many = [222, 99, 103, 122, 412, 89, 238, 266, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  many.forEach((champion, i) => play(me, 'MIDDLE', champion, 30 - i))
  await world.add('Rowan#EUW')
  const champions = (await wantedPartners(world.store, strengths([]), world.now())).map(({ championId }) => championId)
  expect(champions).toEqual(many.slice(0, 15))
})

it('@spec SYN-003.S1 asks for the pool of the player as well', async () => {
  const me = world.riot.player('Rowan')
  play(me, 'MIDDLE', AHRI, 8)
  play(me, 'TOP', DARIUS, 6)
  await world.add('Rowan#EUW')
  expect([...new Set(world.sources.pairRequests.map(({ champion }) => champion))]).toEqual([AHRI, DARIUS])
})
