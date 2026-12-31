import { describe, expect, it } from 'vitest'
import { matchupsOf } from '../../src/core/advice'
import { blindOf } from '../../src/core/blind'
import { blindPicks, isGoodBlind, losesLeast, type BlindPickInput } from '../../src/core/blindPick'
import type { StoredValue } from '../../src/core/counters'
import type { Role } from '../../src/core/match'
import { counterInputs } from '../../src/main/inputs'
import { named, record, strengthOf, value } from './sides'

const LANE = 'MIDDLE'
/** Two opponents, one so many points better and one as many worse, 9000 games each. */
const spread = (own: string, apart: number, games = 9_000): StoredValue[] =>
  [1, -1].map((sign, i) => ({ ...value(own, `Lane${i}`, sign * apart, 0, LANE), games }))
/** A matchup into another lane, taken as it is. */
const across = (own: string, enemy: string, role: Role, points: number): StoredValue => ({ ...value(own, enemy, points, 0, LANE), opponentRole: role })

/** Calm and Calmer are blind picks, Middle is ok, Wild waits, Rare has too few games, Unknown no numbers at all. */
const VALUES = [...spread('Calm', 1), ...spread('Calmer', 1), ...spread('Middle', 1.6), ...spread('Wild', 4), ...spread('Rare', 1, 900)]
const NAMES = ['Wild', 'Unknown', 'Middle', 'Rare', 'Calm', 'Calmer']
const member = (name: string, estimate: number) => ({ champion: named(name), role: LANE as Role, games: 0, estimate })

function run(change: Partial<BlindPickInput> = {}, values: StoredValue[] = VALUES) {
  return blindPicks({
    ...{ role: LANE, picks: [], champions: NAMES.map(named), pool: [member('Calm', 55), member('Wild', 50)], average: 50, games: [] },
    strength: strengthOf({ Calm: 0, Calmer: 2, Middle: 5, Wild: 8, Rare: 0 }),
    blind: blindOf(values),
    matchup: matchupsOf(values),
    loaded: new Set(['Calm', 'Calmer', 'Middle', 'Wild', 'Rare'].map((name) => named(name).id)),
    ...change,
  })
}
const names = (rows: ReturnType<typeof run>['general']) => rows.map(({ champion, verdict }) => `${champion.name} ${verdict}`)
const jungle = (name: string) => [{ role: 'JUNGLE' as const, champion: named(name) }]

