// The links of an account to other sites (ACC-016). Nothing is ever opened: the call that would do it is replaced.
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { cardOf, cutOff, openSolo, openTeamPage, playersOf, say, seedTeams, shoot, showGerman, teamRow, withSeed, type SeedPlayer, type SeedTeam } from './teamSeed'
import { showStatistics } from './helpers'
import { withGames } from './seed'

const [DARIUS, LEE, AHRI, JINX] = [122, 64, 103, 222]

async function watch(app: ElectronApplication) {
  await app.evaluate(({ shell, clipboard }) => {
    const used: string[] = []
    Object.assign(globalThis, { used })
    shell.openExternal = async (url) => void used.push(`open ${url}`)
    clipboard.writeText = async (text) => void used.push(`copy ${text}`)
  })
  return () => app.evaluate(() => (globalThis as unknown as { used: string[] }).used)
}

const item = (page: Page, text: string) => page.locator('.menu:popover-open').getByRole('button', { name: text, exact: true })
async function choose(page: Page, menu: string, text: string) {
  await page.getByRole('button', { name: menu, exact: true }).click()
  await item(page, text).click()
}
const links = (name: string) => say('links.of', { name })

const PFEFFER: SeedPlayer = {
  ...{ name: 'Pfeffer', role: 'BOTTOM', games: [{ champion: JINX, games: 4, wins: 2 }] },
  // More games on the second account.
  second: { name: 'Grüne Pfütze', level: 60, games: [{ champion: AHRI, games: 9, wins: 4, role: 'MIDDLE' }] },
}
const ENEMY: SeedTeam = {
  ...{ kind: 'enemy', name: 'Alpenfalken' },
  players: [
    PFEFFER,
    { name: 'Lawine', role: 'JUNGLE', games: [{ champion: LEE, games: 3, wins: 1 }] },
    { name: 'Quarz', role: 'TOP', games: [] },
    { name: 'Halm', role: 'TOP', substitute: true, games: [{ champion: DARIUS, games: 1, wins: 1 }] },
  ],
}

test('@spec ACC-016.S1 ACC-016.S3 ACC-016.S4 ACC-016.S5 ACC-016.S6 ACC-016.S7 the links of the players of a team', async () => {
  test.setTimeout(90_000)
  const { app, page, riot, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [ENEMY]))
  const used = await watch(app)
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  const team = playersOf(page, 'Alpenfalken')
  await expect(team.getByRole('button', { name: say('links.all', { n: 3 }), exact: true })).toBeVisible()
  const before = riot.requests.length
  await shoot(app, page, 'team')
  expect(await cutOff(page)).toEqual([])
  expect(await used()).toEqual([])

  // The account with the most games, with the space and the accents of its name.
  await choose(page, links('Pfeffer'), say('links.opgg'))
  await choose(page, links('Pfeffer'), say('links.leagueOfGraphs'))
  // Without any stored game there are links as well.
  await choose(page, links('Quarz'), say('links.porofessor'))
  await team.getByRole('button', { name: say('links.all', { n: 3 }), exact: true }).click()
  const name = 'Gr%C3%BCne%20Pf%C3%BCtze'
  await expect.poll(used).toEqual([
    `open https://op.gg/summoners/euw/${name}-EUW`,
    `open https://www.leagueofgraphs.com/summoner/euw/${name}-EUW`,
    'open https://porofessor.gg/live/euw/Quarz-EUW',
    `open https://www.op.gg/multisearch/euw?summoners=${name}%23EUW,Lawine%23EUW,Quarz%23EUW`,
  ])
  // The card was not opened by any of it.
  await expect(page.getByRole('heading', { level: 1, name: 'Pfeffer', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: links('Pfeffer'), exact: true }).click()
  await shoot(app, page, 'card-menu')
  await page.keyboard.press('Escape')

  // In the profile every account has its own.
  await cardOf(team, 'Pfeffer').getByRole('button', { name: 'Pfeffer', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pfeffer', exact: true })).toBeVisible()
  const account = say('account.menu', { name: 'Pfeffer' })
  await page.getByRole('button', { name: account, exact: true }).click()
  await expect(page.locator('.menu:popover-open').getByRole('button')).toHaveText(['links.opgg', 'links.leagueOfGraphs', 'links.porofessor', 'links.copy'].map((key) => say(key)))
  await shoot(app, page, 'profile-menu')
  await page.keyboard.press('Escape')
  await choose(page, account, say('links.opgg'))
  await expect.poll(async () => (await used()).at(-1)).toBe('open https://op.gg/summoners/euw/Pfeffer-EUW')
  expect(riot.requests.length).toBe(before)
  await stop()
})

test('@spec ACC-016.S1 ACC-016.S2 ACC-016.S7 an own account: copy its links, in both languages', async () => {
  test.setTimeout(90_000)
  const { app, page, stop } = await withGames([{ championId: DARIUS, role: 'TOP', win: true }], ['Birke'])
  const used = await watch(app)
  await showStatistics(page)
  await openSolo(page, say('nav.statistics'))
  const menu = say('account.menu', { name: 'Birke' })
  await page.getByRole('button', { name: menu, exact: true }).click()
  await shoot(app, page, 'sidebar-menu')
  expect(await cutOff(page)).toEqual([])
  await item(page, say('links.copy')).click()
  const linked = page.locator('.linksSaid').filter({ hasText: say('links.copied') })
  await expect(linked).toBeVisible()
  await shoot(app, page, 'sidebar-copied')
  expect(await used()).toEqual([
    'copy https://op.gg/summoners/euw/Birke-EUW\nhttps://www.leagueofgraphs.com/summoner/euw/Birke-EUW\nhttps://porofessor.gg/live/euw/Birke-EUW',
  ])
  await showGerman(app, page)
  await page.getByRole('button', { name: 'Menü für Birke', exact: true }).click()
  await shoot(app, page, 'sidebar-menu-de')
  expect(await cutOff(page)).toEqual([])
  await stop()
})
