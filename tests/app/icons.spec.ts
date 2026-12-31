import { expect, test } from '@playwright/test'
import { cutOff, openAnalysis, openTeamPage, say, seedTeams, shoot, showGerman, teamRow, TEXTS, withSeed, type SeedTeam } from './teamSeed'

const player = (name: string, champion: number, role: 'TOP' | 'JUNGLE' | 'MIDDLE', icon?: number) => ({
  name,
  role,
  icon,
  games: [{ champion, games: 24, wins: 14, role }],
})
// Two icons that Data Dragon has, and one that is newer than the patch.
const OWN: SeedTeam = { kind: 'own', name: 'Alpenfalken', players: [player('Pfeffer', 222, 'TOP', 29), player('Zimt', 103, 'JUNGLE', 9999)] }
const ENEMY: SeedTeam = { kind: 'enemy', name: 'Owls', inDays: 3, players: [player('Anis', 266, 'TOP', 7), player('Kardamom', 64, 'JUNGLE', 29)] }

test('@spec STAT-031.S1 STAT-031.S2 STAT-031.S5 STAT-028.S1 the icons on the cards, on Face-off and at the head of a profile', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [OWN, ENEMY]))
  await openTeamPage(page, 'Teams')
  const openOwn = () => page.getByRole('region', { name: say('teams.ours') }).getByRole('button').first().click()
  const card = (name: string) => page.locator('.teams-card').filter({ has: page.locator('.teams-who', { hasText: name }) })
  await openOwn()
  await expect(card('Pfeffer').locator('img.playerIcon')).toHaveAttribute('src', '/icon/29')
  await expect.poll(() => card('Pfeffer').locator('img.playerIcon').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(card('Pfeffer').locator('img.playerIcon')).toHaveAttribute('alt', '')
  // The first letter of the name, in the same size.
  await expect(card('Zimt').locator('span.playerIcon')).toHaveText('Z')
  const size = (name: string) => card(name).locator('.playerIcon').evaluate((icon) => [icon.clientWidth, icon.clientHeight])
  // The page may draw a card once more in between, and what is taken off the page has no size.
  await expect.poll(async () => String(await size('Zimt')) === String(await size('Pfeffer')) && (await size('Zimt'))[0]! > 0).toBe(true)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'icons-teams')

  await openAnalysis(page, 'players', 'Owls')
  await expect(page.locator('.ov-who .playerIcon')).toHaveCount(4)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'icons-faceoff')

  await openTeamPage(page, 'Teams')
  await openOwn()
  await card('Pfeffer').locator('.teams-who').click()
  await expect(page.locator('.profileName img.playerIcon')).toHaveAttribute('src', '/icon/29')
  await expect(page.locator('.profileName .level')).toHaveText(say('profile.level', { level: 400 }))
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'icons-profile')

  await showGerman(app, page)
  await page.getByRole('button', { name: TEXTS.de['area.team'] ?? 'Team', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Teams', exact: true }).click()
  await page.getByRole('region', { name: TEXTS.de['teams.ours'] }).getByRole('button').first().click()
  await expect(card('Zimt').locator('.playerIcon')).toBeVisible()
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'icons-teams-de')
  await stop()
})
