// The change of the season as the app will meet it: ranks that are seen, a new patch without ranks, and new ones.
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import type { FakePlayer } from '../fakeRiot'
import { addAccount, connect, dataFile, launch, newFolder, startFakeRiot, updated } from './helpers'
import { cardOf, cutOff, openTeamPage, playersOf, resize, say, seedTeams, shoot, showGerman, teamRow, TEXTS, type SeedTeam } from './teamSeed'

const [AATROX, DARIUS, LEE, AHRI, JINX] = [266, 122, 64, 103, 222]
const rank = (tier: string, division: string, leaguePoints: number, wins: number, losses: number) => ({ tier, rank: division, leaguePoints, wins, losses })

const sidebar = (page: Page) => page.getByRole('navigation', { name: say('nav.label') })
/** The ranks of one ticked account, with its peak below, and its seasons before. */
const ranks = (page: Page) => page.getByRole('region', { name: say('profile.rankAndRecord'), exact: true })
const past = (page: Page) => page.getByRole('region', { name: say('profile.past'), exact: true })
/** The highest of several ticked accounts. */
const highest = (page: Page) => page.getByRole('region', { name: say('profile.ranks'), exact: true })
const tick = (page: Page, name: string) => sidebar(page).getByRole('checkbox', { name: say('account.tick', { name }), exact: true })
const toPage = async (page: Page, area: 'Solo' | 'Team', name: string) => {
  await page.getByRole('group', { name: 'Area' }).getByRole('button', { name: area, exact: true }).click()
  await sidebar(page).getByRole('button', { name, exact: true }).click()
}

