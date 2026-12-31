import { expect, it } from 'vitest'
import type { ChampionUse } from '../../src/core/team'
import { isMarked } from '../../src/ui/comparison/marks'
import { inTab, opened, opensPlayer, withoutTab, withTab } from '../../src/ui/comparison/openPlayers'
import { sortUses } from '../../src/ui/comparison/sortUses'
import { FIRST_TEAM_VIEW, MARKED, profileOf, type OpenPlayer, type TeamView } from '../../src/ui/teams'

const player = (name: string, champion: number | null = null, team = 'owls'): OpenPlayer => ({ team, player: name, name, role: 'TOP', side: 'them', champion })
const [first, second, third] = ['Granitkopf', 'Lawine', 'Quarz'].map((name) => player(name)) as [OpenPlayer, OpenPlayer, OpenPlayer]
const names = ({ tabs }: TeamView) => tabs.map(({ name }) => name)

it('@spec SCOUT-023.S1 a click opens the player in the place of the overview, or the tab they have already', () => {
  expect(opened(FIRST_TEAM_VIEW, first)).toMatchObject({ player: first, tabs: [], tab: null })
  const view = withTab(withTab(FIRST_TEAM_VIEW, first), second)
  expect(opened(view, player('Lawine', 62))).toMatchObject({ player: null, tab: 1, tabs: [first, { name: 'Lawine', champion: 62 }] })
  // The same player of ours against another enemy team is another page.
  expect(opened(view, player('Lawine', null, 'foxes'))).toMatchObject({ player: { team: 'foxes' }, tab: null })
})

it('@spec SCOUT-023.S3 a tab opens behind the page, never twice, and "Keep open in a tab" goes on in it', () => {
  const view = withTab(withTab(FIRST_TEAM_VIEW, first), player('Granitkopf', 122))
  expect(names(view)).toEqual(['Granitkopf'])
  expect(view).toMatchObject({ player: null, tab: null, tabs: [{ champion: 122 }] })
  expect(inTab({ ...view, player: second }, second)).toMatchObject({ player: null, tab: 1 })
})

it('@spec SCOUT-023.S3 a closed tab leaves the others open, and the page itself takes its place', () => {
  const view: TeamView = { ...FIRST_TEAM_VIEW, tabs: [first, second, third], tab: 1 }
  expect(withoutTab(view, 1)).toMatchObject({ tabs: [first, third], tab: null })
  expect(withoutTab(view, 0)).toMatchObject({ tabs: [second, third], tab: 0 })
  expect(withoutTab(view, 2)).toMatchObject({ tabs: [first, second], tab: 1 })
  expect(withoutTab({ ...view, tab: null }, 0)).toMatchObject({ tabs: [second, third], tab: null })
})

it('@spec SCOUT-023.S3 Ctrl, Cmd and the middle button ask for a tab, the right button for nothing', () => {
  const asked: boolean[] = []
  const { onClick, onAuxClick } = opensPlayer((tab) => asked.push(tab))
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
  ...{ few: false, both: false, isNew: false, oneTrick: false, gone: false, estimate: 50, plays: 0 },
  ...change,
})

it('@spec SCOUT-012.S10 SCOUT-012.S11 what stays bright: 40 games, 200,000 mastery points, one-tricks and what both play', () => {
  const kept = (change: Partial<ChampionUse>) => MARKED.filter((mark) => isMarked(use('Darius', change), mark))
  expect(kept({ games: 39, mastery: 199_999 })).toEqual(['all'])
  expect(kept({ games: 40, mastery: 200_000 })).toEqual(['all', 'many', 'mastery'])
  expect(kept({ oneTrick: true, mastery: null })).toEqual(['all', 'oneTrick'])
  expect(kept({ both: true })).toEqual(['all', 'both'])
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
  expect(opened(kept, profileOf('Granitkopf', 'Granitkopf'))).toMatchObject({ player: null, tab: 1, tabs: [first, { off: ['second account'] }] })
})
