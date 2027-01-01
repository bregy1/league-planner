// The teams, public numbers and matches that the tests of the draft and of its preparation start from.
import { expect, type Page } from '@playwright/test'
import type { Question } from '../../src/core/draft'
import type { Entry, FixtureGame, Side } from '../../src/core/fixture'
import { openStore } from '../../src/data/store'
import { dataFile } from './helpers'
import { seedPublic, type PublicPairs } from './seed'
import { answerBox, ask, dayIn, seedTeams, withSeed, type SeedGames, type SeedTeam } from './teamSeed'

export const [AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, THRESH] = [266, 103, 122, 62, 59, 7, 20, 222, 64, 412] as const
export const [YASUO, ZED, SYLAS, VIKTOR, LUX, SYNDRA, LEONA] = [157, 238, 517, 112, 99, 134, 89] as const

export const played = (champion: number, games: number, wins: number, more: Partial<SeedGames> = {}): SeedGames => ({ champion, games, wins, ...more })
/** The champion of their mid lane, which some of us met from another role. */
export const viktor = { against: { MIDDLE: VIKTOR } }
export const ENEMY: SeedTeam = {
  kind: 'enemy',
  name: 'Alpenfalken',
  players: [
    { name: 'Granitkopf', role: 'TOP', games: [played(DARIUS, 20, 14), played(AATROX, 12, 6), played(YASUO, 8, 2)] },
    { name: 'Lawine', role: 'JUNGLE', games: [played(WUKONG, 12, 6), played(JARVAN, 11, 5), played(LEE, 7, 3)] },
    { name: 'Quarz', role: 'MIDDLE', games: [played(VIKTOR, 30, 20), played(ZED, 12, 4)] },
    { name: 'Firn', role: 'BOTTOM', games: [played(JINX, 16, 9), played(LUX, 10, 5)] },
    { name: 'Nebelhorn', role: 'UTILITY', games: [played(LEONA, 15, 8), played(LEBLANC, 10, 5)] },
    { name: 'Murmel', role: 'JUNGLE', substitute: true, games: [played(NUNU, 20, 14), played(AHRI, 10, 4)] },
  ],
  together: [{ players: ['Firn', 'Nebelhorn'], champions: [JINX, LEONA], games: 10, wins: 7 }],
}
/** Little is known about them: one plays what no source knows, one has few games, one none in the role. */
export const LATER: SeedTeam = {
  kind: 'enemy',
  name: 'Bergwoelfe',
  inDays: 12,
  players: [
    { name: 'Fossil', role: 'TOP', games: [AATROX, DARIUS, YASUO].map((champion) => played(champion, 10, 5)) },
    { name: 'Marder', role: 'JUNGLE', games: [played(SYLAS, 30, 15)] },
    { name: 'Kauz', role: 'MIDDLE', games: [played(VIKTOR, 12, 6)] },
    { name: 'Dachs', role: 'BOTTOM', games: [played(JINX, 10, 5, { role: 'TOP' })] },
  ],
}
export const OWN: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [played(SYLAS, 30, 21), played(LEONA, 20, 8), played(AATROX, 15, 7), played(SYNDRA, 8, 8)] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [played(LUX, 20, 10), played(LUX, 10, 8, viktor)] },
    { name: 'Halm', role: 'MIDDLE', games: [played(AHRI, 20, 12), played(SYNDRA, 15, 9), played(ZED, 20, 4)] },
    { name: 'Arve', role: 'BOTTOM', games: [played(JINX, 20, 14), played(AHRI, 6, 3), played(AHRI, 6, 2, viktor)] },
    { name: 'Moos', role: 'UTILITY', games: [played(LEBLANC, 20, 11), played(NUNU, 8, 2), played(NUNU, 4, 4, viktor)] },
  ],
  together: [{ players: ['Arve', 'Moos'], champions: [JINX, LEBLANC], games: 12, wins: 9 }],
}

