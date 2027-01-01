import { beforeEach, describe, expect, it } from 'vitest'
import { KITS } from '../../src/core/kits'
import type { Role } from '../../src/core/match'
import { patchesOf, ratingOf, strongest, type ChampionTier, type StrongQuery } from '../../src/core/strong'
import type { PlayerInput } from '../../src/core/team'
import { synergyInputs } from '../../src/main/inputs'
import { createTeamService } from '../../src/main/teamService'
import { readLanes } from '../../src/sources/opgg'
import { ALL_CHAMPIONS, type FakePlayer } from '../fakeRiot'
import { createWorld, DAY, HOUR, KEY, type World } from './world'

const [AATROX, AHRI, DARIUS, LUX, JINX, THRESH, ZED, LEONA] = [266, 103, 122, 99, 222, 412, 238, 89]
const IDS = ALL_CHAMPIONS.map(({ key }) => Number(key))

const tier = (championId: number, rank: number, value: number): ChampionTier => ({
  ...{ patch: '16.24', role: 'TOP', championId, tier: value, rank, rankBefore: null },
  ...{ games: 1_000, wins: 500, pickRate: 0.05, banRate: 0.02 },
})

describe('the rating', () => {
  it('@spec SYN-012.S1 all that are OP or strong, the best first, and never fewer than five', () => {
    const ids = (list: ChampionTier[]) => strongest(list).map(({ championId }) => championId)
    expect(ids([tier(3, 3, 2), tier(1, 1, 0), tier(2, 2, 1), tier(4, 4, 2), tier(5, 5, 2), tier(6, 6, 2), tier(7, 7, 3)])).toEqual([1, 2, 3, 4, 5, 6])
    expect(ids([tier(9, 9, 3), tier(1, 1, 1), tier(2, 2, 3), tier(3, 3, 3), tier(4, 4, 4), tier(5, 5, 5)])).toEqual([1, 2, 3, 4, 5])
    expect(ids([])).toEqual([])
    expect([0, 1, 2, 3, 4, 5, 9].map(ratingOf)).toEqual(['op', 'op', 'strong', 'good', 'average', 'weak', 'weak'])
  })

  it('@spec SYN-013.S2 the newest patch first, by its number', () => {
    expect(patchesOf([{ patch: '16.9' }, { patch: '16.24' }, { patch: '16.9' }, { patch: '17.1' }])).toEqual(['17.1', '16.24', '16.9'])
  })
})

describe('the list of OP.GG', () => {
  const list = (fields: string, rows: string) => `class Data: positions\nclass Positions: top,mid\nclass Top: ${fields}\n\nX(Data(Positions([${rows}],[])))`

  it('@spec SYN-012.S1 reads the ratings by the names of the fields, whatever their order', () => {
    const rows = 'Top("Kai\'Sa",false,1000,520,0.52,0.07,1,2,1,9),Top("Nunu & Willump",false,400,200,0.5,0,3,30,31,null)'
    expect(readLanes(list('champion,is_rip,play,win,win_rate,pick_rate,tier,rank,rank_prev,rank_prev_patch', rows)).map(({ rated }) => rated)).toEqual([null, null])
    expect(readLanes(list('champion,ban_rate,play,win,pick_rate,tier,rank,rank_prev_patch', 'Top("Zed",0.4,1000,520,0.07,1,2,9),Top("Lux",0,400,200,1,0,1,null)'))).toEqual([
      { role: 'TOP', name: 'Zed', games: 1_000, wins: 520, rated: { tier: 1, rank: 2, rankBefore: 9, pickRate: 0.07, banRate: 0.4 } },
      { role: 'TOP', name: 'Lux', games: 400, wins: 200, rated: { tier: 0, rank: 1, rankBefore: null, pickRate: 1, banRate: 0 } },
    ])
  })

  it('@spec CNTR-001 games and wins count without a rating, and a broken one is none', () => {
    expect(readLanes(list('champion,play,win', 'Top("Zed",10,5)'))).toEqual([{ role: 'TOP', name: 'Zed', games: 10, wins: 5, rated: null }])
    const broken = 'Top("Zed",10,5,7,0.1,1,1,1),Top("Lux",10,5,0.1,0.1,"S",1,1)'
    expect(readLanes(list('champion,play,win,pick_rate,ban_rate,tier,rank,rank_prev_patch', broken)).map(({ rated }) => rated)).toEqual([null, null])
  })
})

