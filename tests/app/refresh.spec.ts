// What is looked at is refreshed, in the running app. spec: ACC-008, SCOUT-008
import { expect, test } from '@playwright/test'
import { connect, hoursPass, launch, newFolder, startFakeRiot } from './helpers'
import { enterEnemy, openTeamPage, playersOf, say, teamLoaded } from './teamSeed'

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
