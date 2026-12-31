import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { KIT_NAMES, KITS } from '../../src/core/kits'
import { labelsOf, SNOWBALL, sourceLabels } from '../../src/core/labels'
import { callOf, chancesOf, draftLabelsOf, laneState, lanesOf, laneSumsOf, laningOf, lastCompleted, type DraftLabel, type LaneAnswer, type LaneSum, type Picks } from '../../src/core/laning'
import { ROLES, type Role } from '../../src/core/match'
import type { Kit } from '../../src/core/traits'
import { openStore } from '../../src/data/store'
import { readMatch } from '../../src/sources/riot'
import { createFakeRiot } from '../fakeRiot'

/** `lead`: won minus lost. Games of the champion, and of the role as a whole: 1,000 more that even each other out. */
const sum = (championId: number, role: Role, games: number, won: number, lost: number, ahead = 0): LaneSum => ({ championId, role, games, won, lost, ahead })
/** Makes every role balanced, and a lane won clearly in `often` of the matches. */
const rest = (often = 0.36): LaneSum[] => ROLES.map((role) => sum(999, role, 1e6, (often * 1e6) / 2, (often * 1e6) / 2))
const laning = (sums: LaneSum[], labels: Record<number, DraftLabel[]> = {}) =>
  laningOf([...rest(), ...sums], new Map(Object.entries(labels).map(([id, each]) => [Number(id), new Set(each)])))

describe('a champion in a role', () => {
  it('@spec SCOUT-042.S2 lanes won minus lost, pulled with 100 games, and minions with 20', () => {
    const found = laning([sum(1, 'TOP', 100, 40, 20, 600)]).value(1, 'TOP')
    expect(found.diff).toBeCloseTo(20 / 200, 4)
    expect(found.ahead).toBeCloseTo(600 / 120, 2)
  })

  it('@spec SCOUT-042.S3 says nothing under 20 games', () => {
    const both = laning([sum(1, 'TOP', 19, 19, 0, 100), sum(2, 'TOP', 20, 20, 0, 100)])
    expect(both.value(1, 'TOP')).toEqual({ games: 19, diff: null, ahead: null })
    expect(both.value(2, 'TOP').diff).toBeGreaterThan(0)
    expect(both.value(2, 'MIDDLE')).toEqual({ games: 0, diff: null, ahead: null })
  })
})

describe('the two chances', () => {
  it('@spec SCOUT-042.S2 an even lane gives each side half of how often anybody wins it', () => {
    expect(chancesOf(0, 0.36)).toEqual({ us: 18, them: 18 })
  })

  it('@spec SCOUT-042.S2 they are apart by the difference and stay between 0 and 100', () => {
    for (const often of [0.2, 0.24, 0.36]) {
      for (const difference of [-0.6, -0.25, -0.12, 0.05, 0.3, 0.95]) {
        const { us, them } = chancesOf(difference, often)
        expect(Math.abs(us - them - 100 * difference)).toBeLessThanOrEqual(1)
        expect(Math.min(us, them)).toBeGreaterThanOrEqual(0)
        expect(us + them).toBeLessThanOrEqual(100)
      }
    }
    expect(chancesOf(0.12, 0.24)).toEqual({ us: 19, them: 7 })
    expect(chancesOf(-0.12, 0.24)).toEqual({ us: 7, them: 19 })
  })

  it('@spec SCOUT-042.S2 hard from 9 points apart, winning or losing from 4, else even', () => {
    const calls = [9, 8, 4, 3, 0, -3, -4, -8, -9].map((gap) => callOf({ us: 30 + gap, them: 30 }))
    expect(calls).toEqual(['hard-winning', 'winning', 'winning', 'even', 'even', 'even', 'losing', 'losing', 'hard-losing'])
  })
})