let world: World
beforeEach(async () => {
  world = createWorld({ withTeams: true, withSources: true, shipped: KITS })
  await world.service.submitKey(KEY)
  await world.update()
  return () => world.close()
})

const teams = () =>
  createTeamService({
    ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
    ...{ clock: { now: world.now, wait: async () => {} }, changed: world.changed, reconnect: world.service.reconnectAccount },
  })
let minute = 0
function play(player: FakePlayer, role: Role, championId: number, games: number) {
  for (let i = 0; i < games; i++) world.riot.play([player], { startedAt: world.now() - HOUR - ++minute * 60_000, minutes: 14, role, championId, win: i % 2 === 0 })
}
const member = (name: string, role: Role): PlayerInput => ({ id: null, name, me: false, role, substitute: false, riotIds: [`${name}#EUW`] })
/** A bot lane of us: a carry who knows Jinx, and a support who knows Thresh and Leona. */
async function botLane() {
  const [carry, support] = [world.riot.player('Carry'), world.riot.player('Support')]
  play(carry, 'BOTTOM', JINX, 20)
  play(support, 'UTILITY', THRESH, 12)
  play(support, 'UTILITY', LEONA, 10)
  await teams().saveTeam({ ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] }, players: [member('Carry', 'BOTTOM'), member('Support', 'UTILITY')] })
  await world.idle()
  world.counterLoad.start()
  await world.idle()
}
const strong = (change: Partial<StrongQuery> = {}) => world.synergies.getStrong({ lane: 'BOTTOM+UTILITY', patch: null, ours: false, ...change })
const open = async (lane: StrongQuery['lane'] = 'BOTTOM+UTILITY') => {
  await world.service.wantOnPage({ kind: 'pairs', lane })
  await world.idle()
}
const inRole = async (role: Role, change: Partial<StrongQuery> = {}) => (await strong(change)).roles.find((each) => each.role === role)!.champions
const ids = (list: { champion: { id: number } }[]) => list.map(({ champion }) => champion.id)
const both = (list: { a: { id: number }; b: { id: number } }[]) => list.map(({ a, b }) => [a.id, b.id])
const lists = () => world.sources.requests.filter(({ champion }) => champion === 0)
async function nextPatch(patch: string, days = 4) {
  world.riot.patch = `${patch}.1`
  world.pass(days * DAY)
  await world.update()
}

it('@spec SYN-012.S1 @spec SYN-012.S2 the champions of each role with rating, rates and places won or lost', async () => {
  world.sources.strength(JINX, 'BOTTOM', 52.5)
  world.sources.rating(JINX, 'BOTTOM', { tier: 1, rank: 1, before: 4, pick: 21, ban: 9 })
  world.sources.rating(LUX, 'BOTTOM', { tier: 2, rank: 2, before: 1, pick: 0 })
  world.sources.rating(ZED, 'BOTTOM', { tier: 2, rank: 3, before: null })
  await open()
  const page = await strong()
  expect(page).toMatchObject({ patch: '16.24', patches: ['16.24'], waits: null, team: false, failing: false })
  expect(page.roles.map(({ role }) => role)).toEqual(['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'])
  for (const { champions } of page.roles) expect(champions.length).toBeGreaterThanOrEqual(5)
  expect((await inRole('BOTTOM')).slice(0, 3)).toMatchObject([
    { champion: { id: JINX }, rating: 'op', moved: 3, winRate: 52.5, pickRate: 21, banRate: 9, players: [] },
    { champion: { id: LUX }, rating: 'strong', moved: -1, winRate: 50, pickRate: 0 },
    { champion: { id: ZED }, rating: 'strong', moved: null },
  ])
  // The five that every role has at least are called what they are.
  expect((await inRole('BOTTOM'))[3]).toMatchObject({ rating: 'average' })
})

