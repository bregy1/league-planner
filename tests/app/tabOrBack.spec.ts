// What opens in a tab, what has "Back", and what stands at the head of a profile. spec: SET-034
import { expect, test, type Page } from '@playwright/test'
import { cardOf, champions, cutOff, leaveTab, openTeamPage, playersOf, resize, say, seedTeams, shoot, showGerman, teamRow, TEXTS, withSeed, type SeedPlayer, type SeedTeam } from './teamSeed'

const PFEFFER: SeedPlayer = {
  ...{ name: 'Pfeffer', role: 'BOTTOM' },
  games: [{ champion: 222, games: 24, wins: 15 }, { champion: 99, games: 6, wins: 3 }],
  second: { name: 'Pfefferminz', level: 34, games: [{ champion: 103, games: 10, wins: 2, role: 'MIDDLE' }] },
}
const ENEMY: SeedTeam = { kind: 'enemy', name: 'Alpenfalken', players: [PFEFFER, { name: 'Lawine', role: 'JUNGLE', games: [{ champion: 64, games: 12, wins: 6 }] }] }

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true })
const back = (page: Page) => page.getByRole('button', { name: say('nav.back') })
const views = (page: Page, name = say('profile.view')) => page.getByRole('main').getByRole('group', { name })
const tick = (page: Page, name: string) => page.getByRole('navigation', { name: say('nav.label') }).getByRole('checkbox', { name: say('account.tick', { name }), exact: true })
const shownTab = (page: Page) => page.locator('.tabRow > span:has([aria-current])')

async function openPlayer(page: Page, name: string) {
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await cardOf(playersOf(page, 'Alpenfalken'), name).getByRole('button', { name, exact: true }).click()
  await expect(title(page, name)).toBeVisible()
}

test('@spec SET-034.S1 SET-034.S2 SET-034.S4 a player stands in a tab without "Back", a champion in it has one, and the X belongs to its tab', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await openPlayer(page, 'Lawine')
  await openPlayer(page, 'Pfeffer')
  await expect(back(page)).toHaveCount(0)
  // The X of the tab is the only one.
  await expect(page.getByRole('main').getByRole('button', { name: say('player.close'), exact: true })).toHaveCount(0)

  const looks = await shownTab(page).evaluate((tab) => {
    const [name, close] = [...tab.children] as HTMLElement[]
    const frame = (element: Element) => getComputedStyle(element).borderTopWidth
    const [outer, x] = [tab.getBoundingClientRect(), close!.getBoundingClientRect()]
    return {
      frames: [frame(tab), frame(name!), frame(close!)],
      inside: x.left > outer.left && x.right <= outer.right && x.top >= outer.top && x.bottom <= outer.bottom,
      wide: x.width,
      smaller: close!.firstElementChild!.getBoundingClientRect().width < outer.height,
    }
  })
  expect(looks).toEqual({ frames: ['1px', '0px', '0px'], inside: true, wide: 24, smaller: true })
  await shoot(app, page, 'tab-profile')

  await champions(page).getByRole('button', { name: 'Jinx' }).click()
  await expect(title(page, 'Jinx')).toBeVisible()
  await expect(shownTab(page)).toContainText('Pfeffer')
  await shoot(app, page, 'tab-champion')
  await back(page).click()
  await expect(title(page, 'Pfeffer')).toBeVisible()
  await leaveTab(page)
  await expect(title(page, 'Teams')).toBeVisible()
  await stop()
})

test('@spec STAT-038.S1 STAT-039.S4 one switch over the picture, in the same place on all three', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await openPlayer(page, 'Pfeffer')
  await expect(views(page).getByRole('button')).toHaveText([say('profile.view.profile'), say('profile.accounts'), say('nav.strengths')])
  // Nothing of it at the head of the page.
  await expect(page.locator('.page .bar').filter({ visible: true }).getByRole('group')).toHaveCount(0)
  const place = async () => JSON.stringify(await views(page).boundingBox())
  const first = await place()
  for (const key of ['profile.accounts', 'nav.strengths', 'profile.view.profile', 'nav.strengths', 'profile.accounts'] as const) {
    const button = views(page).getByRole('button', { name: say(key), exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(views(page).locator('[aria-pressed=true]')).toHaveCount(1)
    await expect(page.getByRole('main').getByRole('region', { name: say('profile.accounts'), exact: true })).toHaveCount(key === 'profile.accounts' ? 1 : 0)
    await expect.poll(place).toBe(first)
  }
  for (const key of ['profile.view.profile', 'profile.accounts', 'nav.strengths']) {
    await views(page).getByRole('button', { name: say(key), exact: true }).click()
    await shoot(app, page, `views-${key}`)
  }
  // Without a ticked account there is still a way to the other two.
  await tick(page, 'Pfeffer').uncheck()
  await tick(page, 'Pfefferminz').uncheck()
  await expect(views(page).getByRole('button')).toHaveCount(3)
  await shoot(app, page, 'views-none')

  // One account: nothing to put side by side.
  await openPlayer(page, 'Lawine')
  await expect(views(page).getByRole('button')).toHaveText([say('profile.view.profile'), say('nav.strengths')])

  await showGerman(page)
  await openPlayerAgain(page)
  await resize(app, 960, 600)
  for (const key of ['nav.strengths', 'profile.accounts', 'profile.view.profile']) {
    await views(page, TEXTS.de['profile.view']!).getByRole('button', { name: TEXTS.de[key]!, exact: true }).click()
    expect(await cutOff(page)).toEqual([])
    await shoot(app, page, `views-de-${key}`)
  }
  await stop()
})

/** The language was changed, so the app has begun anew. */
async function openPlayerAgain(page: Page) {
  const { de } = TEXTS
  await page.getByRole('group', { name: de['nav.area']! }).getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('navigation', { name: de['nav.label']! }).getByRole('button', { name: de['nav.teams']!, exact: true }).click()
  await teamRow(page, 'Alpenfalken').click()
  await page.getByRole('main').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(title(page, 'Pfeffer')).toBeVisible()
}

test('@spec SCOUT-052.S3 the head of a profile does not lie over the name once an account is ticked again', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  await resize(app, 1253, 600)
  await openPlayer(page, 'Pfeffer')
  const edges = () =>
    page.evaluate(() => {
      const [tabs, bar, name] = ['.tabRow', '.page .bar', '.profileName'].map((each) => [...document.querySelectorAll(each)].find((element) => element.checkVisibility())!.getBoundingClientRect())
      return { bar: bar!.top - tabs!.bottom, name: name!.top - bar!.bottom }
    })
  const before = await edges()
  expect(before.name).toBeGreaterThan(0)
  for (const name of ['Pfeffer', 'Pfefferminz']) await tick(page, name).uncheck()
  await expect(page.getByRole('main')).toContainText(say('stat.empty.noneTicked.title'))
  await tick(page, 'Pfeffer').check()
  await expect(champions(page)).toBeVisible()
  await expect.poll(edges).toEqual(before)
  await stop()
})
