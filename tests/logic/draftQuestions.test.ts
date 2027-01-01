// The questions of a draft: what they are asked about, their short answers and the words of the page.
import { beforeAll, describe, expect, it } from 'vitest'
import type { i18n as I18n, TFunction } from 'i18next'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { adviseDraft } from '../../src/core/advice'
import { compareTeams, type ComparePlayer } from '../../src/core/compare'
import { firstPicks, helpAgainst, leftOf, pairsOf, playedTogether, QUESTIONS, thinOf, withHeld, type Question } from '../../src/core/draft'
import type { Entry, Fixture, FixtureGame, Side } from '../../src/core/fixture'
import { laningOf } from '../../src/core/laning'
import { ROLES, type Role } from '../../src/core/match'
import type { ComparisonPage } from '../../src/core/team'
import type { Held } from '../../src/core/types'
import { startI18n, TEXTS } from '../../src/ui/i18n'
import { Advice } from '../../src/ui/matches/Advice'
import { countersOf, foeKey, foesOf, foeToCounter, forNextGame, missingIn, openLanes, withPicks } from '../../src/ui/matches/asked'
import { gameToOpen } from '../../src/ui/matches/MatchList'
import { shortAnswer, subjectOf, titleOf } from '../../src/ui/matches/short'
import { chances, isWholeDate, matchDay, percents } from '../../src/ui/matches/words'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

let i18n: I18n
let t: TFunction
beforeAll(async () => {
  i18n = await startI18n('en')
  t = i18n.t
})

const id = (name: string) => named(name).id
const pick = (side: Side, name: string): Entry => ({ kind: 'pick', side, champion: id(name) })
type Team = Partial<Record<Role, ComparePlayer>>
interface Setting {
  us?: Team
  them?: Team
  log?: Entry[]
  before?: Entry[]
  fearless?: boolean
  matchups?: [role: Role, own: string, enemy: string, points: number][]
  /** What the player of the app does not want. */
  held?: Record<string, Held>
}

/** The second game of a match, as the app core answers it. */
function draftOf({ us = {}, them = {}, log = [], before = [], fearless = true, matchups = [], held: unwanted = {} }: Setting) {
  const held = new Map(Object.entries(unwanted).map(([name, each]) => [id(name), each]))
  const playing = ROLES.map((role) => ({ role, them: them[role] ?? null, us: us[role] ?? null }))
  const known = { values: matchups.map(([role, own, enemy, points]) => value(own, enemy, points, 0, role)), strength: strengthOf({}), champions, now: NOW }
  const game: FixtureGame = { number: 1, first: 'us', result: null, log: before, roles: {}, notes: {} }
  const fixture: Fixture = {
    ...{ id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, lineup: [] },
    ...{ fearless, games: [game, { ...game, number: 2, log }] },
  }
  const advice = adviseDraft({ ...known, fixture, number: 2, lanes: playing, damage: new Map(), ownResults: true, held })
  const gone = new Set([...(fearless ? before : []), ...log].flatMap(({ champion }) => champion ?? []))
  const found = compareTeams({ ...known, lanes: playing.map((lane) => ({ ...lane, choice: { them: [], us: [] } })), gone })
  const page = { ...found, lanes: withHeld(found.lanes, held), pairs: playedTogether(playing), met: [] } as unknown as ComparisonPage
  const foe = foesOf(advice)[0] ?? null
  const subject = subjectOf(page, advice, fixture, 2, { pair: 'bot', foes: {}, foe })
  return { fixture, advice, page, foe, subject, short: (ask: Question) => shortAnswer(t, 'en-GB', ask, subject) }
}

const us: Team = { TOP: person('Ana', [...record('Gnar', 40, 28), ...record('Ornn', 20, 8), ...record('Jax', 20, 8)]) }
const them: Team = { TOP: person('Xeno', [...record('Darius', 30, 15), ...record('Garen', 10, 5)]) }
const matchups: Setting['matchups'] = [['TOP', 'Gnar', 'Darius', 3], ['TOP', 'Ornn', 'Darius', -1], ['TOP', 'Jax', 'Darius', -2], ['TOP', 'Gnar', 'Garen', 3]]