it('@spec SYN-012.S3 the ten strongest pairs are those of the part with all pairs', async () => {
  for (const [i, partner] of IDS.filter((id) => id !== JINX).slice(0, 10).entries()) world.sources.synergy(JINX, 'BOTTOM', partner, 'UTILITY', 48 + i, 4_000)
  for (const partner of [LEONA, AHRI, LUX]) world.sources.synergy(THRESH, 'UTILITY', partner, 'BOTTOM', 53, 300)
  await botLane()
  const page = await strong()
  const all = await world.synergies.getSynergyPairs({ lane: 'BOTTOM+UTILITY', champion: null, ours: false, worst: false, count: 10, chosen: null })
  expect(page.pairs).toHaveLength(10)
  expect(all.total).toBe(13)
  expect(page.pairs.map(({ a, b, games, together, sure }) => [a.id, b.id, games, together, sure])).toEqual(
    all.rows.map(({ a, b, games, together, sure }) => [a.id, b.id, games, together, sure]),
  )
  expect(page.pairs[0]).toMatchObject({ winRate: 57, games: 4_000 })
  expect(page.pairPatches).toEqual(['16.24', '16.24'])
  // Another two roles.
  expect((await strong({ lane: 'JUNGLE+MIDDLE' })).pairs).toEqual([])
})

it('@spec SYN-012.S4 what our team plays has the name, a pair only if both do, and can be shown alone', async () => {
  for (const id of [JINX, DARIUS]) world.sources.rating(id, 'BOTTOM', { tier: 1, rank: id === JINX ? 1 : 2 })
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 53, 4_000)
  world.sources.synergy(JINX, 'BOTTOM', ZED, 'UTILITY', 56, 4_000)
  await botLane()
  const page = await strong()
  expect(page.team).toBe(true)
  expect((await inRole('BOTTOM')).filter(({ players }) => players.length > 0)).toMatchObject([{ champion: { id: JINX }, players: ['Carry'] }])
  // Nobody of us plays Jinx on another lane.
  expect((await inRole('TOP')).flatMap(({ players }) => players)).toEqual([])
  expect(page.pairs.map(({ players }) => players)).toEqual([null, [['Carry'], ['Support']]])
  const ours = await strong({ ours: true })
  expect(ours.roles.map(({ champions }) => ids(champions))).toEqual([[], [], [], [JINX], expect.any(Array)])
  expect(both(ours.pairs)).toEqual([[JINX, THRESH]])
})

it('@spec POOL-012.S6 a strong champion I am bad at is not named as one we play, but as one of a team mate', async () => {
  for (const id of [JINX, DARIUS]) world.sources.rating(id, 'BOTTOM', { tier: 1, rank: id === JINX ? 1 : 2 })
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 53, 4_000)
  play(world.riot.player('Rowan'), 'BOTTOM', JINX, 20)
  await world.add('Rowan#EUW')
  const [other, support] = [world.riot.player('Carry'), world.riot.player('Support')]
  play(other, 'BOTTOM', JINX, 20)
  play(support, 'UTILITY', THRESH, 12)
  const save = (carry: PlayerInput[]) => teams().saveTeam({ ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] }, players: [...carry, member('Support', 'UTILITY')] })
  const mine: PlayerInput = { ...member('Rowan', 'BOTTOM'), me: true, riotIds: [] }
  await save([mine, { ...member('Carry', 'BOTTOM'), substitute: true }])
  await world.idle()
  world.counterLoad.start()
  await world.idle()
  const jinx = async () => (await inRole('BOTTOM')).find(({ champion }) => champion.id === JINX)!.players
  expect(await jinx()).toEqual(['Rowan', 'Carry'])
  expect((await strong()).pairs[0]).toMatchObject({ a: { id: JINX }, players: [['Rowan', 'Carry'], ['Support']] })
  await world.service.setPoolStatus(JINX, 'bad')
  expect(await jinx()).toEqual(['Carry'])
  expect((await strong({ ours: true })).pairs[0]).toMatchObject({ a: { id: JINX }, players: [['Carry'], ['Support']] })
})