describe('a lane of the map', () => {
  const sums = [
    sum(1, 'TOP', 100, 50, 10, 1200), // diff 0.2, 10 minions
    sum(2, 'TOP', 100, 20, 20, 0),
    sum(3, 'BOTTOM', 100, 30, 10, 360),
    sum(4, 'UTILITY', 100, 30, 10, 360),
    sum(5, 'BOTTOM', 100, 20, 20, 0),
    sum(6, 'UTILITY', 100, 20, 20, 0),
    sum(7, 'TOP', 5, 5, 0, 0),
  ]

  it('@spec SCOUT-042.S1 is open without champions and waits while one is missing', () => {
    const known = laning(sums)
    expect(lanesOf(known, {}, {}).map(({ lane, state }) => [lane, state])).toEqual([['TOP', 'open'], ['JUNGLE', 'open'], ['MIDDLE', 'open'], ['BOTTOM', 'open']])
    expect(laneState(known, 'BOTTOM', { BOTTOM: 3, UTILITY: 4 }, { BOTTOM: 5 })).toMatchObject({ state: 'waiting', ours: [3, 4], theirs: [5], call: null, chance: null })
  })

  it('@spec SCOUT-042.S2 @spec SCOUT-042.S7 calls it and says who shoves', () => {
    expect(laneState(laning(sums), 'TOP', { TOP: 1 }, { TOP: 2 })).toMatchObject({ state: 'called', call: 'hard-winning', shoves: { value: 'us', origin: 'tested' } })
    expect(laneState(laning(sums), 'TOP', { TOP: 2 }, { TOP: 1 })).toMatchObject({ call: 'hard-losing', shoves: { value: 'them' } })
    // Under 5 minions nobody shoves.
    const few = laning([sum(1, 'TOP', 100, 0, 0, 599), sum(2, 'TOP', 100, 0, 0, 0)])
    expect(laneState(few, 'TOP', { TOP: 1 }, { TOP: 2 }).shoves.value).toBeNull()
  })

  it('@spec SCOUT-042.S3 too few games: no call and no chance', () => {
    expect(laneState(laning(sums), 'TOP', { TOP: 1 }, { TOP: 7 })).toMatchObject({ state: 'few', call: null, chance: null, difference: null, shoves: { value: null } })
  })

  it('@spec SCOUT-042.S4 bot is one 2v2: the champions of a side count together', () => {
    const found = laneState(laning(sums), 'BOTTOM', { BOTTOM: 3, UTILITY: 4 }, { BOTTOM: 5, UTILITY: 6 })
    // Each of ours is 0.1 ahead and 3 minions.
    expect(found.difference).toBeCloseTo(20, 1)
    expect(found.shoves.value).toBe('us')
  })

  it('@spec SCOUT-042.S8 two that snowball make it volatile, and who scales is by label', () => {
    const labels = { 1: ['snowball', 'scales'], 2: ['snowball'], 3: ['snowball'] } as Record<number, DraftLabel[]>
    expect(laneState(laning(sums, labels), 'TOP', { TOP: 1 }, { TOP: 2 })).toMatchObject({ volatile: { value: true, origin: 'tested' }, outscales: { value: 'us', origin: 'label' } })
    expect(laneState(laning(sums, labels), 'TOP', { TOP: 1 }, { TOP: 7 }).volatile.value).toBe(false)
  })

  it('@spec SCOUT-042.S8 in a volatile lane both chances rise and the difference stays, never in the jungle', () => {
    const roles: [lane: 'TOP' | 'MIDDLE' | 'JUNGLE', role: Role, times: number][] = [['TOP', 'TOP', 1.5], ['MIDDLE', 'MIDDLE', 1.5], ['JUNGLE', 'JUNGLE', 1]]
    for (const [lane, role, times] of roles) {
      const even = [sum(1, role, 100, 0, 0), sum(2, role, 100, 0, 0)]
      const found = laneState(laning(even, { 1: ['snowball'], 2: ['snowball'] }), lane, { [role]: 1 }, { [role]: 2 })
      expect(found.volatile.value).toBe(times > 1)
      // Won clearly in 36 of 100 matches, half of it for each side.
      expect(found.chance).toEqual({ us: 18 * times, them: 18 * times })
    }
    const bot = [3, 4, 5, 6].map((id) => sum(id, id % 2 ? 'BOTTOM' : 'UTILITY', 100, 0, 0))
    const volatile = laneState(laning(bot, { 3: ['snowball'], 6: ['snowball'] }), 'BOTTOM', { BOTTOM: 3, UTILITY: 4 }, { BOTTOM: 5, UTILITY: 6 })
    // 22.5 each.
    expect(volatile.chance).toEqual({ us: 22, them: 22 })
  })

  it('says nothing about who shoves in the jungle', () => {
    const found = laneState(laning([sum(1, 'JUNGLE', 100, 0, 0, 2000), sum(2, 'JUNGLE', 100, 0, 0)]), 'JUNGLE', { JUNGLE: 1 }, { JUNGLE: 2 })
    expect(found).toMatchObject({ state: 'called', shoves: { value: null } })
  })

  it('@spec SCOUT-042.S6 without a click the line is about the lane completed last', () => {
    const states = lanesOf(laning(sums), { TOP: 1, BOTTOM: 3, UTILITY: 4 }, { TOP: 2, BOTTOM: 5, UTILITY: 6 })
    expect(lastCompleted(states, [1, 3, 4, 5, 6, 2])?.lane).toBe('TOP')
    expect(lastCompleted(states, [1, 2, 3, 4, 5, 6])?.lane).toBe('BOTTOM')
    expect(lastCompleted(lanesOf(laning(sums), { TOP: 1 }, {}), [1])).toBeUndefined()
  })

  it('@spec SCOUT-042.S9 follows the picks', () => {
    const known = laning(sums)
    const ours: Picks = { TOP: 1 }
    expect(laneState(known, 'TOP', ours, { TOP: 2 }).state).toBe('called')
    expect(laneState(known, 'TOP', {}, { TOP: 2 }).state).toBe('waiting')
  })
})

