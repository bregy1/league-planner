import { expect, it } from 'vitest'
import type { ChampionUse, LanePlayer } from '../../src/core/team'
import { isMarked } from '../../src/ui/comparison/marks'
import { keyOf, makesRoom, opened, opensPlayer, withoutTab, withTab } from '../../src/ui/comparison/openPlayers'
import { rowsOf } from '../../src/ui/comparison/rows'
import { sortUses } from '../../src/ui/comparison/sortUses'
import { FIRST_TEAM_VIEW, isChat, isGame, MARKED, profileOf, strengthsOf, type Marked, type Order, type OpenChat, type OpenGame, type OpenPage, type OpenPlayer, type TabView, type TeamView } from '../../src/ui/teams'

const player = (name: string, champion: number | null = null, team = 'owls'): OpenPlayer => ({ team, player: name, name, role: 'TOP', side: 'them', champion })
const [first, second, third] = ['Granitkopf', 'Lawine', 'Quarz'].map((name) => player(name)) as [OpenPlayer, OpenPlayer, OpenPlayer]
const nameOf = (open: OpenPage) => (isGame(open) ? open.id : isChat(open) ? keyOf(open) : open.name)
const names = ({ tabs }: TabView) => tabs.map(nameOf)
const game = (id: string, more: Partial<OpenGame> = {}): OpenGame => ({ id, list: [], of: null, from: null, nr: Number(id), ...more })

it('@spec SCOUT-023.S1 SCOUT-023.S3 a click opens the player in a tab and shows it, or the tab they have already', () => {
  expect(opened(FIRST_TEAM_VIEW, first)).toMatchObject({ tabs: [first], tab: 0 })
  const view = withTab(withTab(FIRST_TEAM_VIEW, first), second)
  expect(opened(view, player('Lawine', 62))).toMatchObject({ tab: 1, tabs: [first, { name: 'Lawine', champion: 62 }] })
  // The same player of theirs in another enemy team is another page.
  expect(opened(view, player('Lawine', null, 'foxes'))).toMatchObject({ tab: 2, tabs: [first, second, { team: 'foxes' }] })
})

it('@spec SCOUT-023.S3 with Ctrl a tab opens behind the page, never twice', () => {
  const view = withTab(withTab(FIRST_TEAM_VIEW, first), player('Granitkopf', 122))
  expect(names(view)).toEqual(['Granitkopf'])
  expect(view).toMatchObject({ tab: null, tabs: [{ champion: 122 }] })
})

it('@spec SCOUT-050.S5 SCOUT-037.S8 the strengths of a player who has a tab open in it, in the role of the team, with the ticks that are there', () => {
  const there = { ...profileOf('7', 'Lawine'), off: ['b'], filters: { period: 'days30' as const, queue: 'solo' as const, role: null }, champion: { champion: { id: 62, name: 'Wukong' }, filters: { period: 'all' as const, queue: null, role: null }, top: 0 } }
  const view: TeamView = { ...FIRST_TEAM_VIEW, tabs: [first, there] }
  expect(opened(view, strengthsOf('7', 'Lawine', 'TOP'))).toMatchObject({ tab: 1, tabs: [first, { off: ['b'], view: 'strengths', champion: null, filters: { period: 'days30', queue: 'solo', role: 'TOP' } }] })
  // The card of the player only shows the tab as it is.
  expect(opened(view, profileOf('7', 'Lawine')).tabs[1]).toBe(there)
  expect(opened(FIRST_TEAM_VIEW, strengthsOf('7', 'Lawine', 'TOP')).tabs).toMatchObject([{ view: 'strengths', filters: { period: 'season', queue: null, role: 'TOP' } }])
})

it('@spec SCOUT-023.S9 the page and four players: one more takes the place of the one opened last', () => {
  const ten = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'].map((name) => player(name))
  const view = ten.slice(0, 4).reduce(opened, FIRST_TEAM_VIEW)
  expect(names(view)).toEqual(['One', 'Two', 'Three', 'Four'])
  expect(makesRoom(view, player('Two'))).toBeUndefined()
  expect(names(opened(view, player('Two')))).toEqual(['One', 'Two', 'Three', 'Four'])
  expect(makesRoom(view, player('Five'))).toMatchObject({ name: 'Four' })
  expect(opened(view, player('Five'))).toMatchObject({ tab: 3 })
  const after = ten.reduce(opened, FIRST_TEAM_VIEW)
  expect(names(after)).toEqual(['One', 'Two', 'Three', 'Ten'])
  expect(after.tab).toBe(3)
  expect(names(withTab(after, player('Four')))).toEqual(['One', 'Two', 'Three', 'Four'])
})