it('@spec POOL-012.S7 a list that only my mark empties says so, and one that nobody of us plays does not', async () => {
  for (const id of [JINX, DARIUS]) world.sources.rating(id, 'BOTTOM', { tier: 1, rank: id === JINX ? 1 : 2 })
  world.sources.rating(ZED, 'MIDDLE', { tier: 1, rank: 1 })
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 53, 4_000)
  play(world.riot.player('Rowan'), 'BOTTOM', JINX, 20)
  await world.add('Rowan#EUW')
  play(world.riot.player('Support'), 'UTILITY', THRESH, 12)
  await teams().saveTeam({
    ...{ id: null, kind: 'own', name: '', region: 'euw1', matches: [] },
    players: [{ ...member('Rowan', 'BOTTOM'), me: true, riotIds: [] }, member('Support', 'UTILITY')],
  })
  await world.idle()
  world.counterLoad.start()
  await world.idle()
  const shown = async (ours: boolean) => {
    const { roles, pairs, onlyBadPairs } = await strong({ ours })
    const at = (role: Role) => (({ champions, onlyBad }) => [champions.length, onlyBad])(roles.find((each) => each.role === role)!)
    return { bot: at('BOTTOM'), mid: at('MIDDLE'), pairs: [pairs.length, onlyBadPairs] }
  }
  expect(await shown(true)).toEqual({ bot: [1, false], mid: [0, false], pairs: [1, false] })
  await world.service.setPoolStatus(JINX, 'bad')
  expect(await shown(true)).toEqual({ bot: [0, true], mid: [0, false], pairs: [0, true] })
  expect(await shown(false)).toMatchObject({ bot: [expect.any(Number), false], pairs: [1, false] })
})

it('@spec SYN-012.S6 opening the part asks for the 15 most played of the first role with the second one, and says how far it is', async () => {
  IDS.forEach((id, i) => world.sources.strength(id, 'BOTTOM', 50, 30_000 - i * 1_000))
  const seen = new Set<string>()
  const watching: Promise<void>[] = []
  world.changed.mockImplementation(() => {
    watching.push(strong().then(({ progress, roles }) => void (progress && roles[0]!.champions.length > 0 && seen.add(`${progress.loaded} of ${progress.wanted}`))))
  })
  await open()
  await Promise.all(watching)
  expect(world.sources.pairRequests.map(({ champion, role, partnerRole }) => [champion, role, partnerRole])).toEqual(IDS.slice(0, 15).map((id) => [id, 'BOTTOM', 'UTILITY']))
  // The champions are there before the first pair.
  expect([...seen]).toEqual(expect.arrayContaining(['0 of 15', '6 of 15', '15 of 15']))
  expect((await strong()).progress).toEqual({ loaded: 15, wanted: 15, loading: false })
  // One at a time with the same pause, once for each patch, and nobody's name in them.
  const all = [...world.sources.requests, ...world.sources.pairRequests].map(({ at }) => at).sort((a, b) => a - b)
  expect(Math.min(...all.slice(1).map((at, i) => at - all[i]!))).toBeGreaterThanOrEqual(1_500)
  expect(world.together).toBe(1)
  await open()
  expect(world.sources.pairRequests).toHaveLength(15)
})