describe('the short answers', () => {
  it('@spec DRAFT-001.S5 the counter is about what they take most likely, and then about their last pick', () => {
    const open = draftOf({ us, them, matchups })
    expect(open.foe).toMatchObject({ champion: { name: 'Darius' }, role: 'TOP' })
    expect(titleOf(t, 'counter', 'bot', open.foe)).toEqual({ title: 'How do we counter Darius?', about: t('draft.about.counter') })
    expect(open.short('counter')).toBe('Gnar, Ana (Top)')
    const picked = draftOf({ us, them, matchups, log: [pick('them', 'Yone'), pick('them', 'Garen')] })
    expect(picked.foe).toEqual({ role: 'TOP', champion: named('Garen'), chance: null })
    expect(titleOf(t, 'counter', 'bot', picked.foe).about).toBe(t('draft.about.counter.picked'))
    expect(foesOf(picked.advice).map(({ champion }) => champion.name).slice(0, 2)).toEqual(['Garen', 'Yone'])
    expect(picked.short('counter')).toBe('Gnar, Ana (Top)')
  })

  it('@spec DRAFT-001.S3 a pick changes all of them, and none names what the advice does not', () => {
    const before = draftOf({ us, them, matchups })
    expect(before.short('first')).toBe('Gnar, Ana (Top)')
    expect(before.advice.picks[0]!.best!.champion.name).toBe('Gnar')
    const after = draftOf({ us, them, matchups, log: [pick('us', 'Gnar')] })
    for (const ask of ['first', 'lose'] as const) expect(after.short(ask), ask).not.toContain('Gnar')
    expect(after.short('counter')).toBe(t('draft.short.picked', { champion: 'Gnar' }))
    const gone = draftOf({ us, them, matchups, before: [pick('them', 'Gnar')] })
    expect(gone.short('first')).toBe(t('draft.short.close'))
    expect(gone.advice.picks[0]!.best).toBeNull()
  })

  it('@spec DRAFT-001.S3 bans below 2 points are not called an answer', () => {
    const even = draftOf({ us, them: { TOP: person('Xeno', [...record('Darius', 20, 10), ...record('Garen', 20, 10)]) } })
    expect(even.short('ban')).toBe(t('advice.ban.none'))
    const clear = draftOf({ us, them: { TOP: person('Xeno', [...record('Darius', 60, 42), ...record('Garen', 20, 6), ...record('Sett', 20, 6)]) } })
    expect(clear.advice.ban[0]!.value).toBeGreaterThan(2)
    expect(clear.short('ban')).toBe('Darius')
  })

  it('@spec DRAFT-001.S4 says what is missing', () => {
    const wait = draftOf({ us, them: { TOP: person('Xeno', [], { loading: true, mastery: new Map([[id('Darius'), 50_000]]) }) } })
    expect(wait.page.lanes.find(({ role }) => role === 'TOP')!.them!.stage).toBe('mastery')
    for (const ask of ['ban', 'first', 'thin'] as const) expect(wait.short(ask), ask).toBe(t('draft.missing.wait'))
    expect(missingIn(draftOf({ us, them: {} }).page, ['us', 'them'])).toBe('them')
    // They were just entered, and nothing of them is loaded yet.
    expect(missingIn({ ...draftOf({ us, them: {} }).page, loading: true }, ['us', 'them'])).toBe('wait')
    expect(draftOf({ us: {}, them }).short('lose')).toBe(t('draft.missing.few'))
    // Every one says something, whatever is known.
    for (const setting of [{}, { us }, { them }, { us, them }]) for (const ask of QUESTIONS) expect(draftOf(setting).short(ask), ask).not.toBe('')
  })

  it('a role they have picked is not thin any more', () => {
    const { page, advice, short } = draftOf({ us, them, log: [pick('them', 'Darius')] })
    expect(openLanes(page, advice).lanes.map(({ role }) => role)).not.toContain('TOP')
    expect(short('thin')).not.toContain('Xeno')
  })

  it('a pair stands against what they have picked', () => {
    const { page, advice } = draftOf({ us, them, log: [pick('them', 'Garen'), pick('us', 'Ornn')] })
    const top = withPicks(page, advice).lanes.find(({ role }) => role === 'TOP')!
    expect(top.theirs.map(({ champion, gone }) => [champion.name, gone])).toEqual([['Garen', false]])
    expect(top.ours.map(({ champion, gone }) => [champion.name, gone])).toEqual([['Ornn', false]])
    // Also somebody nobody has seen them play.
    const surprise = draftOf({ us, them, log: [pick('them', 'Teemo')] })
    const lane = withPicks(surprise.page, surprise.advice).lanes.find(({ role }) => role === surprise.foe!.role)!
    expect(lane.theirs.map(({ champion }) => champion.name)).toEqual(['Teemo'])
  })

  it('@spec DRAFT-007.S1 the next game loses the picks of this one and not its bans, and nothing without fearless', () => {
    const log: Entry[] = [pick('them', 'Darius'), { kind: 'ban', side: 'us', champion: id('Garen') }]
    const left = (fearless: boolean) => {
      const { page, fixture } = draftOf({ us, them, log, before: [pick('us', 'Ornn')], fearless })
      const { ours, theirs } = forNextGame(page, fixture, 2).lanes.find(({ role }) => role === 'TOP')!
      return [...ours, ...theirs].filter(({ gone }) => !gone).map(({ champion }) => champion.name).toSorted()
    }
    expect(left(true)).toEqual(['Garen', 'Gnar', 'Jax'])
    expect(left(false)).toEqual(['Darius', 'Garen', 'Gnar', 'Jax', 'Ornn'])
  })
})