it('@spec GAME-001.S9 a game has one tab for each player it is looked at for, also after "Older"', () => {
  const view = opened(opened<TabView>({ tabs: [], tab: null }, game('1')), game('2'))
  expect(view).toMatchObject({ tab: 1, tabs: [{ nr: 1 }, { nr: 2 }] })
  expect(opened(view, game('1', { nr: 9 }))).toMatchObject({ tab: 0, tabs: [{ nr: 1 }, { nr: 2 }] })
  expect(opened(view, game('1', { nr: 9, of: { player: '7', name: 'Lawine', off: [] } })).tabs).toHaveLength(3)
  // Both tabs have come to the same game.
  const both: TabView = { tabs: [game('1'), game('1', { nr: 2 })], tab: 0 }
  expect(withoutTab(both, 1)).toMatchObject({ tabs: [{ nr: 1 }], tab: 0 })
})

it('@spec GAME-001.S2 SCOUT-023.S9 a game never takes the place of the profile it was clicked on, and leads back there', () => {
  const profile = profileOf('7', 'Lawine')
  const view: TabView = { tabs: [first, second, third, profile], tab: 3 }
  const from = keyOf(profile)
  expect(makesRoom(view, game('1', { from }))).toBe(third)
  const next = opened(view, game('1', { from }))
  expect(names(next)).toEqual(['Granitkopf', 'Lawine', 'Lawine', '1'])
  expect(next.tab).toBe(3)
  expect(withoutTab(next, 3)).toMatchObject({ tab: 2, tabs: [first, second, profile] })
  // Behind the page the profile stays in front, one place further to the left.
  expect(withTab(view, game('1', { from })).tab).toBe(2)
  // The profile was closed before.
  expect(withoutTab(withoutTab(next, 2), 2).tab).toBeNull()
})

it('@spec SCOUT-023.S3 a closed tab leaves the others open, and the page itself takes its place', () => {
  const view: TeamView = { ...FIRST_TEAM_VIEW, tabs: [first, second, third], tab: 1 }
  expect(withoutTab(view, 1)).toMatchObject({ tabs: [first, third], tab: null })
  expect(withoutTab(view, 0)).toMatchObject({ tabs: [second, third], tab: 0 })
  expect(withoutTab(view, 2)).toMatchObject({ tabs: [first, second], tab: 1 })
  expect(withoutTab({ ...view, tab: null }, 0)).toMatchObject({ tabs: [second, third], tab: null })
})

it('@spec SCOUT-023.S3 Ctrl, Cmd and the middle button open behind the page, the right button nothing', () => {
  const asked: boolean[] = []
  const { onClick, onAuxClick } = opensPlayer((behind) => asked.push(behind))
  const event = (change: object) => ({ ctrlKey: false, metaKey: false, button: 0, ...change }) as Parameters<typeof onClick>[0]
  onClick(event({}))
  onClick(event({ ctrlKey: true }))
  onClick(event({ metaKey: true }))
  onAuxClick(event({ button: 1 }))
  onAuxClick(event({ button: 2 }))
  expect(asked).toEqual([false, true, true, true])
})

const use = (name: string, change: Partial<ChampionUse> = {}): ChampionUse => ({
  ...{ champion: { id: name.length, name }, games: 10, wins: 5, share: 0.1, winRate: 50, mastery: 50_000, last14Days: 0, lastPlayedAt: null },
  ...{ few: false, both: null, isNew: false, oneTrick: false, gone: false, estimate: 50, plays: 0 },
  ...change,
})

it('@spec SCOUT-012.S10 SCOUT-012.S11 what the filters show: 40 games, 200,000 mastery points, one-tricks and what both play', () => {
  const kept = (change: Partial<ChampionUse>) => MARKED.filter((mark) => isMarked(use('Darius', change), mark))
  expect(kept({ games: 39, mastery: 199_999 })).toEqual(['all'])
  expect(kept({ games: 40, mastery: 200_000 })).toEqual(['all', 'many', 'mastery'])
  expect(kept({ oneTrick: true, mastery: null })).toEqual(['all', 'oneTrick'])
  expect(kept({ both: 'some' })).toEqual(['all', 'both'])
})