it('@spec SYN-012.S6 the open part comes before the pairs of our own champions, and what is left of it is dropped with the page', async () => {
  await botLane()
  world.sources.pairRequests.length = 0
  let own = 0
  // The next patch: everything is due again.
  world.riot.patch = '16.25.1'
  world.pass(4 * DAY)
  world.changed.mockImplementation(() => {
    const { length } = world.sources.pairRequests
    if (length === 2 && own === 0) {
      own = 1
      void world.service.wantOnPage({ kind: 'pairs', lane: 'TOP+JUNGLE' })
    }
    if (length === 6 && own === 1) {
      own = 2
      void world.service.wantOnPage(null)
    }
  })
  await world.update()
  const asked = world.sources.pairRequests.map(({ role, partnerRole }) => `${role} ${partnerRole}`)
  expect(asked.slice(0, 2)).not.toContain('TOP JUNGLE')
  expect(asked.slice(2, 6)).toEqual(Array(4).fill('TOP JUNGLE'))
  expect(asked.slice(6)).not.toContain('TOP JUNGLE')
  // The three own champions with four roles each are all there in the end.
  expect(asked).toHaveLength(16)
})

it('@spec SYN-012.S7 with too few games after a patch the last one is shown, and the page knows why', async () => {
  world.sources.rating(JINX, 'BOTTOM', { tier: 1, rank: 1 })
  await open()
  IDS.forEach((id) => ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].forEach((role) => world.sources.strength(id, role, 50, 100)))
  world.sources.rating(ZED, 'BOTTOM', { tier: 1, rank: 1 })
  world.sources.rating(JINX, 'BOTTOM', { tier: 3, rank: 9 })
  await nextPatch('16.25')
  expect(await strong()).toMatchObject({ patch: '16.24', patches: ['16.24'], waits: { patch: '16.25', few: true } })
  expect(ids(await inRole('BOTTOM'))[0]).toBe(JINX)
  // Enough games three days later.
  IDS.forEach((id) => ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'].forEach((role) => world.sources.strength(id, role, 50, 6_000)))
  await nextPatch('16.25')
  expect(await strong()).toMatchObject({ patch: '16.25', patches: ['16.25', '16.24'], waits: null })
  expect(ids(await inRole('BOTTOM'))[0]).toBe(ZED)
})

it('@spec SYN-012.S7 while the list of a new patch is not there yet, the page says so without blaming the games', async () => {
  await open()
  world.sources.fault = () => ({ status: 500, body: '' })
  await nextPatch('16.25')
  expect(await strong()).toMatchObject({ patch: '16.24', waits: { patch: '16.25', few: false }, failing: true })
})

it('@spec SYN-013.S1 one known patch is no choice', async () => {
  expect(await strong()).toMatchObject({ patches: [], patch: null, waits: null, pairs: [], pairPatches: null })
  await open()
  expect((await strong()).patches).toEqual(['16.24'])
})

it('@spec SYN-013.S2 the numbers of a patch stay when the next one comes, and can be chosen', async () => {
  world.sources.rating(JINX, 'BOTTOM', { tier: 1, rank: 1 })
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 55, 4_000)
  world.sources.synergy(JINX, 'BOTTOM', ZED, 'UTILITY', 49, 4_000)
  await botLane()
  await open()
  const before = await strong()
  world.sources.clearSynergies()
  world.sources.rating(JINX, 'BOTTOM', { tier: 4, rank: 40 })
  world.sources.rating(AATROX, 'BOTTOM', { tier: 1, rank: 1 })
  world.sources.synergy(JINX, 'BOTTOM', ZED, 'UTILITY', 56, 9_000)
  await nextPatch('16.25')
  const now = await strong()
  expect(now).toMatchObject({ patch: '16.25', patches: ['16.25', '16.24'], pairPatches: ['16.25', '16.25'] })
  expect(now.roles[3]!.champions[0]!.champion.id).toBe(AATROX)
  expect(both(now.pairs)).toEqual([[JINX, ZED]])

  const past = await strong({ patch: '16.24' })
  expect(past).toMatchObject({ patch: '16.24', progress: null, pairPatches: ['16.24', '16.24'], waits: null })
  expect(past.roles).toEqual(before.roles)
  expect(past.pairs).toEqual(before.pairs)
  // Also after the app was closed.
  await world.restart()
  expect((await strong({ patch: '16.24' })).pairs).toEqual(before.pairs)
})