describe('champions the player of the app does not want', () => {
  const mine: Team = { TOP: person('Ana', [...record('Gnar', 40, 28), ...record('Ornn', 30, 21), ...record('Jax', 20, 6)], { me: true }) }
  const setting: Setting = { us: mine, them, matchups: [['TOP', 'Gnar', 'Darius', 5], ['TOP', 'Ornn', 'Darius', 4], ['TOP', 'Jax', 'Darius', -2]] }
  const listed = (rows: { champion: { name: string }; held?: Held }[]) => rows.map(({ champion, held }) => (held ? `${champion.name} ${held}` : champion.name))

  it('@spec DRAFT-022.S1 no short answer names it, and every list has it at the end with its status', () => {
    const before = draftOf(setting)
    expect(before.short('counter')).toBe('Gnar, Ana (Top)')
    expect(before.short('first')).toBe('Gnar, Ana (Top)')
    expect(before.short('lose')).toContain('Gnar')
    const after = draftOf({ ...setting, held: { Gnar: 'bad' } })
    expect(after.short('counter')).toBe('Ornn, Ana (Top)')
    expect(after.short('first')).toBe('Ornn, Ana (Top)')
    for (const ask of QUESTIONS) expect(after.short(ask), ask).not.toContain('Gnar')
    expect(listed(countersOf(after.page, after.advice, after.foe!))).toEqual(['Ornn', 'Jax', 'Gnar bad'])
    expect(listed(firstPicks(after.advice, after.page))).toEqual(['Ornn', 'Jax', 'Gnar bad'])
    // Also against somebody who has picked, whose numbers come from the advice.
    const picked = draftOf({ ...setting, held: { Gnar: 'parked' }, log: [pick('them', 'Darius')] })
    expect(listed(countersOf(picked.page, picked.advice, picked.foe!))).toEqual(['Ornn', 'Jax', 'Gnar parked'])
    expect(picked.short('counter')).toBe('Ornn, Ana (Top)')
  })

  it('@spec DRAFT-022.S1 what is left counts without it, and shows it apart', () => {
    const { page, short } = draftOf({ ...setting, held: { Gnar: 'bad' } })
    const top = leftOf(page).find(({ role }) => role === 'TOP')!.us!
    expect(top.champions.map(({ name }) => name)).toEqual(['Ornn', 'Jax'])
    expect(listed(top.held!)).toEqual(['Gnar bad'])
    expect(short('left')).toBe(t('draft.short.left', { name: 'Ana', n: '2' }))
  })

  it('@spec DRAFT-022.S1 it answers nothing of theirs, so what only it is good against is a gap', () => {
    const answered = (held?: Setting['held'], log?: Entry[]) => {
      const { page, advice } = draftOf({ ...setting, matchups: [['TOP', 'Gnar', 'Darius', 5], ['TOP', 'Ornn', 'Darius', -1], ['TOP', 'Ornn', 'Garen', 3]], held, log })
      return thinOf(withPicks(page, advice)).find(({ role }) => role === 'TOP')!.answered
    }
    // Darius is three quarters of their games, Garen the rest.
    expect(answered()).toBe(1)
    for (const held of ['bad', 'parked'] as const) expect(answered({ Gnar: held }), held).toBe(0.25)
    // Not "unknown": it is known that nothing else is good.
    expect(answered({ Gnar: 'bad', Ornn: 'bad', Jax: 'bad' })).toBe(0)
    // Once it is picked, it answers nobody any more, wanted or not. spec: DRAFT-022.S4
    const log = [pick('us', 'Gnar')]
    expect(answered({ Gnar: 'bad' }, log)).toBe(answered(undefined, log))
  })

  it('@spec DRAFT-022.S1 which answers are close to the best one is counted without it', () => {
    const close: Setting = { ...setting, matchups: [['TOP', 'Gnar', 'Darius', 5], ['TOP', 'Ornn', 'Darius', 3.6], ['TOP', 'Jax', 'Darius', 10]] }
    const answers = (held?: Setting['held']) =>
      draftOf({ ...close, held }).page.lanes[0]!.theirs.find(({ champion }) => champion.name === 'Darius')!.answers.map(({ champion, total, tie, held }) => [champion.name, total, tie, held])
    expect(answers()).toEqual([['Jax', 68, false, undefined], ['Gnar', 67.6, true, undefined], ['Ornn', 65.8, false, undefined]])
    expect(answers({ Jax: 'bad' })).toEqual([['Jax', 68, false, 'bad'], ['Gnar', 67.6, false, undefined], ['Ornn', 65.8, true, undefined]])
  })

  it('@spec DRAFT-022.S1 DRAFT-022.S3 a pair with it stands at the end, one with the same champion of another player does not', () => {
    const lane: Setting = {
      us: {
        BOTTOM: person('Bo', [...record('Jinx', 20, 16, 'BOTTOM'), ...record('Vayne', 20, 10, 'BOTTOM')], { me: true }),
        UTILITY: person('Cy', [...record('Leona', 20, 12, 'UTILITY'), ...record('Jinx', 20, 11, 'UTILITY')]),
      },
      them: { BOTTOM: person('Xa', record('Jhin', 20, 10, 'BOTTOM')), UTILITY: person('Yo', record('Pyke', 20, 10, 'UTILITY')) },
      matchups: [['BOTTOM', 'Jinx', 'Jhin', 2], ['BOTTOM', 'Vayne', 'Jhin', 1], ['UTILITY', 'Leona', 'Pyke', 1], ['UTILITY', 'Jinx', 'Pyke', -1]],
    }
    const rows = ({ page }: ReturnType<typeof draftOf>) => pairsOf(page, 'bot', {}).rows.map(({ champions: [a, b], held, tie }) => [a.name, b.name, held, tie])
    expect(draftOf(lane).short('pair')).toBe('Jinx + Leona')
    const after = draftOf({ ...lane, held: { Jinx: 'bad' } })
    expect(rows(after).map((row) => row.slice(0, 3))).toEqual([['Vayne', 'Leona', undefined], ['Vayne', 'Jinx', undefined], ['Jinx', 'Leona', 'bad']])
    expect(rows(after).at(-1)!.at(3)).toBe(false)
    expect(after.short('pair')).toBe('Vayne + Leona')
  })

  it('@spec DRAFT-022.S1 a good record against one of theirs is at the end too', () => {
    const { page } = draftOf({ ...setting, held: { Gnar: 'bad' } })
    const met = ['Gnar', 'Ornn'].map((name, i) => ({ role: 'TOP' as const, player: 'Ana', champion: named(name), foe: 1, games: 10, wins: 9 - i }))
    expect(listed(helpAgainst({ ...page, met }, 'MIDDLE', 1))).toEqual(['Ornn', 'Gnar bad'])
  })

  it('@spec DRAFT-022.S1 with nothing else left, it says why nobody is named', () => {
    const only = draftOf({ ...setting, held: { Gnar: 'bad', Ornn: 'parked', Jax: 'bad' } })
    for (const ask of ['counter', 'first'] as const) expect(only.short(ask), ask).toBe(t('advice.missing.held'))
    expect(countersOf(only.page, only.advice, only.foe!)).toHaveLength(3)
  })

  it('@spec DRAFT-022.S4 once it is picked, it is one like any other', () => {
    const log = [pick('us', 'Gnar'), pick('them', 'Darius')]
    const [before, after] = [draftOf({ ...setting, log }), draftOf({ ...setting, log, held: { Gnar: 'bad' } })]
    const top = withPicks(after.page, after.advice).lanes.find(({ role }) => role === 'TOP')!
    expect(listed(top.ours)).toEqual(['Gnar'])
    for (const ask of QUESTIONS) expect(after.short(ask), ask).toBe(before.short(ask))
  })
})