/** Both sources say the same with 9,000 games, so a matchup is 0.9 times these points (ADR-0005). */
export const even = Object.fromEntries([AATROX, AHRI, DARIUS, WUKONG, JARVAN, LEBLANC, NUNU, JINX, LEE, YASUO, ZED, VIKTOR, LUX, LEONA].map((id) => [id, [0, 0]])) as Record<number, [number, number]>
export const PUBLIC: PublicPairs = [
  [SYLAS, 'TOP', { ...even, [DARIUS]: [3, 3] }],
  [LEONA, 'TOP', { ...even, [DARIUS]: [-5, -5] }],
  [AATROX, 'TOP', even],
  [LUX, 'JUNGLE', even],
  [AHRI, 'MIDDLE', { ...even, [VIKTOR]: [3, 3] }],
  [SYNDRA, 'MIDDLE', even],
  [JINX, 'BOTTOM', { ...even, [LUX]: [2, 2] }],
  [AHRI, 'BOTTOM', even],
  [LEBLANC, 'UTILITY', even],
  [NUNU, 'UTILITY', even],
]

/** Bans of both sides in turn, beginning with us. Null is a ban that is not used. */
export const bans = (...champions: (number | null)[]): Entry[] => champions.map((champion, i) => ({ kind: 'ban', side: i % 2 ? 'them' : 'us', champion }))
export const NO_BANS = bans(null, null, null, null, null, null)
export const picks = (side: Side, ...champions: number[]): Entry[] => champions.map((champion) => ({ kind: 'pick', side, champion }))
export type SeedGame = Partial<Pick<FixtureGame, 'log' | 'result' | 'first' | 'roles'>>
export interface SeedMatch {
  /** Counted from today. */
  days: number
  games: SeedGame[]
  fearless?: boolean
}

/** Matches of a team in place of the one it has. */
export async function seedMatches(folder: string, name: string, matches: SeedMatch[]) {
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { teams, fixtures, close } = opened.store
  for (const { id, team } of await fixtures.list()) if (team.name === name) await fixtures.remove(id, Date.now())
  const teamId = (await teams.list()).find((team) => team.name === name)!.id
  for (const { days, games, fearless = true } of matches) {
    const id = await fixtures.add({ teamId, date: dayIn(days), league: 'alpine', withDraft: true, fearless }, 'us', Date.now())
    for (const [i, game] of games.entries()) {
      if (i > 0) await fixtures.addGame(id, 'us', Date.now())
      await fixtures.saveGame(id, { number: i + 1, first: 'us', result: null, log: [], roles: {}, ...game }, Date.now())
    }
  }
  close()
}
/** One match for each team. `games`: those of the match against `ENEMY`, each with its own draft, so that one start shows many. */
export const seedMatch = (teams: SeedTeam[], games: SeedGame[] = [{}], fearless = false) =>
  withSeed(async (folder, riot) => {
    // Both deal nearly only magic damage; everybody else in the stand-in deals mostly physical damage.
    for (const champion of [AHRI, LUX]) riot.damage.set(champion, [1_000, 17_000, 2_000])
    await seedTeams(folder, riot, teams)
    await seedPublic(folder, PUBLIC)
    if (teams.some(({ name }) => name === ENEMY.name)) await seedMatches(folder, ENEMY.name, [{ days: 7, games, fearless }])
  })

export async function openAnswer(page: Page, question: Question) {
  if ((await ask(page, question).getAttribute('aria-expanded')) !== 'true') await ask(page, question).click()
  await expect(ask(page, question)).toHaveAttribute('aria-expanded', 'true')
}
export const answerRow = (page: Page, name: string | RegExp) => answerBox(page).getByRole('row', { name })
/** The rows of a table without its head, each as the text of its cells. */
export const cells = (page: Page) =>
  answerBox(page)
    .getByRole('table')
    .evaluate((table: HTMLTableElement) => [...table.tBodies[0]!.rows].map((row) => [...row.cells].map((cell) => cell.textContent!.trim())))
export const shorts = (page: Page) => page.locator('[data-ask] .shortly')