describe('the blind pick', () => {
  it('@spec CNTR-017.S3 CNTR-017.S7 the best total first, whatever it is called; without numbers at the end', () => {
    const { general } = run()
    expect(names(general)).toEqual(['Middle ok', 'Wild wait', 'Calmer blind', 'Calm blind', 'Rare few', 'Unknown none'])
    const totals = general.slice(0, 4).map(({ total }) => total!)
    expect(totals).toEqual(totals.toSorted((a, b) => b - a))
    for (const row of general.slice(-2)) expect(row).toMatchObject({ total: null, blind: null, chance: null })
  })

  it('@spec CNTR-017.S4 the parts add up, and into an unknown matchup counts 0', () => {
    const values = [...VALUES, across('Calm', 'Ganker', 'JUNGLE', 1.24), across('Calm', 'Carry', 'BOTTOM', -0.35)]
    const picks = [...jungle('Ganker'), { role: 'BOTTOM' as const, champion: named('Carry') }, { role: 'TOP' as const, champion: named('Stranger') }]
    const [best] = run({ picks, pool: [member('Calm', 55)], champions: [named('Calm')] }, values).mine
    expect(best).toMatchObject({ into: [1.2, -0.3, null], sum: 0.9, own: 5, verdict: 'blind' })
    expect(best!.total).toBeCloseTo(best!.blind! + 5 + 0.9, 6)
    expect(isGoodBlind(best!)).toBe(true)
  })

  it('@spec CNTR-017.S4 2 points or more behind into their picks together, and it is not good', () => {
    const good = (points: number) => isGoodBlind(run({ picks: jungle('Ganker') }, [...VALUES, across('Calm', 'Ganker', 'JUNGLE', points)]).mine[0]!)
    expect(good(-1.9)).toBe(true)
    expect(good(-2)).toBe(false)
  })

  it('@spec CNTR-017.S5 with nothing safe there is no good one, and the highest total loses least', () => {
    const { mine } = run({ pool: [member('Wild', 70), member('Rare', 60)] })
    expect(mine.find(isGoodBlind)).toBeUndefined()
    expect(losesLeast(mine)!.champion.name).toBe('Wild')
    expect(losesLeast(run({ pool: [] }).mine)).toBeUndefined()
  })

  it('@spec CNTR-017.S4 the best total is recommended, also when another one is countered less; one that waits never is', () => {
    // Countered less often, but clearly worse with everything added up.
    const { mine } = run({ pool: [member('Calm', 48), member('Middle', 60), member('Wild', 80)] })
    expect(names(mine)).toEqual(['Wild wait', 'Middle ok', 'Calm blind'])
    expect(mine.find(isGoodBlind)!.champion.name).toBe('Middle')
  })

  it('@spec POOL-012.S3 what I am bad at is never the named one nor one behind it, and stands at the end', () => {
    const pool = [member('Calm', 48), member('Calmer', 50), member('Middle', 60), member('Rare', 50)]
    const held = new Map([[named('Middle').id, 'bad' as const]])
    expect(names(run({ pool }).mine)).toEqual(['Middle ok', 'Calmer blind', 'Calm blind', 'Rare few'])
    const { mine, general } = run({ pool, held })
    expect(names(mine)).toEqual(['Calmer blind', 'Calm blind', 'Rare few', 'Middle ok'])
    expect(mine.filter(isGoodBlind).map(({ champion }) => champion.name)).toEqual(['Calmer', 'Calm'])
    expect(mine.at(-1)).toEqual({ ...run({ pool }).mine[0], held: 'bad' })
    expect(names(general).at(-1)).toBe('Middle ok')
    expect(general.find(isGoodBlind)!.champion.name).toBe('Calmer')
    // Nor is it the one that loses least when nothing is safe.
    const two = [member('Wild', 70), member('Rare', 60)]
    expect(losesLeast(run({ pool: two, held: new Map([[named('Wild').id, 'bad']]) }).mine)).toBeUndefined()
  })

  it('@spec CNTR-017.S4 my own results are those of the pool, without how strong the champion is for everybody', () => {
    const own = run({ pool: [member('Calmer', 56)], average: 52 }).mine[0]!.own
    // 56 as the pool says it, of which 2 are the champion itself.
    expect(own).toBe(2)
  })

  it('@spec CNTR-017.S6 in general no own results count, and my pool is marked with my games', () => {
    const games = [...record('Calm', 5, 3, LANE), ...record('Calm', 4, 4, 'TOP'), ...record('Middle', 2, 1, LANE)]
    const { general, mine } = run({ games })
    const calm = general.find(({ champion }) => champion.name === 'Calm')!
    expect(calm).toMatchObject({ pool: true, record: { games: 5, wins: 3 }, own: null })
    expect(calm.total).toBeCloseTo(calm.blind!, 6)
    expect(mine.find(({ champion }) => champion.name === 'Calm')).toMatchObject({ own: 5 })
    expect(general.find(({ champion }) => champion.name === 'Middle')).toMatchObject({ pool: false })
    expect(mine.map(({ champion }) => champion.name)).toEqual(['Calm', 'Wild'])
  })

  it('@spec CNTR-017.S2 what they have picked cannot be picked any more', () => {
    const { general, mine } = run({ picks: jungle('Calm') })
    expect([...general, ...mine].map(({ champion }) => champion.name)).not.toContain('Calm')
  })

  it('@spec CNTR-017.S2 takes one pick for a lane at most', () => {
    const check = (picks: unknown) => counterInputs.getBlindPick.safeParse(['MIDDLE', picks]).success
    expect(check([{ role: 'JUNGLE', champion: 62 }, { role: 'BOTTOM', champion: 22 }])).toBe(true)
    expect(check([{ role: 'JUNGLE', champion: 62 }, { role: 'JUNGLE', champion: 22 }])).toBe(false)
    expect(check([{ role: 'JUNGLE', champion: -1 }])).toBe(false)
  })
})