describe('what is chosen and what is certain', () => {
  it('@spec DRAFT-001.S5 a champion chosen to counter counts until their next pick', () => {
    const open = foesOf(draftOf({ us, them, matchups, log: [pick('them', 'Yone')] }).advice)
    const garen = open.find(({ champion }) => champion.name === 'Garen')!
    const chosen = { key: foeKey(garen), picked: [id('Yone')] }
    expect(foeToCounter(open, null)!.champion.name).toBe('Yone')
    expect(foeToCounter(open, chosen)!.champion.name).toBe('Garen')
    // Our own entries and a pick that is taken back leave it.
    expect(foeToCounter(foesOf(draftOf({ us, them, matchups }).advice), chosen)!.champion.name).toBe('Garen')
    const next = foesOf(draftOf({ us, them, matchups, log: [pick('them', 'Yone'), pick('them', 'Teemo')] }).advice)
    expect(foeToCounter(next, chosen)!.champion.name).toBe('Teemo')
    expect(foeToCounter([], chosen)).toBeNull()
  })

  it('@spec DRAFT-001.S6 the counter names nobody without a public number, or when two are equal as they are shown', () => {
    expect(draftOf({ us, them }).short('counter')).toBe(t('draft.short.noNumbers'))
    const twins: Team = { TOP: person('Ana', [...record('Gnar', 20, 14), ...record('Jax', 20, 14), ...record('Ornn', 20, 2)]) }
    const same: Setting['matchups'] = [['TOP', 'Gnar', 'Darius', 3], ['TOP', 'Jax', 'Darius', 3], ['TOP', 'Ornn', 'Darius', 0]]
    const equal = draftOf({ us: twins, them, matchups: same })
    expect(equal.advice.picks[0]!.best).not.toBeNull()
    expect(equal.short('counter')).toBe(t('draft.short.equal'))
    expect(draftOf({ us, them, matchups }).short('counter')).toBe('Gnar, Ana (Top)')
  })

  it('@spec DRAFT-001.S3 DRAFT-001.S6 the counter is not more certain than the advice above it', () => {
    const even: Team = { TOP: person('Ana', [...record('Gnar', 20, 10), ...record('Ornn', 20, 10)]) }
    const { advice, short } = draftOf({ us: even, them, matchups: [['TOP', 'Gnar', 'Darius', 1], ['TOP', 'Ornn', 'Darius', 0.5]] })
    expect(advice.picks[0]!.best).toBeNull()
    expect(short('counter')).toBe(t('draft.short.close'))
    const hard = draftOf({ us: even, them, matchups: [['TOP', 'Gnar', 'Darius', -5], ['TOP', 'Ornn', 'Darius', -5]] })
    expect(hard.short('counter')).toBe(t('draft.short.hard.several'))
  })

  it('@spec DRAFT-001.S6 the pair names nobody without public numbers, or when two are equal as they are shown', () => {
    const lane = (more: ReturnType<typeof record> = []): Setting => ({
      us: { BOTTOM: person('Bo', [...record('Jinx', 20, 12, 'BOTTOM'), ...more]), UTILITY: person('Cy', record('Leona', 20, 12, 'UTILITY')) },
      them: { BOTTOM: person('Xa', record('Jhin', 20, 10, 'BOTTOM')), UTILITY: person('Yo', record('Pyke', 20, 10, 'UTILITY')) },
    })
    expect(draftOf(lane()).short('pair')).toBe(t('draft.short.noNumbers'))
    const known: Setting['matchups'] = [['BOTTOM', 'Jinx', 'Jhin', 2], ['BOTTOM', 'Vayne', 'Jhin', 2], ['UTILITY', 'Leona', 'Pyke', 1]]
    expect(draftOf({ ...lane(), matchups: known }).short('pair')).toBe('Jinx + Leona')
    expect(draftOf({ ...lane(record('Vayne', 20, 12, 'BOTTOM')), matchups: known }).short('pair')).toBe(t('draft.short.equal'))
  })
})