it('@spec SYN-013.S2 a patch of which only pairs were kept is not offered', async () => {
  await open()
  await world.store.savePatchPairs([{ patch: '16.23', championId: JINX, role: 'BOTTOM', partnerId: THRESH, partnerRole: 'UTILITY', games: 4_000, wins: 2_200, together: 2 }], world.now())
  expect((await strong()).patches).toEqual(['16.24'])
})

it('@spec SYN-013.S2 of a patch that is over the 30 strongest pairs of each two roles are kept', async () => {
  // Every champion of the lane with ten partners: far more than 30 pairs.
  for (const [i, id] of IDS.entries()) {
    for (const [j, partner] of IDS.filter((each) => each !== id).slice(0, 10).entries()) world.sources.synergy(id, 'BOTTOM', partner, 'UTILITY', 45 + ((i * 7 + j) % 11), 4_000)
  }
  await open()
  const best = (await strong()).pairs
  await nextPatch('16.25')
  const kept = await world.store.patchPairs()
  expect(kept.filter(({ role, partnerRole }) => role === 'BOTTOM' && partnerRole === 'UTILITY')).toHaveLength(30)
  expect(kept).toHaveLength(30)
  expect((await strong({ patch: '16.24' })).pairs).toEqual(best)
})

it('@spec SYN-013.S3 a patch that is not known shows the newest, and the other parts follow no choice', async () => {
  world.sources.synergy(JINX, 'BOTTOM', THRESH, 'UTILITY', 55, 4_000)
  await botLane()
  const page = () => world.synergies.getSynergyPairs({ lane: 'BOTTOM+UTILITY', champion: null, ours: false, worst: false, count: 10, chosen: null })
  const before = await page()
  expect((await strong({ patch: '9.1' })).patch).toBe('16.24')
  expect(await page()).toEqual(before)
  expect(synergyInputs.getStrong.safeParse([{ lane: 'TOP+TOP', patch: null, ours: false }]).success).toBe(false)
  expect(synergyInputs.getStrong.safeParse([{ lane: 'TOP+JUNGLE', patch: '16.24', ours: true }]).success).toBe(true)
})

it('@spec SYN-012.S6 a list that was stored without ratings is asked for once more, and only once', async () => {
  world.sources.unrated = true
  await open()
  const stats = await world.store.championStats()
  expect((await strong()).patch).toBeNull()
  // The same day, after the app was updated.
  world.pass(HOUR)
  world.sources.unrated = false
  await world.restart()
  await open()
  expect(lists()).toHaveLength(2)
  expect((await strong()).patch).toBe('16.24')
  expect(await world.store.championStats()).toEqual(stats)
  world.counterLoad.start()
  await world.idle()
  expect(lists()).toHaveLength(2)
  // OP.GG has none at all: not again and again.
  world.sources.unrated = true
  world.riot.patch = '16.25.1'
  world.pass(4 * DAY)
  await world.update()
  await open()
  expect(lists()).toHaveLength(3)
})

it('@spec CNTR-001 the general strength is the same with ratings as without', async () => {
  world.sources.strength(JINX, 'BOTTOM', 53)
  await open()
  expect((await world.store.championStats()).find(({ championId, role }) => championId === JINX && role === 'BOTTOM')).toEqual({ championId: JINX, role: 'BOTTOM', games: 10_000, wins: 5_300 })
})