it('@spec SCOUT-012.S19 what both teams really play stands first, then paler what one of them has hardly played', () => {
  const uses = [use('Darius', { both: 'some' }), use('Aatrox', { both: 'sure' }), use('Yasuo'), use('Ezreal', { both: 'sure', mastery: 90_000 })]
  const more = { onlyMastery: [{ champion: { id: 1, name: 'Ahri' }, mastery: 80_000, both: 'some' }], elsewhere: [{ champion: { id: 2, name: 'Jax' }, mastery: null, games: 12, role: 'MIDDLE', both: 'sure' }] } as unknown as LanePlayer
  const shown = (marked: Marked, order: Order) => rowsOf(uses, more, marked, order).map(({ champion, pale }) => (pale ? `(${champion.name})` : champion.name))
  expect(shown('both', 'games')).toEqual(['Aatrox', 'Ezreal', 'Jax', '(Darius)'])
  expect(shown('both', 'mastery')).toEqual(['Ezreal', 'Aatrox', 'Jax', '(Darius)'])
  // Without the filter nothing is paler, and no champion of another role is there.
  expect(shown('all', 'games')).toEqual(['Darius', 'Aatrox', 'Yasuo', 'Ezreal', 'Ahri'])
})

it('@spec SCOUT-023.S4 the champions of a player by every column, with unknown numbers at the end', () => {
  const uses = [use('Darius', { games: 20, plays: 1 }), use('Aatrox', { games: 12, plays: null }), use('Yasuo', { games: 12, plays: 3 })]
  const sorted = (...[column, descending]: [Parameters<typeof sortUses>[1]['column'], boolean]) => sortUses(uses, { column, descending }).map(({ champion }) => champion.name)
  expect(sorted('games', true)).toEqual(['Darius', 'Aatrox', 'Yasuo'])
  expect(sorted('games', false)).toEqual(['Aatrox', 'Yasuo', 'Darius'])
  expect(sorted('plays', true)).toEqual(['Yasuo', 'Darius', 'Aatrox'])
  expect(sorted('plays', false)).toEqual(['Darius', 'Yasuo', 'Aatrox'])
  expect(sorted('name', false)).toEqual(['Aatrox', 'Darius', 'Yasuo'])
})

it('@spec SCOUT-023.S8 SCOUT-037.S8 a profile and the page of the same person have a tab each, and the profile keeps its ticks', () => {
  const profile = profileOf('Granitkopf', 'Granitkopf')
  const view = withTab(withTab(FIRST_TEAM_VIEW, first), profile)
  expect(view.tabs).toEqual([first, profile])
  const kept: TeamView = { ...view, tabs: [first, { ...profile, off: ['second account'] }] }
  expect(opened(kept, profileOf('Granitkopf', 'Granitkopf'))).toMatchObject({ tab: 1, tabs: [first, { off: ['second account'] }] })
})

it('@spec ASK-011.S4 GAME-001.S2 a chat about the same thing has one tab, keeps what it was opened from, and leads back to it', () => {
  const chat = (id: string, more: Partial<OpenChat> = {}): OpenChat => ({ about: { kind: 'team', team: id, lineup: [] }, subject: { kind: 'team', name: id, own: false }, from: null, ...more })
  const view = opened<TabView>({ tabs: [game('1')], tab: 0 }, chat('owls', { from: 'game 1' }))
  expect(view).toMatchObject({ tab: 1, tabs: [{ id: '1' }, { from: 'game 1' }] })
  // Asked again with another line-up: the same tab, about what is shown now.
  const again = opened({ ...view, tab: null }, chat('owls', { about: { kind: 'team', team: 'owls', lineup: ['x'] } }))
  expect(again).toMatchObject({ tab: 1, tabs: [{}, { about: { lineup: ['x'] } }] })
  expect(again.tabs).toHaveLength(2)
  expect(opened(view, chat('foxes')).tabs).toHaveLength(3)
  expect(withoutTab(view, 1)).toMatchObject({ tab: 0 })
  // The game it was clicked on does not make room for it.
  const full: TabView = { tabs: [first, second, third, game('1')], tab: 3 }
  expect(names(opened(full, chat('owls', { from: 'game 1' })))).toEqual(['Granitkopf', 'Lawine', '1', 'chat team owls'])
})
