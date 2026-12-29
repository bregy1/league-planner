import { describe, expect, it } from 'vitest'
import { adviseBeforeDraft } from '../../src/core/advice'
import { analyse, type Analysis, type PlayerPool, type TeamToAnalyse } from '../../src/core/analysis'
import { round, type ComparePlayer } from '../../src/core/compare'
import { ROLES, type Role } from '../../src/core/match'
import type { Game } from '../../src/core/stats'
import type { Trait } from '../../src/core/traits'
import { beside, champions, named, NOW, person, record, strengthOf, value } from './sides'

type Team = Partial<Record<Role, ComparePlayer>>
interface Setting {
  /** The own team, or with `enemies` the first enemy. */
  first: Team
  second?: Team
  enemies?: boolean
  bench?: ComparePlayer[]
  /** Of a champion against another one in the same role, in points. */
  matchups?: [role: Role, own: string, enemy: string, points: number][]
  general?: Record<string, number>
  can?: Partial<Record<Trait, string[]>> | null
  /** Known, and good at nothing. */
  plain?: string[]
}

const teamOf = (own: boolean, team: Team, bench: ComparePlayer[] = []): TeamToAnalyse => ({
  own,
  playing: ROLES.map((role) => ({ role, player: team[role] ?? null, choice: team[role] ? [{ id: team[role].id, name: team[role].name }] : [] })),
  bench: bench.map((player) => ({ role: 'TOP', player })),
})
function traitsBy(can: Partial<Record<Trait, string[]>>, plain: string[]) {
  const traits = new Map<number, Set<Trait>>(plain.map((name) => [named(name).id, new Set<Trait>()]))
  for (const [trait, names] of Object.entries(can)) {
    for (const name of names) traits.set(named(name).id, (traits.get(named(name).id) ?? new Set<Trait>()).add(trait as Trait))
  }
  return traits
}
const known = ({ matchups = [], general = {} }: Setting) => ({
  values: matchups.map(([role, own, enemy, points]) => value(own, enemy, points, 0, role)),
  ...{ strength: strengthOf(general), champions, now: NOW },
})
const run = (setting: Setting): Analysis =>
  analyse({
    ...known(setting),
    teams: [teamOf(!setting.enemies, setting.first), ...(setting.second ? [teamOf(false, setting.second, setting.bench)] : [])],
    traits: setting.can === null ? null : traitsBy(setting.can ?? {}, setting.plain ?? []),
  })

const names = (list: { name: string }[]) => list.map(({ name }) => name)
const poolIn = ({ teams }: Analysis, team: number, role: Role = 'TOP'): PlayerPool => teams[team]!.pool.find((each) => each.role === role)!
const playable = (found: Analysis, name: string, team = 0, role: Role = 'TOP') => poolIn(found, team, role).champions.find(({ champion }) => champion.name === name)!
const edge = ({ edges }: Analysis, role: Role) => edges!.find((each) => each.role === role)!
const brings = (found: Analysis, trait: Trait) => found.brings!.find((each) => each.trait === trait)!
/** Half of the games won, so that nobody plays anything well or badly. */
const half = (champion: string, games: number, role: Role = 'TOP') => record(champion, games, games / 2, role)
/** Five players with one champion each, who win half of their games. */
const five = (prefix: string, played: [top: string, jungle: string, mid: string, bot: string, support: string]): Team =>
  Object.fromEntries(ROLES.map((role, i) => [role, person(`${prefix}${i + 1}`, half(played[i]!, 20, role))]))

