// What is looked at is refreshed, in the running app. spec: ACC-008, SCOUT-008
import { expect, test } from '@playwright/test'
import { connect, GOOD_KEY, hoursPass, launch, newFolder, startFakeRiot } from './helpers'
import { enterEnemy, openAnalysis, openTeamPage, playersOf, say, seedTeams, teamLoaded, teamRow } from './teamSeed'

const HOUR = 3_600_000

test('@spec SCOUT-008.S1 SCOUT-008.S6 a team is loaded again when its page is opened two hours later, and not before', async () => {
  test.setTimeout(60_000)
  const riot = await startFakeRiot()
  const player = riot.player('Quarz')
  const play = (hoursAgo: number) => riot.play([player], { startedAt: Date.now() - hoursAgo * HOUR, role: 'TOP', championId: 157 })
  play(8)
  play(7)
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await openTeamPage(first.page, 'Teams')
  await enterEnemy(first.page, 'Bergwoelfe', ['Quarz#EUW'])
  await teamLoaded(first.page, 'Bergwoelfe', 1)
  await first.stop()

  hoursPass(folder, 3)
  play(1)
  const lists = () => riot.requests.filter(({ path }) => path.includes('type=ranked')).length
  const before = lists()

  const second = await launch(folder, riot.url)
  await expect(second.page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(lists()).toBe(before)
  await openTeamPage(second.page, 'Teams')
  const header = playersOf(second.page, 'Bergwoelfe').locator('header')
  await expect.poll(lists).toBe(before + 1)
  await expect(header).toContainText(say('teams.box.checked', { ago: 'just now' }))
  // The profile of the player says how old its numbers are.
  await playersOf(second.page, 'Bergwoelfe').getByRole('button', { name: 'Quarz', exact: true }).click()
  await expect(second.page.getByRole('main')).toContainText(say('teams.box.checked', { ago: 'just now' }))
  expect(lists()).toBe(before + 1)
  await second.stop()
  riot.close()
})

/** An own and an enemy team with a match ahead, both looked at three hours ago, and a new game of the enemy since. */
async function threeHoursLater() {
  const riot = await startFakeRiot()
  const quarz = riot.player('Quarz')
  const folder = newFolder()
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  const games = [{ champion: 157, games: 3, wins: 2 }]
  await seedTeams(folder, riot, [
    { kind: 'own', name: '', players: [{ name: 'Kiesel', role: 'TOP', games }] },
    { kind: 'enemy', name: 'Bergwoelfe', players: [{ name: 'Quarz', role: 'TOP', known: quarz, games }] },
  ])
  hoursPass(folder, 3)
  riot.play([quarz], { startedAt: Date.now() - HOUR, role: 'TOP', championId: 157 })
  /** How often the new games of the enemy were asked for. */
  const looks = () => riot.requests.filter(({ path }) => path.includes('type=ranked') && path.includes(riot.puuid(quarz, GOOD_KEY))).length
  const before = looks()
  const app = await launch(folder, riot.url)
  await expect(app.page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(looks()).toBe(before)
  // Slow enough to see what stands there before the answers.
  riot.slow = 2_000
  const stop = async () => {
    await app.stop()
    riot.close()
  }
  return { ...app, riot, stop, asked: () => looks() - before }
}

const old = say('time.hours', { n: 3 })
const fresh = say('time.now')

test('@spec SCOUT-008.S1 SCOUT-008.S6 opening a match loads the new games, and shows the stored data with its age meanwhile', async () => {
  test.setTimeout(60_000)
  const { page, asked, stop } = await threeHoursLater()
  await openTeamPage(page, 'Matches')
  expect(asked()).toBe(0)
  await page.getByRole('button', { name: say('matches.open.label', { text: say('matches.continue'), name: 'Bergwoelfe' }), exact: true }).click()
  const main = page.getByRole('main')
  await expect(main).toContainText(say('match.data.asOf', { ago: old }))
  await expect(main).toContainText(say('match.data.asOf', { ago: fresh }), { timeout: 25_000 })
  expect(asked()).toBe(1)
  await stop()
})

test('@spec SCOUT-008.S1 SCOUT-008.S6 opening Face-off loads the new games, and a player shows their own age meanwhile', async () => {
  test.setTimeout(60_000)
  const { page, asked, stop } = await threeHoursLater()
  expect(asked()).toBe(0)
  await openAnalysis(page, 'players', 'Bergwoelfe')
  await page.getByRole('button', { name: /^Quarz / }).click()
  const head = page.locator('.pl-head')
  await expect(head).toContainText(say('teams.box.checked', { ago: old }))
  await expect(head).toContainText(say('teams.box.checked', { ago: fresh }), { timeout: 25_000 })
  expect(asked()).toBe(1)
  await stop()
})

test('@spec SCOUT-008.S6 the page of a team says how old its data is while it looks for new games', async () => {
  test.setTimeout(60_000)
  const { page, asked, stop } = await threeHoursLater()
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Bergwoelfe').click()
  const header = playersOf(page, 'Bergwoelfe').locator('header')
  await expect(header).toContainText(say('teams.box.newGames'))
  await expect(header).toContainText(say('teams.box.checked', { ago: old }))
  await expect(header).toContainText(say('teams.box.checked', { ago: fresh }), { timeout: 25_000 })
  expect(asked()).toBe(1)
  await stop()
})
