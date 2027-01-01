import { expect, test } from '@playwright/test'
import type { GameOptions } from '../fakeRiot'
import { addAccount, firstKey, launch, newFolder, startFakeRiot, updated } from './helpers'
import { withGames } from './seed'
import { champions } from './teamSeed'

const HOUR = 3_600_000

const many = (count: number, game: GameOptions) => Array<GameOptions>(count).fill(game)

test('@spec STAT-009.S2 STAT-009.S3 STAT-003.S4 unknown gold is said', async () => {
  const { page, stop } = await withGames([...many(20, { championId: 103, minutes: 14 }), ...many(2, { championId: 103, gold: 340 })])
  await champions(page).locator('button.champion').first().click()
  const gold = page.locator('.numbers > div').filter({ hasText: 'GD@15' })
  await expect(gold).toContainText('+340')
  await expect(gold).toContainText('from 2 of 22 games')
  await gold.getByRole('button').hover()
  await expect(page.getByRole('tooltip')).toContainText('Average gold difference to your lane opponent')
  // Short games have no value, and it is not shown as 0.
  const games = page.locator('.recent').filter({ visible: true }).locator('tbody tr')
  await expect(games.nth(0)).toContainText('+340')
  await expect(games.nth(5).locator('[data-column=gold]')).toHaveText('–')
  await stop()
})

test('@spec ACC-014.S5 the gold is loaded in the background and its progress is shown', async () => {
  const riot = await startFakeRiot()
  const player = riot.player('Birke')
  // Riot allows 20 requests per second and 100 in two minutes, so after 60 games part of the gold has to wait.
  for (let i = 60; i > 0; i--) riot.play([player], { startedAt: Date.now() - i * HOUR, gold: 250 })
  const { page, stop } = await launch(newFolder(), riot.url)
  await firstKey(page)
  await addAccount(page, 'Birke#EUW')
  await updated(page)
  const status = page.getByRole('contentinfo')
  await expect(status).toContainText(/Gold at 15 min: \d+ of 60 loaded, (about|less than) \d+ min left/)
  await expect(page.getByRole('main')).toContainText('60 games')
  await expect(page.locator('.recent tbody tr').first()).toContainText('+250')
  // The button works meanwhile, and a new match comes first.
  riot.play([player], { startedAt: Date.now() - 1_000, championId: 222 })
  await status.getByRole('button', { name: 'Update' }).click()
  await expect(page.locator('.recent tbody tr').first()).toContainText('Jinx', { timeout: 20_000 })
  await expect(page.getByRole('main')).toContainText('61 games')
  await stop()
  riot.close()
})