describe('one team or two', () => {
  it('@spec SCOUT-025.S3 the first team is the one everything is seen from', () => {
    const [first, second] = [{ TOP: person('A', half('Jax', 20)) }, { TOP: person('X', half('Gnar', 20)) }]
    const matchups: Setting['matchups'] = [['TOP', 'Jax', 'Gnar', 4]]
    const ours = run({ first, second, matchups })
    expect(ours.teams.map(({ own, side }) => [own, side])).toEqual([[true, 'us'], [false, 'them']])
    expect(edge(ours, 'TOP').points).toBeGreaterThan(1)
    // Two enemies: nobody is "we", but the first one still stands first.
    const enemies = run({ first, second, matchups, enemies: true })
    expect(enemies.teams.map(({ own, side }) => [own, side])).toEqual([[false, 'us'], [false, 'them']])
    expect(edge(enemies, 'TOP')).toEqual(edge(ours, 'TOP'))
    const turned = run({ first: second, second: first, matchups, enemies: true })
    expect(edge(turned, 'TOP').points).toBe(-edge(ours, 'TOP').points!)
  })

  it('@spec SCOUT-025.S1 @spec SCOUT-025.S5 one team alone, our own or any other', () => {
    const own = run({ first: { TOP: person('A', half('Jax', 20)) } })
    expect(own).toMatchObject({ teams: [{ own: true, side: 'us', known: true }], edges: null, plans: null })
    expect(own.lanes[0]).toMatchObject({ us: { name: 'A' }, them: null })
    const enemy = run({ first: { TOP: person('X', half('Gnar', 20)) }, enemies: true })
    expect(enemy).toMatchObject({ teams: [{ own: false, side: 'them', known: true }], edges: null, plans: null })
    expect(enemy.lanes[0]).toMatchObject({ us: null, them: { name: 'X' } })
    expect(poolIn(enemy, 0).champions).toHaveLength(1)
    expect(run({ first: {} }).teams[0]).toMatchObject({ known: false, pairs: [] })
  })
})

describe('where to play', () => {
  it('@spec SCOUT-027.S1 less than one point is even, more says who is ahead', () => {
    // Both of them feel the matchup, and it counts once.
    const at = (points: number) => run({ first: { TOP: person('A', half('Jax', 20)) }, second: { TOP: person('X', half('Gnar', 20)) }, matchups: [['TOP', 'Jax', 'Gnar', points]] })
    expect(edge(at(0.9), 'TOP')).toMatchObject({ points: 0.9, word: 'even', best: [{ name: 'Jax' }, { name: 'Gnar' }] })
    expect(edge(at(1), 'TOP')).toMatchObject({ points: 1, word: 'ahead' })
    expect(edge(at(-1), 'TOP')).toMatchObject({ points: -1, word: 'behind' })
  })

  it('@spec SCOUT-027.S1 the number is about the two champions that are named, not about what else is probably taken', () => {
    // Gnar is their best one, but they mostly take Fiora, whom Jax beats.
    const second = { TOP: person('X', [...half('Gnar', 40), ...half('Fiora', 60)]) }
    const found = run({ first: { TOP: person('A', half('Jax', 40)) }, second, matchups: [['TOP', 'Jax', 'Gnar', -4], ['TOP', 'Jax', 'Fiora', 6]] })
    expect(edge(found, 'TOP')).toMatchObject({ points: -4, word: 'behind', best: [{ name: 'Jax' }, { name: 'Gnar' }] })
  })

  it('@spec SCOUT-027.S2 the best lane says play here, the worst one hold on here, from one point on', () => {
    const teams = { first: five('A', ['Jax', 'Vi', 'Ahri', 'Jinx', 'Lulu']), second: five('X', ['Gnar', 'Elise', 'Zed', 'Ashe', 'Leona']) }
    const advice = (general: Record<string, number>) => run({ ...teams, general }).edges!.map(({ advice }) => advice)
    expect(advice({ Jax: 3, Vi: 2, Ahri: 0.5, Jinx: -1, Lulu: -2 })).toEqual(['play', null, null, null, 'hold'])
    expect(advice({ Jax: 0.9, Lulu: -0.9 })).toEqual([null, null, null, null, null])
  })

  it('@spec SCOUT-027.S3 without a known champion on one side there is no number', () => {
    const found = run({ first: { TOP: person('A', half('Jax', 20)), MIDDLE: person('B', half('Ahri', 20, 'MIDDLE')) }, second: { TOP: person('X', half('Gnar', 8)) }, general: { Jax: 5 } })
    expect(edge(found, 'TOP')).toMatchObject({ points: null, word: null, advice: null, best: [{ name: 'Jax' }, null] })
    expect(edge(found, 'MIDDLE')).toMatchObject({ points: null, word: null, advice: null })
  })
})