/** What the page shows, for the report of the rehearsal. */
async function look(app: ElectronApplication, page: Page, name: string) {
  await page.waitForTimeout(400)
  await shoot(app, page, name)
}
async function fits(app: ElectronApplication, page: Page, name: string) {
  for (const [width, height] of [[960, 600], [1366, 768]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    // A long champion name in a table is shortened on purpose.
    const found = (await cutOff(page)).filter((each) => each !== 'cut: Nunu & Willump')
    expect.soft(found, `${name} at ${width}`).toEqual([])
  }
  await look(app, page, name)
}

/** Every page of both areas, with a picture of each. */
async function tour(app: ElectronApplication, page: Page, stage: string) {
  for (const name of ['Profile', 'Strengths', 'Champion pool', 'Counter pick', 'Reality check']) {
    await toPage(page, 'Solo', name)
    await look(app, page, `${stage}-${name.replaceAll(' ', '-')}`)
  }
  await toPage(page, 'Team', 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await look(app, page, `${stage}-teams`)
  await toPage(page, 'Team', 'Face-off')
  const second = page.getByRole('combobox', { name: say('ana.compare.label') })
  if (await second.isVisible()) await second.selectOption({ label: 'Alpenfalken' })
  await look(app, page, `${stage}-faceoff`)
  await page.getByRole('group', { name: say('ana.parts') }).getByRole('button', { name: say('ana.part.players') }).click()
  await look(app, page, `${stage}-faceoff-players`)
  await page.getByRole('group', { name: say('ana.parts') }).getByRole('button').first().click()
  await toPage(page, 'Team', 'Matches')
  await look(app, page, `${stage}-matches`)
  await page.getByRole('button', { name: new RegExp(`^${say('matches.continue')}: `) }).click()
  await page.locator('.phase').waitFor()
  await look(app, page, `${stage}-draft`)
}

/** The app is closed. `change` is made to its data, so that it asks again for what it asks once a day. */
function aDayLater(folder: string) {
  const db = new Database(dataFile(folder))
  db.exec('update source_state set version_at = 0; update team set looked_at = 0, renewed_at = null')
  // The rank of an account of a team is asked again when it has played. As if each of them had.
  db.exec('update account set mastery_at = null where own = 0')
  db.exec('update account set checked_at = 0 where checked_at is not null')
  db.close()
}

test('@spec STAT-033.S2 STAT-033.S3 STAT-033.S4 STAT-033.S5 STAT-033.S6 STAT-030.S1 STAT-037.S1 the season changes: old ranks with their year, then the new ones', async () => {
  test.setTimeout(240_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const player = (name: string, level: number, solo: FakePlayer['rank']) => {
    const made = riot.player(name, 'EUW', 'euw1', solo)
    made.level = level
    return made
  }
  const main = player('Rowan', 410, rank('DIAMOND', 'II', 42, 70, 60))
  const small = player('Birke', 34, rank('DIAMOND', 'IV', 5, 30, 8))
  const granit = player('Granitkopf', 300, rank('EMERALD', 'I', 20, 50, 45))
  const quarz = player('Quarz', 31, rank('DIAMOND', 'III', 60, 40, 12))
  const firn = player('Firn', 200, undefined)
  const everybody = [main, small, granit, quarz]
  for (const [who, champion] of [[main, DARIUS], [small, AATROX], [granit, LEE], [quarz, AHRI], [firn, JINX]] as const) {
    for (let i = 0; i < 6; i++) riot.play([who], { championId: champion, win: i % 3 !== 0, startedAt: Date.now() - (i + 2) * 3_600_000 })
  }

  // Before the change: two own accounts, loaded as the app loads them.
  let running = await launch(folder, riot.url)
  await connect(running.page)
  for (const name of ['Rowan#EUW', 'Birke#EUW']) {
    await addAccount(running.page, name)
    await expect(running.page.getByRole('dialog', { name: 'Add account' })).toBeHidden()
  }
  await updated(running.page)
  await running.app.close()
  const enemy: SeedTeam = {
    ...{ kind: 'enemy', name: 'Alpenfalken', inDays: 9 },
    players: [
      { name: 'Granitkopf', role: 'TOP', known: granit, games: [{ champion: LEE, games: 6, wins: 4 }] },
      { name: 'Quarz', role: 'MIDDLE', known: quarz, games: [{ champion: AHRI, games: 6, wins: 4 }] },
      { name: 'Firn', role: 'BOTTOM', known: firn, games: [{ champion: JINX, games: 6, wins: 3 }] },
    ],
  }
  const own: SeedTeam = { kind: 'own', name: 'own', players: [{ name: 'Rowan', role: 'TOP', me: true, games: [] }] }
  await seedTeams(folder, riot, [own, enemy])
  aDayLater(folder)

  running = await launch(folder, riot.url)
  let { app, page } = running
  await toPage(page, 'Team', 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  const granitCard = () => cardOf(playersOf(page, 'Alpenfalken'), 'Granitkopf')
  await expect(granitCard()).toContainText('Emerald I')
  await toPage(page, 'Solo', 'Profile')
  // Two accounts have no peak together, only each of them.
  await expect(highest(page)).toContainText('Diamond II')
  await expect(page.locator('.peak')).toHaveCount(0)
  await tick(page, 'Birke').uncheck()
  await expect(ranks(page).locator('.bestRank')).toContainText('Diamond II')
  await expect(ranks(page).locator('.peak')).toContainText('Solo peak Diamond II, 42 LP')
  await expect(ranks(page).locator('.peak')).toContainText('Watching since')
  await expect(past(page).getByRole('listitem')).toHaveCount(0)
  await expect(past(page)).toContainText(say('profile.past.none'))
  await fits(app, page, 'before-profile')
  await tour(app, page, 'before')
  await app.close()

  // The first patch of the new season, and Riot has no rank for anybody.
  riot.patch = '17.1.1'
  for (const each of everybody) each.rank = undefined
  aDayLater(folder)
  running = await launch(folder, riot.url)
  ;({ app, page } = running)
  await expect(page.getByRole('contentinfo')).toContainText('Patch 17.1')
  await toPage(page, 'Solo', 'Profile')
  await expect(ranks(page).locator('.bestRank')).toContainText('Diamond II · 2026')
  await expect(sidebar(page).locator('.who').filter({ hasText: 'Rowan' })).toContainText(/D2.*2026/)
  await expect(sidebar(page).locator('.who').filter({ hasText: 'Birke' }).locator('.smurf')).toBeVisible()
  await expect(past(page).getByRole('listitem')).toHaveText(['2026Diamond II'])
  await expect(page.locator('.peak')).toHaveCount(0)
  await fits(app, page, 'new-patch-profile')
  await toPage(page, 'Team', 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await expect(granitCard()).toContainText('Emerald I · 2026')
  await expect(cardOf(playersOf(page, 'Alpenfalken'), 'Quarz')).toContainText(new RegExp(`${say('smurf.sure')}|${say('smurf.likely')}`))
  await expect(cardOf(playersOf(page, 'Alpenfalken'), 'Firn')).toContainText(say('comparison.rank.none'))
  await fits(app, page, 'new-patch-teams')
  await tour(app, page, 'new-patch')
  await app.close()

  // New ranks, with fewer games than before.
  main.rank = rank('EMERALD', 'II', 0, 3, 2)
  granit.rank = rank('PLATINUM', 'I', 10, 2, 3)
  aDayLater(folder)
  running = await launch(folder, riot.url)
  ;({ app, page } = running)
  await toPage(page, 'Solo', 'Profile')
  await expect(ranks(page).locator('.peak')).toContainText('Solo peak Emerald II, 0 LP')
  await expect(past(page).getByRole('listitem')).toHaveText(['2026Diamond II'])
  await fits(app, page, 'new-ranks-profile')
  // The one who has not played yet counts with the old one.
  await tick(page, 'Birke').check()
  await expect(highest(page)).toContainText('Diamond IV · 2026')
  await expect(past(page).getByRole('listitem')).toHaveText([/^2026Diamond II/])
  await tick(page, 'Birke').uncheck()
  await toPage(page, 'Team', 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await expect(granitCard()).toContainText('Platinum I')
  await expect(granitCard()).not.toContainText('2026')
  await look(app, page, 'new-ranks-teams')
  await app.close()

  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const kept = await opened.store.seenRanks()
  opened.store.close()
  expect(kept.map(({ season, last }) => `${season} ${last.tier}`).sort()).toEqual(['16 DIAMOND', '16 DIAMOND', '16 DIAMOND', '16 EMERALD', '17 EMERALD', '17 PLATINUM'])

  // In German.
  running = await launch(folder, riot.url)
  ;({ app, page } = running)
  await showGerman(page)
  const de = TEXTS.de
  await page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name: de['nav.overview'], exact: true }).click()
  await expect(page.getByRole('main')).toContainText(de['seen.since']!.replace('{{date}}', ''))
  await fits(app, page, 'de-profile')
  await page.getByRole('group', { name: de['nav.area'] }).getByRole('button', { name: de['nav.team'], exact: true }).click()
  await page.getByRole('navigation', { name: de['nav.label'] }).getByRole('button', { name: de['nav.teams'], exact: true }).click()
  await fits(app, page, 'de-teams')
  await running.stop()
  riot.close()
})