describe('the advice', () => {
  /** What the page shows, as plain text. */
  const shown = ({ advice, page, fixture }: ReturnType<typeof draftOf>, kind: 'pick' | 'ban') => {
    const props = { advice, page: { fixture, number: 2, advice, comparison: page, own: { id: 'o', name: 'O' }, plans: null, strongPatch: null, ownLabels: [], lanes: { sums: [], labels: new Map(), counting: false }, win: null }, fixture, turn: { kind, side: 'us' as const, number: 1 }, game: fixture.games.at(-1)!, patch: null, onBlind: () => {}, attempt: '', locale: 'en-GB', onPage: () => {}, laning: laningOf([], new Map()), picks: { us: {}, them: {} } }
    const html = renderToStaticMarkup(createElement(I18nextProvider, { i18n, children: createElement(Advice, props) }))
    const plain = (part: string) => part.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
    const [, large = ''] = /<section class="large[^>]*>(.*?)<\/section>/s.exec(html) ?? []
    const lists = [...html.matchAll(/<section class="advice"[^>]*>(.*?)<\/section>/gs)].map(([, list]) => plain(list!))
    return { large: plain(large), lists }
  }

  it('@spec DRAFT-012 DRAFT-013.S3 the large one is not more certain than its row', () => {
    const near: Team = { TOP: person('Ana', [...record('Gnar', 40, 28), ...record('Jax', 40, 27), ...record('Ornn', 40, 10)]) }
    const both = draftOf({ us: near, them })
    expect(both.advice.picks[0]).toMatchObject({ best: { champion: { name: 'Gnar' } }, noNumbers: true })
    const { large, lists } = shown(both, 'pick')
    for (const text of [t('advice.asGood', { names: 'Jax' }), t('advice.noNumbers')]) {
      expect(lists[0]).toContain(text)
      expect(large).toContain(text)
    }
    const sure = shown(draftOf({ us, them, matchups }), 'pick').large
    expect(sure).toContain('Gnar')
    expect(sure).not.toContain(t('advice.noNumbers'))
  })

  it('@spec DRAFT-013.S3 without a known champion it says that too little is known, and not that nothing stands out', () => {
    const unknown = { us: { TOP: person('Ana', record('Gnar', 4, 3)) }, them }
    expect(shown(draftOf(unknown), 'pick').large).toContain(t('advice.pick.unknown'))
    expect(shown(draftOf({ us: {}, them }), 'pick').large).toContain(t('advice.pick.unknown'))
    const even: Team = { TOP: person('Ana', [...record('Gnar', 20, 10), ...record('Ornn', 20, 10)]) }
    expect(shown(draftOf({ us: even, them }), 'pick').large).toContain(t('advice.pick.none'))
  })

  it('@spec DRAFT-022.S1 the row of the role names the next one, or says why there is none', () => {
    const player = (...games: ReturnType<typeof record>[]): Team => ({ TOP: person('Ana', games.flat(), { me: true }) })
    const two = player(record('Gnar', 40, 28), record('Ornn', 30, 21))
    expect(shown(draftOf({ us: two, them }), 'pick').lists[0]).toContain('Gnar')
    const next = shown(draftOf({ us: two, them, held: { Gnar: 'bad' } }), 'pick')
    expect(next.lists[0]).toContain('Ornn')
    expect(next.large + next.lists.join()).not.toContain('Gnar')
    const only = shown(draftOf({ us: player(record('Gnar', 40, 28)), them, held: { Gnar: 'bad' } }), 'pick')
    expect(only.lists[0]).toContain(t('advice.missing.held').replaceAll('"', '&quot;'))
    expect(only.large + only.lists.join()).not.toContain('Gnar')
  })

  it('@spec DRAFT-014 a ban below 2 points costs them a little, also when another one costs them much', () => {
    const draft = draftOf({ us, them })
    const row = (name: string, value: number) => ({ ...{ champion: named(name), role: 'TOP' as const, player: { id: 'x', name: 'Xeno' }, games: 20, wins: 10, chance: 0.3, value, planB: null, kinds: [] } })
    const withBans = (...ban: ReturnType<typeof row>[]) => shown({ ...draft, advice: { ...draft.advice, ban } }, 'ban')
    const mixed = withBans(row('Darius', 5), row('Garen', 1.96), row('Sett', 1.9), row('Teemo', 1))
    expect(mixed.large).toContain('Darius')
    expect(mixed.lists).toHaveLength(2)
    expect(mixed.lists[0]).toMatch(new RegExp(`^ ?${t('advice.ban.more')}.*Garen`))
    expect(mixed.lists[0]).not.toMatch(/Sett|Teemo/)
    expect(mixed.lists[1]).toMatch(new RegExp(`^ ?${t('advice.ban.little')}.*Sett.*Teemo`))
    const little = withBans(row('Sett', 1.9))
    expect(little.large).toContain(t('advice.ban.none'))
    expect(little.lists).toHaveLength(1)
  })
})