describe('what a team brings', () => {
  it('@spec SCOUT-028.S1 a quarter of the games in the role is enough', () => {
    const can = { fight: ['Malphite'] }
    const at = (games: number) => brings(run({ first: { TOP: person('A', [...half('Malphite', games), ...half('Jax', 40 - games), ...half('Malphite', 40, 'JUNGLE')]) }, can, plain: ['Jax'] }), 'fight')
    expect(at(10).who).toEqual([[{ id: 'A', name: 'A', role: 'TOP' }]])
    expect(at(8).who).toEqual([[]])
  })

  it('@spec SCOUT-028.S2 games on a champion about which nothing is known do not count at all', () => {
    const games = [...half('Malphite', 10), ...half('Jax', 20), ...half('Zaahen', 40)]
    const setting = { first: { TOP: person('A', games) }, can: { fight: ['Malphite'] } }
    expect(brings(run({ ...setting, plain: ['Jax'] }), 'fight').who[0]).toHaveLength(1)
    expect(brings(run({ ...setting, plain: ['Jax', 'Zaahen'] }), 'fight').who[0]).toHaveLength(0)
    expect(brings(run({ first: { TOP: person('A', half('Zaahen', 40)) }, can: { fight: ['Malphite'] } }), 'fight').who[0]).toHaveLength(0)
  })

  it('@spec SCOUT-028.S3 something follows from two players more, on either side', () => {
    const [first, second] = [five('A', ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Lulu']), five('X', ['Gnar', 'Elise', 'Zed', 'Ashe', 'Leona'])]
    const plain = ['Ahri', 'Jinx', 'Lulu', 'Gnar', 'Zed', 'Ashe']
    const leads = (fight: string[]) => brings(run({ first, second, can: { fight }, plain }), 'fight').leads
    expect(leads(['Malphite', 'Vi'])).toBe(0)
    expect(leads(['Malphite', 'Vi', 'Leona'])).toBeNull()
    expect(leads(['Elise', 'Leona'])).toBe(1)
    expect(brings(run({ first, can: { fight: ['Malphite', 'Vi'] } }), 'fight').leads).toBeNull()
  })

  it('@spec SCOUT-028.S5 @spec SCOUT-026.S7 a team with fewer than three known players is not judged', () => {
    const first = five('A', ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Lulu'])
    const can = { fight: ['Malphite', 'Vi'] }
    const plain = ['Ahri', 'Jinx', 'Lulu', 'Gnar', 'Zed', 'Elise']
    const two = { TOP: person('X', half('Gnar', 20)), MIDDLE: person('Y', half('Zed', 20, 'MIDDLE')), JUNGLE: person('Z', half('Elise', 8, 'JUNGLE')) }
    const found = run({ first, second: two, can, plain })
    expect(found.teams.map(({ enough }) => enough)).toEqual([true, false])
    expect(brings(found, 'fight').leads).toBeNull()
    expect(run({ first: two, can, plain }).alone).toMatchObject({ most: null, nobody: null })
    const three = { ...two, JUNGLE: person('Z', half('Elise', 10, 'JUNGLE')) }
    expect(brings(run({ first, second: three, can, plain }), 'fight').leads).toBe(0)
    expect(run({ first: three, can, plain }).alone!.nobody).toContain('fight')
    // As long as the games are missing, the mastery says it (A-127).
    const loading = { loading: true, mastery: new Map([[named('Gnar').id, 50_000]]) }
    expect(run({ first: { ...two, JUNGLE: person('Z', [], loading) }, can, plain }).teams[0]!.enough).toBe(true)
  })

  it('@spec SCOUT-028.S4 without knowledge about champions only this part and the plan are missing', () => {
    const found = run({ first: five('A', ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Lulu']), second: five('X', ['Gnar', 'Elise', 'Zed', 'Ashe', 'Leona']), can: null, general: { Vi: 3 } })
    expect(found).toMatchObject({ brings: null, plans: { kind: 'unknown' } })
    expect(edge(found, 'JUNGLE')).toMatchObject({ word: 'ahead', advice: 'play' })
    expect(poolIn(found, 0).champions).toHaveLength(1)
    expect(run({ first: five('A', ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Lulu']), can: null }).alone).toMatchObject({ most: null, nobody: null, thin: { length: 5 } })
  })
})

describe('champions they can play', () => {
  const first = { TOP: person('A', [...record('Jax', 40, 24), ...record('Ornn', 20, 10), ...record('Shen', 10, 4), ...record('Kled', 6, 5)]) }
  const second = { TOP: person('X', [...half('Fiora', 40), ...half('Gnar', 30), ...half('Teemo', 4)]) }

  it('@spec SCOUT-029.S1 the value is the one of the draft, before anything is picked', () => {
    const setting: Setting = { first, second, matchups: [['TOP', 'Jax', 'Fiora', -3], ['TOP', 'Ornn', 'Gnar', 5]], general: { Shen: 2 } }
    const lanes = ROLES.map((role) => ({ role, us: role === 'TOP' ? first.TOP : null, them: role === 'TOP' ? second.TOP : null }))
    const [top] = adviseBeforeDraft({ ...known(setting), lanes, damage: new Map() }).picks
    const found = run(setting)
    for (const option of top!.options.filter((each) => each.known)) expect(playable(found, option.champion.name).value).toBe(round(option.value))
    // Alone the matchups are left out.
    const alone = run({ ...setting, second: undefined })
    const { plays, strong } = top!.options.find(({ champion }) => champion.name === 'Ornn')!
    expect(playable(alone, 'Ornn').value).toBe(round(plays + strong))
    expect(playable(alone, 'Ornn').value).toBeLessThan(playable(found, 'Ornn').value!)
  })

  it('@spec SCOUT-029.S2 few games stand last and have no value, unless the mastery speaks for them', () => {
    const found = poolIn(run({ first, second }), 0).champions
    expect(found.map(({ champion }) => champion.name).at(-1)).toBe('Kled')
    expect(found.at(-1)).toMatchObject({ games: 6, value: null, pick: null, reasons: [{ kind: 'few' }] })
    const values = found.slice(0, -1).map((each) => each.value!)
    expect(values).toEqual(values.toSorted((a, b) => b - a))
    const mastery = new Map([[named('Kled').id, 100_000]])
    expect(playable(run({ first: { TOP: { ...first.TOP, mastery } }, second }), 'Kled').value).not.toBeNull()
  })

  it('@spec SCOUT-029.S5 "nothing is safe" is said only when it is known of every champion', () => {
    const setting = { first: { TOP: person('A', [...half('Jax', 20), ...half('Shen', 20), ...half('Ornn', 4)]) }, second: { TOP: person('X', half('Fiora', 40)) } }
    const none = (...matchups: [string, number][]) => poolIn(run({ ...setting, matchups: matchups.map(([own, points]) => ['TOP', own, 'Fiora', points]) }), 0).noneIsSafe
    // Ornn with its few games has no say.
    expect(none(['Jax', -3], ['Shen', -4])).toBe(true)
    expect(none(['Jax', -3])).toBe(false)
    expect(none(['Jax', -3], ['Shen', 1])).toBe(false)
    expect(none()).toBe(false)
  })

  it('@spec SCOUT-029.S3 safe first, pick late, or neither', () => {
    const matchups: Setting['matchups'] = [
      ...([['TOP', 'Jax', 'Fiora', -2], ['TOP', 'Jax', 'Gnar', 3]] as const),
      ...([['TOP', 'Ornn', 'Fiora', -1.9], ['TOP', 'Ornn', 'Gnar', 0], ['TOP', 'Ornn', 'Teemo', -9]] as const),
      ...([['TOP', 'Shen', 'Fiora', 1]] as const),
    ].map((each) => [...each] as [Role, string, string, number])
    const found = run({ first, second, matchups })
    expect(playable(found, 'Jax').pick).toBe('late')
    // Teemo beats it, but is taken in fewer than 10% of the games.
    expect(playable(found, 'Ornn').pick).toBe('first')
    // Nobody knows about Gnar, who could be the one.
    expect(playable(found, 'Shen').pick).toBeNull()
    expect(poolIn(run({ first, matchups }), 0).champions.map(({ pick }) => pick)).toEqual([null, null, null, null])
    expect(poolIn(found, 0).noneIsSafe).toBe(false)
  })

  it('@spec SCOUT-029.S4 at most three reasons, and the champion it loses to is always one of them', () => {
    const found = run({ first, second, matchups: [['TOP', 'Jax', 'Fiora', -3], ['TOP', 'Jax', 'Gnar', 4], ['TOP', 'Ornn', 'Gnar', -1.5]], general: { Jax: 3 } })
    expect(playable(found, 'Jax').reasons).toHaveLength(3)
    expect(playable(found, 'Jax').reasons).toContainEqual({ kind: 'loses', enemies: [named('Fiora')] })
    expect(playable(found, 'Jax').reasons).toContainEqual({ kind: 'good', enemies: [named('Gnar')] })
    expect(playable(found, 'Ornn').reasons).toEqual([{ kind: 'hard', enemies: [named('Gnar')] }])
    expect(playable(found, 'Shen').reasons).toEqual([{ kind: 'playsBadly' }])
    expect(playable(run({ first: { TOP: person('A', half('Jax', 20)) }, second }), 'Jax').reasons).toEqual([{ kind: 'plain' }])
  })

  it('@spec SCOUT-029.S6 the other team is seen from its own side', () => {
    const matchups: Setting['matchups'] = [['TOP', 'Fiora', 'Jax', 4], ['TOP', 'Gnar', 'Jax', -3]]
    const found = run({ first, second, matchups })
    expect(playable(found, 'Fiora', 1).value).toBeGreaterThan(playable(found, 'Gnar', 1).value!)
    expect(playable(found, 'Gnar', 1)).toMatchObject({ pick: 'late', reasons: [{ kind: 'loses', enemies: [{ name: 'Jax' }] }] })
    expect(poolIn(found, 1)).toEqual(poolIn(run({ first: second, second: first, matchups, enemies: true }), 0))
  })
})

describe('pairs that work', () => {
  const together = (champion: string, other: string, games: number, wins: number): [Game[], Game[]] => {
    const played = record(champion, games, wins, 'BOTTOM')
    return [played, beside(played, other, 'UTILITY')]
  }
  it('@spec SCOUT-030.S1 the best six first, where few games are pulled towards one half', () => {
    const all = [together('Jinx', 'Lulu', 30, 20), together('Jinx', 'Leona', 10, 8), together('Ashe', 'Braum', 20, 10), together('Ashe', 'Lulu', 9, 9)]
    const more = ['Zyra', 'Nami', 'Janna', 'Sona'].map((name, i) => together('Vayne', name, 10, 4 - i))
    const both = [...all, ...more]
    const games = [both.flatMap(([a]) => a), both.flatMap(([, b]) => b)] as const
    // A game on opposite sides is none together.
    const [lone, other] = together('Jinx', 'Lulu', 5, 5)
    const first = { BOTTOM: person('A', [...games[0], ...lone]), UTILITY: person('B', [...games[1], ...other.map((game) => ({ ...game, win: false }))]) }
    const { pairs } = run({ first }).teams[0]!
    expect(pairs.map(({ champions }) => names(champions).join(' '))).toEqual(['Jinx Lulu', 'Jinx Leona', 'Ashe Braum', 'Vayne Zyra', 'Vayne Nami', 'Vayne Janna'])
    expect(pairs[0]).toMatchObject({ games: 30, wins: 20, players: [{ name: 'A', role: 'BOTTOM' }, { name: 'B', role: 'UTILITY' }] })
  })

  it('@spec SCOUT-030.S2 no pair with ten games', () => {
    const [a, b] = together('Jinx', 'Lulu', 9, 9)
    expect(run({ first: { BOTTOM: person('A', a), UTILITY: person('B', b) } }).teams[0]!.pairs).toEqual([])
  })
})

describe('how a team wins, from the games of its players', () => {
  const [first, second] = [five('A', ['Malphite', 'Vi', 'Ahri', 'Jinx', 'Leona']), five('X', ['Gnar', 'Elise', 'Zed', 'Ashe', 'Lulu'])]
  const can = { fight: ['Malphite', 'Vi', 'Leona', 'Elise'], front: ['Malphite'], protect: ['Lulu'] }
  /** Known, and nothing of this table. */
  const plain = ['Ahri', 'Jinx', 'Gnar', 'Zed', 'Ashe', 'Fiora', 'Jax']

  it('@spec SCOUT-026.S1 three who start fights and a front line: fight as five, with these numbers', () => {
    expect(run({ first, second, can, plain }).plans).toMatchObject({
      kind: 'plans',
      first: { clear: true, plan: { kind: 'fight' }, reasons: [{ kind: 'fights', mine: 3, theirs: 1 }, { kind: 'can', trait: 'front', who: [{ name: 'A1' }] }, { kind: 'nobody', trait: 'front' }] },
    })
  })

  it('@spec SCOUT-026.S4 with fewer than three known players in a team there is no plan', () => {
    const few = { ...second, MIDDLE: person('X3', half('Zed', 8, 'MIDDLE')), BOTTOM: person('X4', half('Ashe', 8, 'BOTTOM')) }
    expect(run({ first, second: { ...few, UTILITY: person('X5', half('Lulu', 10, 'UTILITY')) }, can, plain }).plans).toMatchObject({ kind: 'plans' })
    expect(run({ first, second: { ...few, UTILITY: person('X5', half('Lulu', 8, 'UTILITY')) }, can, plain }).plans).toEqual({ kind: 'few', teams: [1] })
    expect(run({ first: { TOP: first.TOP! }, second: { TOP: second.TOP! }, can, plain }).plans).toEqual({ kind: 'few', teams: [0, 1] })
    // Two by their games and one by the mastery are enough to say what a team brings, but not for a plan.
    const byMastery = person('X3', half('Zed', 8, 'MIDDLE'), { loading: true, mastery: new Map([[named('Zed').id, 50_000]]) })
    expect(run({ first, second: { TOP: second.TOP!, JUNGLE: second.JUNGLE!, MIDDLE: byMastery }, can, plain }).plans).toEqual({ kind: 'few', teams: [1] })
    // Many games, but on champions nobody knows anything about: "nobody protects" would be a guess.
    expect(run({ first, second, can: { fight: ['Malphite', 'Vi', 'Leona'], front: ['Malphite'] } }).plans).toEqual({ kind: 'few', teams: [1] })
  })

  it('@spec SCOUT-026.S6 somebody with one champion is the plan of the other team', () => {
    const lone = person('X1', [...record('Fiora', 60, 36), ...record('Jax', 15, 7), ...record('Gnar', 4, 4)])
    const { plans } = run({ first, second: { ...second, TOP: lone }, can, plain })
    expect(plans).toMatchObject({
      first: { plan: { kind: 'fight' } },
      second: { kind: 'champion', who: { name: 'X1', role: 'TOP' }, champion: { name: 'Fiora' }, games: 60, wins: 36, next: { champion: { name: 'Jax' }, games: 15, wins: 7 } },
    })
    const only = run({ first, second: { ...second, TOP: person('X1', half('Fiora', 40)) }, can, plain }).plans
    expect(only).toMatchObject({ second: { kind: 'champion', next: null } })
  })

  it('@spec SCOUT-026.S7 one team: what most bring, what nobody brings, and who has few champions', () => {
    const wide = person('A2', [...half('Vi', 20, 'JUNGLE'), ...half('Jax', 10, 'JUNGLE'), ...half('Gnar', 10, 'JUNGLE'), ...half('Zed', 8, 'JUNGLE')])
    const { alone, plans } = run({ first: { ...first, JUNGLE: wide }, can, plain })
    expect(plans).toBeNull()
    expect(alone!.most).toMatchObject([{ trait: 'fight', who: [{ name: 'A1' }, { name: 'A2' }, { name: 'A5' }] }])
    expect(alone!.nobody).toEqual(['catch', 'afar', 'split', 'protect'])
    expect(alone!.thin.map(({ who, known }) => [who.name, known])).toEqual([['A1', 1], ['A3', 1], ['A4', 1], ['A5', 1]])
    // Somebody whose games are still to come is not somebody with few champions.
    const loading = person('A1', [], { loading: true, mastery: new Map([[named('Malphite').id, 50_000]]) })
    expect(run({ first: { TOP: loading }, can, plain }).alone!.thin).toEqual([])
    expect(run({ first, second, can, plain }).alone).toBeNull()
  })
})

describe('the facts of the chosen teams', () => {
  /** Not from the last days, which would be a fact of their own. */
  const old = (champion: string, games: number, role: Role = 'TOP') => record(champion, games, games / 2, role, 16)
  const oneTrick = (name: string, champion: string, games = 40) => person(name, old(champion, games))
  const asked = ({ facts }: Analysis) => facts.map(({ question, facts }) => [question, facts.map(({ kind }) => kind)])

  it('@spec DRAFT-008.S8 every fact stands under its question, and an empty question is left out', () => {
    const second = { TOP: oneTrick('X', 'Gnar'), JUNGLE: person('Y', old('Vi', 12, 'JUNGLE')) }
    const found = run({ first: { TOP: person('A', [...old('Gnar', 20), ...old('Jax', 20)]) }, second })
    expect(asked(found)).toEqual([['ban', ['one', 'shared']], ['surprise', ['unknown']]])
    expect(found.facts.flatMap(({ facts }) => facts.map(({ team }) => team))).toEqual([1, null, 1])
  })

  it('@spec DRAFT-008.S9 the own team alone: what to count on and what to practise', () => {
    const [a, b] = [record('Jinx', 40, 26, 'BOTTOM'), [] as Game[]]
    b.push(...beside(a, 'Lulu', 'UTILITY'))
    const found = run({ first: { BOTTOM: person('A', [...a, ...record('Ashe', 12, 3, 'BOTTOM')]), UTILITY: person('B', b) } })
    expect(asked(found)).toEqual([['count', ['practised']], ['practise', ['lose']]])
  })

  it('@spec DRAFT-008.S8 at most five under each question, the most useful first', () => {
    const second = Object.fromEntries(ROLES.map((role, i) => [role, person(`X${i}`, half('Gnar', 10, role))]))
    const bench = [person('S1', half('Jax', 2)), person('S2', half('Jax', 4))]
    const [surprise] = run({ first: {}, second, bench }).facts
    expect(surprise!.facts).toHaveLength(5)
    expect(surprise!.facts[0]!.players).toMatchObject([{ name: 'S1' }])
  })

  it('@spec DRAFT-008.S8 of two enemies none fills a question alone, however much stands out about the other one', () => {
    const hardly = (name: string): Team => Object.fromEntries(ROLES.map((role, i) => [role, person(`${name}${i}`, half('Gnar', 10, role))]))
    const teamsIn = (first: Team, second: Team, asked: string) => run({ first, second, enemies: true }).facts.find(({ question }) => question === asked)!.facts.map(({ team }) => team)
    expect(teamsIn(hardly('X'), hardly('Y'), 'surprise')).toEqual([0, 0, 0, 1, 1])
    // Five with one champion each, and one: they are about the same question, and the one is not lost behind the five.
    const lone = (name: string): Team => Object.fromEntries(ROLES.map((role, i) => [role, person(`${name}${i}`, old(['Gnar', 'Vi', 'Zed', 'Ashe', 'Lulu'][i]!, 60, role))]))
    const one = { TOP: person('Y', [...old('Jax', 12), ...old('Fiora', 20)]) }
    for (const [first, second, team] of [[lone('X'), one, 1], [one, lone('X'), 0]] as const) {
      const found = teamsIn(first, second, 'ban')
      expect(found).toHaveLength(5)
      expect(found.filter((each) => each === team)).toHaveLength(1)
    }
    // Both play the same five: that is less useful than a champion they cannot do without, and takes no turn from it.
    expect(teamsIn(lone('X'), lone('Y'), 'ban')).toEqual([0, 0, 0, 1, 1])
  })

  it('@spec DRAFT-008.S8 @spec SCOUT-025.S3 two enemies: each one is named, and nobody speaks for us', () => {
    const [first, second] = [{ TOP: oneTrick('X', 'Gnar', 30) }, { TOP: person('Y', [...old('Gnar', 30), ...record('Jax', 20, 12, 'TOP', 16)]) }]
    const found = run({ first, second, enemies: true, matchups: [['TOP', 'Gnar', 'Gnar', 3]] })
    expect(asked(found)).toEqual([['ban', ['one', 'one', 'strong', 'shared']]])
    expect(found.facts[0]!.facts.map(({ team, means, who }) => [team, means, who?.side])).toEqual([[0, 'maybeBan', 'us'], [1, null, 'them'], [1, null, 'them'], [null, null, undefined]])
    // An enemy alone says the same as beside another one.
    expect(run({ first, enemies: true }).facts[0]!.facts[0]).toEqual({ ...found.facts[0]!.facts[0], who: { ...found.facts[0]!.facts[0]!.who, side: 'them' } })
  })
})

it('is there at once for two enemies with 40 champions for each player', () => {
  const pool = Array.from({ length: 170 }, (_, i) => `C${i}`)
  const team = (offset: number) =>
    Object.fromEntries(ROLES.map((role, r) => [role, person(`${offset} ${role}`, pool.slice(offset + r * 17, offset + r * 17 + 40).flatMap((name) => record(name, 15, 7, role)))])) as Team
  const [first, second] = [team(0), team(30)]
  // More numbers than are ever loaded: ten champions of each of five players against every enemy in every role.
  const values = ROLES.flatMap((role) =>
    [...new Set(first[role]!.games.map(({ champion }) => champion.id))].slice(0, 10).flatMap((championId) =>
      ROLES.flatMap((opponentRole) => pool.map((enemy) => ({ ...value('C0', 'C1', 1, 0, role), championId, opponentId: named(enemy).id, opponentRole }))),
    ),
  )
  const input = { ...known({ first }), values, teams: [teamOf(false, first), teamOf(false, second)], traits: traitsBy({ fight: pool.slice(0, 60), front: pool.slice(40, 90), late: pool.slice(80, 120) }, pool) }
  // The fastest of many runs: the others also measure whatever else the computer is doing.
  const times = Array.from({ length: 15 }, () => {
    const start = performance.now()
    analyse(input)
    return performance.now() - start
  })
  expect(values.length).toBeGreaterThan(40_000)
  expect(Math.min(...times)).toBeLessThan(150)
})

it('@spec SCOUT-012.S14 a champion with mastery only has no part in advice, facts, what a team brings or the plan', () => {
  const having = (team: Team, champion: string): Team =>
    Object.fromEntries(Object.entries(team).map(([role, player]) => [role, { ...player, mastery: new Map([[named(champion).id, 900_000]]) }]))
  const [first, second] = [five('A', ['Jax', 'Vi', 'Ahri', 'Jinx', 'Lulu']), five('X', ['Gnar', 'Elise', 'Zed', 'Ashe', 'Leona'])]
  const rest: Omit<Setting, 'first'> = {
    matchups: [['TOP', 'Jax', 'Gnar', 3], ['TOP', 'Jax', 'Malphite', -9], ['TOP', 'Malphite', 'Gnar', 9], ['TOP', 'Jax', 'Sion', -9]],
    general: { Malphite: 5, Sion: 5 },
    can: { fight: ['Malphite', 'Sion', 'Vi', 'Leona'], front: ['Malphite', 'Sion', 'Gnar'], split: ['Jax'], late: ['Jinx'] },
    plain: ['Ahri', 'Lulu', 'Elise', 'Zed', 'Ashe'],
  }
  /** Everything but the lists themselves. */
  const numbersOf = ({ lanes, ...found }: Analysis) => ({ ...found, uses: lanes.map(({ ours, theirs }) => [ours, theirs]) })
  for (const enemies of [false, true]) {
    const without = run({ first, second, enemies, ...rest })
    const found = run({ first: having(first, 'Malphite'), second: having(second, 'Sion'), enemies, ...rest })
    expect(found.lanes.map(({ us, them }) => [us, them].map((player) => names(player!.onlyMastery.map(({ champion }) => champion))))).toEqual(ROLES.map(() => [['Malphite'], ['Sion']]))
    expect(without.plans).toMatchObject({ kind: 'plans' })
    expect(numbersOf(found)).toEqual(numbersOf(without))
  }
  const alone = run({ first: having(first, 'Malphite'), ...rest })
  expect(numbersOf(alone)).toEqual(numbersOf(run({ first, ...rest })))
  expect(alone.lanes[0]!.us!.onlyMastery).toMatchObject([{ champion: { name: 'Malphite' }, mastery: 900_000 }])
})