describe('the labels', () => {
  const kit = (championId: number, change: Partial<Kit> = {}): Kit => ({ championId, tags: [], damage: 2, durability: 2, crowdControl: 1, ranged: false, damageKind: 'physical', ...change })

  it('@spec SCOUT-042.S8 @spec SCOUT-043.S6 as on the page of the labels, with changes by hand', () => {
    const found = draftLabelsOf(
      [kit(1, { tags: ['Hypercarry'], crowdControl: 3 }), kit(4, { tags: ['Durable'] }), kit(238)],
      [
        { championId: 1, label: 'late', value: 'no' },
        { championId: 1, label: 'snowball', value: 'yes' },
        { championId: 4, label: 'late', value: 'yes' },
        { championId: 238, label: 'snowball', value: 'no' },
        // No kit is known of this one.
        { championId: 3, label: 'snowball', value: 'yes' },
      ],
    )
    expect([...found.get(1)!].sort()).toEqual(['hard-cc', 'snowball'])
    expect([...found.get(4)!].sort()).toEqual(['front', 'scales'])
    expect([...found.get(3)!]).toEqual(['snowball'])
    expect([...found.get(238)!]).toEqual([])
    // Proposed by the app, also without a kit.
    expect([...found.get(119)!]).toEqual(['snowball'])
    expect(sourceLabels(undefined, 119)).toEqual(['snowball'])
  })

  it('@spec SCOUT-042.S11 32 champions have "Snowball" at the start', () => {
    expect([...SNOWBALL].map((id) => KIT_NAMES.get(id)).sort()).toEqual(
      ['Akali', 'Darius', 'Draven', 'Elise', 'Evelynn', 'Fiora', 'Fizz', 'Hecarim', 'Irelia', 'Jayce', 'Kalista', 'Katarina', "Kha'Zix", 'Kindred', 'LeBlanc', 'Lee Sin', 'Lucian', 'Master Yi', 'Nidalee', 'Nilah', 'Olaf', 'Pantheon', 'Pyke', 'Qiyana', 'Rengar', 'Renekton', 'Riven', 'Samira', 'Talon', 'Tristana', 'Tryndamere', 'Zed'].sort(),
    )
    const labelled = KITS.filter((kit) => labelsOf({ source: sourceLabels(kit), added: [], removed: [] }).has('snowball'))
    expect(labelled).toHaveLength(32)
  })
})