describe('the words of the page', () => {
  it('@spec MATCH-008 a date is taken only when its year is typed to the end', () => {
    expect(['2027-01-16', '2026-12-28'].map(isWholeDate)).toEqual([true, true])
    expect(['', '0002-01-16', '0020-01-16', '0202-01-16'].map(isWholeDate)).toEqual([false, false, false, false])
  })

  it('@spec DRAFT-015.S1 what they probably take and "something else" are 100% together', () => {
    const { advice } = draftOf({ us, them })
    const { named: list, rest } = chances(t, 'en-GB', advice.places.them[0]!.likely, 1)
    expect(list.map(({ champion }) => champion.name)).toEqual(['Darius'])
    expect([...list.map(({ share }) => share), rest].reduce((sum, share) => sum + parseInt(share), 0)).toBe(100)
    expect(percents(t, 'en-GB', [1 / 3, 1 / 3, 1 / 3]).map((share) => parseInt(share)).toSorted()).toEqual([33, 33, 34])
  })

  it('the day of a match has its weekday, and the year only when it is more than half a year away', () => {
    const now = new Date(2027, 0, 3).getTime()
    expect(matchDay('en', '2027-01-16', now)).toBe('Sat 16 Jan')
    expect(matchDay('en', '2026-12-28', now)).toBe('Mon 28 Dec')
    expect(matchDay('en', '2026-05-04', now)).toBe('Mon 4 May 2026')
    expect(matchDay('de', '2027-01-16', now)).toMatch(/^Sa\.? 16\.? Jan\.?$/)
  })

  it('@spec MATCH-006.S2 a match opens at the first game without a result, or the last one', () => {
    const games = (...results: FixtureGame['result'][]) => ({ games: results.map((result, i) => ({ number: i + 1, first: 'us' as const, result, log: [], roles: {}, notes: {} })) })
    expect(gameToOpen(games('won', null, null))).toBe(2)
    expect(gameToOpen(games('won', 'lost', 'won'))).toBe(3)
    expect(gameToOpen(games(null))).toBe(1)
  })

  it('@spec NFR-INTL-001 every text key of the matches that is put together while running exists', () => {
    const sides = ['us', 'them']
    const reasons = ['noOwn', 'noTeam', 'wait', 'them', 'few', 'pair']
    const both = (...keys: string[]) => keys.flatMap((key) => [key, `${key}.meaning`])
    const keys = [
      ...['team', 'date', 'gone', 'failed'].map((problem) => `matches.problem.${problem}`),
      ...['alpine', 'prime'].map((league) => `match.league.${league}`),
      ...['won', 'lost', 'toCome', 'running', 'open'].map((state) => `match.state.${state}`),
      ...['won', 'lost'].flatMap((result) => [`match.game.${result}`, `match.result.${result}`, `match.result.said.${result}`]),
      ...sides.flatMap((side) => ['first', 'turn.ban', 'turn.pick', 'then.ban', 'then.pick', 'champions', 'bans', 'picks', 'who'].map((area) => `match.${area}.${side}`)),
      ...['physical', 'magic'].map((kind) => `match.damage.${kind}`),
      ...QUESTIONS.flatMap((ask) => (ask === 'pair' ? ['bot', 'mid', 'top'].map((id) => `pair.${id}`) : [ask])).flatMap((ask) => [`draft.ask.${ask}`, `draft.about.${ask}`]),
      ...reasons.flatMap((reason) => [`draft.missing.${reason}`, `draft.missing.${reason}.text`]),
      ...both(...['own', 'lane', 'together', 'total'].map((column) => `draft.pair.${column}`), ...['own', 'matchup', 'total'].map((column) => `draft.counter.${column}`)),
      ...['bot', 'mid', 'top'].map((id) => `draft.pair.${id}`),
    ]
    for (const files of [TEXTS.en, TEXTS.de]) {
      const texts = Object.assign({}, ...files) as Record<string, string>
      expect(keys.filter((key) => !(key in texts))).toEqual([])
    }
  })
})