/** Ten players; `marks` and `minions` in the order of the roles, side 100 first. */
function ten(change: (player: LaneAnswer, i: number) => Partial<LaneAnswer> = () => ({})): LaneAnswer[] {
  return Array.from({ length: 10 }, (_, i) => {
    const role = ROLES[i % 5]!
    const player: LaneAnswer = {
      teamId: i < 5 ? 100 : 200,
      teamPosition: role,
      championId: i + 1,
      challenges: {
        laningPhaseGoldExpAdvantage: i === 0 || i === 8 ? 1 : 0,
        ...(role === 'JUNGLE' ? { jungleCsBefore10Minutes: i < 5 ? 60 : 50, laneMinionsFirst10Minutes: 0 } : { laneMinionsFirst10Minutes: i < 5 ? 80 : 70 }),
      },
    }
    return { ...player, ...change(player, i) }
  })
}

describe('what a match adds', () => {
  it('@spec SCOUT-042.S2 won, lost and minions ahead of each player', () => {
    const found = laneSumsOf(ten())!
    expect(found).toHaveLength(10)
    expect(found[0]).toEqual({ championId: 1, role: 'TOP', won: 1, lost: 0, ahead: 10 })
    expect(found[5]).toEqual({ championId: 6, role: 'TOP', won: 0, lost: 1, ahead: -10 })
    expect(found[1]).toMatchObject({ role: 'JUNGLE', ahead: 10 })
    expect(found[3]).toMatchObject({ role: 'BOTTOM', won: 0, lost: 1 })
  })

  it('@spec SCOUT-042.S2 nothing without ten different places, or when Riot says too little', () => {
    expect(laneSumsOf(ten((_, i) => (i === 0 ? { teamPosition: 'JUNGLE' } : {})))).toBeNull()
    expect(laneSumsOf(ten((_, i) => (i === 0 ? { teamPosition: '' } : {})))).toBeNull()
    expect(laneSumsOf(ten().slice(1))).toBeNull()
    expect(laneSumsOf(ten((_, i) => (i === 3 ? { challenges: undefined } : {})))).toBeNull()
    expect(laneSumsOf(ten((_, i) => (i === 3 ? { challenges: { laneMinionsFirst10Minutes: 3 } } : {})))).toBeNull()
    expect(laneSumsOf(ten((_, i) => (i === 1 ? { challenges: { laningPhaseGoldExpAdvantage: 0, laneMinionsFirst10Minutes: 3 } } : {})))).toBeNull()
  })
})

describe('the stored sums', () => {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-lanes-'))

  it('@spec SCOUT-042.S2 count every ranked match once, the old ones in steps', async () => {
    const riot = createFakeRiot()
    const answer = JSON.parse(riot.matchText(riot.play([riot.player('Rowan')]), 'KEY')) as { info: { queueId: number; participants: object[] } }
    answer.info.participants = answer.info.participants.map((player, i) => ({ ...player, ...ten()[i], championName: 'Ahri' }))
    answer.info.queueId = 710
    const text = JSON.stringify(answer)
    const file = join(folder, 'planner.sqlite')
    const open = () => {
      const result = openStore(file, 'drizzle')
      if (!result.ok) throw new Error(result.problem)
      return result.store
    }
    let store = open()
    await store.saveMatch(readMatch(text), text, [], 1)
    await store.saveMatch(readMatch(text), text, [], 2)
    const first = await store.lanes()
    expect(first).toHaveLength(10)
    expect(first.find(({ championId }) => championId === 1)).toEqual({ championId: 1, role: 'TOP', games: 1, won: 1, lost: 0, ahead: 10 })
    expect(await store.countDamage(10, 3)).toBe(0)
    store.close()

    // As a data file from before: stored and not counted.
    const db = new Database(file)
    db.exec('delete from lane_stat; update match set lane_counted = 0')
    db.close()
    store = open()
    const damage = await store.damage()
    expect(await store.countDamage(10, 4)).toBe(1)
    expect(await store.countDamage(10, 5)).toBe(0)
    expect(await store.lanes()).toEqual(first)
    // The damage was counted before and stays as it was.
    expect(await store.damage()).toEqual(damage)
    store.close()
  })
})
