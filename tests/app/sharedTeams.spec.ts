// What is entered by hand is the same in two apps, which share a stand-in of the database on this PC. spec: TEAM-007
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { createNeon, OWNER_LOGIN, type Neon } from '../sharedNeon'
import { addAccount, connect, launch, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { cardOf, chooseInMenu, cutOff, dayIn, draftField, enemyList, enterDraft, namesIn, openAnalysis, openTeamPage, playersOf, resize, say, seedTeams, shoot, showGerman, teamRow, TEXTS, type SeedTeam } from './teamSeed'

const OURS: SeedTeam = {
  ...{ kind: 'own', name: '' },
  players: [
    { name: 'Pico', role: 'TOP', me: true, games: [] },
    { name: 'Ada', role: 'JUNGLE', games: [{ champion: 64, games: 8, wins: 5 }] },
    { name: 'Nova', role: 'MIDDLE', games: [{ champion: 103, games: 5, wins: 2 }] },
  ],
}
const LAWINE: SeedTeam = {
  ...{ kind: 'enemy', name: 'Lawine' },
  players: [
    { name: 'Foe', role: 'TOP', games: [{ champion: 122, games: 6, wins: 4 }] },
    { name: 'Fog', role: 'JUNGLE', games: [{ champion: 254, games: 4, wins: 1 }] },
    { name: 'Fox', role: 'MIDDLE', games: [] },
    { name: 'Fir', role: 'BOTTOM', games: [] },
    { name: 'Fen', role: 'UTILITY', games: [] },
  ],
}

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let neon: Neon
let server: Awaited<ReturnType<Neon['listen']>>
let running: Running[]
test.beforeAll(async () => {
  neon = await createNeon()
  server = await neon.listen()
})
test.afterAll(async () => {
  await server.stop()
  await neon.close()
})
test.beforeEach(async () => {
  await neon.reset()
  riot = await startFakeRiot()
  running = []
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
})

async function start(folder = newFolder()) {
  const started = await launch(folder, riot.url, { LTP_SHARED_URL: server.url })
  running.push(started)
  return started
}
const exchange = async (...pages: Page[]) => {
  // Twice: the first can join one that began by itself before the others had written.
  for (const page of [...pages, ...pages]) await page.evaluate(() => window.api.checkCode())
}
/** Nothing goes between the apps meanwhile, also not by itself. */
async function cutOffFromEachOther(work: () => Promise<void>) {
  neon.offline = true
  await work()
  neon.offline = false
}
const enterCode = async (page: Page, code: string) => expect(await page.evaluate((code) => window.api.enterCode(code), code)).toMatchObject({ ok: true })

/** The app of Pico, who has all teams and looks after the database, and the one of Ada, which has nothing but a key and a code. */
async function two() {
  const pico = riot.player('Pico', 'EUW', 'euw1', { tier: 'DIAMOND', rank: 'II', leaguePoints: 40 })
  for (let n = 0; n < 6; n++) riot.play([pico], { championId: 266, role: 'TOP', win: n % 2 === 0, startedAt: Date.now() - (n + 1) * 3_600_000 })
  const folder = newFolder()
  await seedTeams(folder, riot, [OURS, LAWINE])
  const boss = await start(folder)
  await connect(boss.page)
  await addAccount(boss.page, 'Pico#EUW')
  await updated(boss.page)
  const codes = await boss.page.evaluate(async (login) => {
    await window.api.openOwner(login)
    await window.api.setUpTables()
    const codes: Record<string, string> = {}
    for (const { id, name } of (await window.api.getTeams(null)).own!.players) {
      const made = await window.api.makeCodeFor({ player: id })
      if (made.ok) codes[name] = made.code
    }
    await window.api.closeOwner()
    return codes
  }, OWNER_LOGIN)
  const friend = await start()
  await connect(friend.page)
  const join = async () => {
    await enterCode(boss.page, codes.Pico!)
    await exchange(boss.page)
    await enterCode(friend.page, codes.Ada!)
    await exchange(friend.page)
  }
  return { boss, friend, join, codes }
}
/** As if it was typed in the form. */
const rename = (page: Page, from: string, to: string) =>
  page.evaluate(
    async ([from, to]) => {
      const team = (await window.api.getTeams(null)).enemies.find(({ players }) => players.some(({ name }) => name === from))!
      const players = team.players.map(({ id, name, me, captain, chosen, accounts }) => ({ id, name: name === from ? to! : name, me, captain, ...chosen, riotIds: accounts.map(({ name, tag }) => `${name}#${tag}`) }))
      await window.api.saveTeam({ id: team.id, kind: 'enemy', name: team.name, region: 'euw1', players })
    },
    [from, to],
  )
/** In whichever language the app is: both pages have the same name in each. */
async function open(page: Page, name: 'Teams' | 'Matches') {
  await page.getByRole('group').getByRole('button', { name: 'Team', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
}
/** Both sizes in both languages. `back`: the way to the picture, because the app begins anew for another language. */
async function look(app: ElectronApplication, page: Page, name: string, back: () => Promise<void>) {
  if (!process.env.LTP_SHOTS) return
  await shoot(app, page, `${name}-en`)
  await showGerman(page)
  await back()
  await shoot(app, page, `${name}-de`)
  await page.evaluate(() => window.api.setLanguage('en'))
  await page.reload()
  await resize(app, 1366, 768)
  await back()
}

test('@spec SCOUT-003.S4 TEAM-007.S6 the name of our own team stands everywhere, also in the app of the other', async () => {
  const { boss, friend, join } = await two()
  await openTeamPage(boss.page, 'Teams')
  await teamRow(boss.page, say('teams.own')).click()
  await boss.page.getByRole('region', { name: say('teams.own'), exact: true }).getByRole('button', { name: say('teams.change'), exact: true }).click()
  const form = boss.page.locator('.teams-form')
  const name = form.getByLabel(say('teams.form.name'), { exact: true })
  await expect(name).toHaveAttribute('placeholder', say('teams.own'))
  await name.fill('Alpenfalken')
  await shoot(boss.app, boss.page, 'own-name-form')
  await form.getByRole('button', { name: say('teams.form.save'), exact: true }).click()
  await join()

  const { app, page } = friend
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Alpenfalken').click()
  await expect(page.getByRole('region', { name: 'Alpenfalken', exact: true }).getByRole('heading', { level: 2 })).toHaveText('Alpenfalken')
  await expect(teamRow(page, say('teams.own'))).toHaveCount(0)
  await shoot(app, page, 'own-name-teams')
  await openAnalysis(page, 'players', 'Lawine')
  await expect(page.getByLabel(say('ana.first'), { exact: true }).locator('option:checked')).toHaveText('Alpenfalken')
  await shoot(app, page, 'own-name-faceoff')
  await openTeamPage(page, 'Matches')
  await page.locator('.history').getByRole('button', { name: /Lawine/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: say('match.title', { us: 'Alpenfalken', name: 'Lawine' }) })).toBeVisible()
  await shoot(app, page, 'own-name-match')
})

test('@spec TEAM-007.S3 TEAM-007.S6 TEAM-007.S7 TEAM-007.S8 what one of us entered stands in the app of the other, with the champion pool', async () => {
  const { boss, friend, join } = await two()
  // Without a code nothing says who changed something, and deleting is for good.
  await openTeamPage(boss.page, 'Teams')
  await teamRow(boss.page, 'Lawine').click()
  await expect(playersOf(boss.page, 'Lawine')).toBeVisible()
  await expect(boss.page.locator('.changedBy')).toHaveCount(0)
  await boss.page.evaluate(async () => {
    await window.api.addToPool(266, 'main', 'TOP')
    await window.api.rateChampion(266, 4)
    await window.api.savePlan(103, 20, 'Only for myself')
    await window.api.setPoolStatus(20, 'bad')
  })
  await join()

  const { app, page } = friend
  await openTeamPage(page, 'Teams')
  const own = page.getByRole('region', { name: say('teams.own'), exact: true })
  await expect(own.locator('.teams-who')).toHaveText(['Pico', 'Ada', 'Nova'])
  await expect(namesIn(enemyList(page))).toHaveText(['Lawine'])
  await expect(own.locator('.changedBy')).toContainText(say('entries.changed.by', { name: 'Pico', at: '' }))
  // "Me" is who the code was made for.
  expect((await page.evaluate(() => window.api.getState())) as object).toMatchObject({ accounts: [{ name: 'Ada' }] })
  await openTeamPage(page, 'Matches')
  await expect(page.locator('.history')).toContainText('Lawine')

  await openTeamPage(page, 'Teams')
  await own.getByRole('button', { name: 'Pico', exact: true }).click()
  const pool = page.getByRole('region', { name: say('entries.pool.champions'), exact: true })
  await expect(pool.getByRole('row').nth(1)).toHaveText(/Aatrox.*Main, Top.*4\/5/)
  await expect(pool.getByRole('row').nth(2)).toHaveText(/Ahri.*Learning, goal 20/)
  await expect(pool.getByRole('row').nth(3)).toHaveText(/Nunu & Willump.*Bad at it/)
  await expect(pool.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByText('Only for myself')).toHaveCount(0)
  await look(app, page, 'shared-pool', async () => {
    await open(page, 'Teams')
    await page.locator('.teams-list [data-side=us]').click()
    await page.locator('button.teams-who', { hasText: 'Pico' }).click()
    await page.locator('.sharedPool').waitFor()
  })
})

test('@spec TEAM-007.S1 TEAM-007.S2 whoever was overtaken reads once by whom, on the page of the team and of the match', async () => {
  const { boss, friend, join } = await two()
  await join()
  const { app, page } = friend
  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Lawine').click()
  const team = playersOf(page, 'Lawine')
  const line = page.locator('.overtaken')
  const says = say('entries.overtaken.this', { name: 'Pico' })
  await expect(team.locator('.changedBy')).toBeVisible()
  await expect(line).toHaveText('')

  const ban = (page: Page, champion: number) =>
    page.evaluate(async (champion) => {
      const { id, games } = (await window.api.getFixtures()).fixtures[0]!
      await window.api.saveGame(id, { ...games[0]!, log: [{ kind: 'ban', side: 'us', champion }] })
    }, champion)
  await cutOffFromEachOther(async () => {
    await rename(page, 'Fog', 'Fogg')
    await ban(page, 64)
    await rename(boss.page, 'Fog', 'Nebel')
    await ban(boss.page, 266)
  })
  await exchange(boss.page, page)
  await expect(team.locator('.teams-who')).toHaveText(['Foe', 'Nebel', 'Fox', 'Fir', 'Fen'])
  await expect(line).toContainText(says)
  await expect(team.locator('.changedBy')).toContainText(say('entries.changed.by', { name: 'Pico', at: '' }))
  await look(app, page, 'shared-team', async () => {
    await open(page, 'Teams')
    await teamRow(page, 'Lawine').click()
    await line.getByRole('button').waitFor()
  })
  await line.getByRole('button', { name: say('entries.overtaken.read') }).click()
  await expect(line).toHaveText('')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  const openMatch = async () => {
    await open(page, 'Matches')
    await page.locator('.history').getByRole('button', { name: /Lawine/ }).first().click()
  }
  await openMatch()
  await expect(line).toContainText(say('entries.overtaken.match', { name: 'Pico' }))
  await expect(page.locator('.changedBy')).toContainText(say('entries.changed.by', { name: 'Pico', at: '' }))
  await look(app, page, 'shared-match', async () => {
    await openMatch()
    await line.getByRole('button').waitFor()
  })
  await line.getByRole('button', { name: say('entries.overtaken.read') }).click()
  await expect(line).toHaveText('')
  // Once is enough.
  await page.reload()
  await openMatch()
  await expect(page.locator('.changedBy')).toBeVisible()
  await expect(line).toHaveText('')

  // Labels and rules have no page for each of them: it stands at the head of their page.
  const made = await page.evaluate(async () => {
    const label = await window.api.saveOwnLabel(null, 'Poke', 'Hits from far away')
    await window.api.saveRule(null, ['front'], ['afar'])
    const rule = (await window.api.getSynergyRules()).rules.find(({ they, we }) => they.join() === 'front' && we.join() === 'afar')
    return { label: 'id' in label ? label.id : '', rule: rule!.id }
  })
  await exchange(page, boss.page)
  const change = (page: Page, name: string, we: string) =>
    page.evaluate(
      async ({ label, rule, name, we }) => {
        await window.api.saveOwnLabel(label, name, 'Hits from far away')
        await window.api.saveRule(rule, ['front'], [we])
      },
      { ...made, name, we },
    )
  await cutOffFromEachOther(async () => {
    await change(page, 'Long range', 'fight')
    await change(boss.page, 'Siege', 'control-strong')
  })
  await exchange(boss.page, page)
  const nav = page.getByRole('navigation')
  const openLabels = () => nav.getByRole('button', { name: /^Champion[ -][Ll]abels$/ }).click()
  await openLabels()
  await expect(line).toContainText(say('entries.overtaken.labels', { name: 'Pico' }))
  await look(app, page, 'shared-labels', async () => {
    await open(page, 'Teams')
    await openLabels()
    await line.getByRole('button').waitFor()
  })
  await line.getByRole('button', { name: say('entries.overtaken.read') }).click()
  await expect(line).toHaveText('')
  await nav.getByRole('button', { name: say('nav.synergies'), exact: true }).click()
  await page.getByRole('group', { name: say('syn.parts') }).getByRole('button', { name: say('syn.part.rules'), exact: true }).click()
  await expect(line).toContainText(say('entries.overtaken.rules', { name: 'Pico' }))
  if (process.env.LTP_SHOTS) await shoot(app, page, 'shared-rules-en')
  await line.getByRole('button', { name: say('entries.overtaken.read') }).click()
  await expect(line).toHaveText('')
  // The one who was newer is told nothing.
  await exchange(boss.page)
  await openTeamPage(boss.page, 'Teams')
  await teamRow(boss.page, 'Lawine').click()
  await expect(boss.page.locator('.changedBy')).toContainText(say('entries.changed.me', { at: '' }))
  await expect(boss.page.locator('.overtaken')).toHaveText('')
})

test('@spec TEAM-007.S10 a form and notes that stand open keep what somebody else changed meanwhile', async () => {
  const { boss, friend, join } = await two()
  await join()
  await openTeamPage(boss.page, 'Teams')
  await teamRow(boss.page, 'Lawine').click()
  await playersOf(boss.page, 'Lawine').getByRole('button', { name: say('teams.change'), exact: true }).click()
  const field = (n: number) => boss.page.getByLabel(say('teams.form.playerName', { n }), { exact: true })
  await expect(field(2)).toHaveValue('Fog')
  await rename(friend.page, 'Fog', 'Nebel')
  await exchange(friend.page, boss.page)
  // What stands in the form is left alone while somebody types there.
  await field(1).fill('Foehn')
  await expect(field(2)).toHaveValue('Fog')
  await boss.page.getByRole('button', { name: say('teams.form.save'), exact: true }).click()
  await expect(playersOf(boss.page, 'Lawine').locator('.teams-who')).toHaveText(['Foehn', 'Nebel', 'Fox', 'Fir', 'Fen'])

  const open = async (page: Page) => {
    await openAnalysis(page, 'prep', 'Lawine')
    return page.getByRole('textbox', { name: say('prep.notes', { name: 'Lawine' }) })
  }
  const isSaved = (page: Page) => expect(page.locator('.notes header [role=status]')).toHaveText(say('prep.saved'))
  const [ours, theirs] = [await open(boss.page), await open(friend.page)]
  await ours.fill('They ban Lux. Foe plays safe.')
  await isSaved(boss.page)
  await exchange(boss.page, friend.page)
  await expect(theirs).toHaveValue('They ban Lux. Foe plays safe.')
  // The words of the other come in while this one is still there, and the caret stays behind "safe".
  await ours.press('ArrowLeft')
  await theirs.fill('They always ban Lux. Foe plays safe.')
  await isSaved(friend.page)
  await exchange(friend.page, boss.page)
  await expect(ours).toHaveValue('They always ban Lux. Foe plays safe.')
  await expect(ours).toBeFocused()
  await boss.page.keyboard.type(' at six')
  await expect(ours).toHaveValue('They always ban Lux. Foe plays safe at six.')
  await isSaved(boss.page)
  await exchange(boss.page, friend.page)
  await expect(theirs).toHaveValue('They always ban Lux. Foe plays safe at six.')
})

test('@spec TEAM-003.S6 the code of somebody else is only used after a question', async () => {
  const { boss, codes } = await two()
  const { app, page } = boss
  const open = async () => {
    await page.getByRole('button', { name: /^(Settings|Einstellungen)$/ }).click()
    await page.locator('input[type=password][id]').first().waitFor()
  }
  await open()
  const input = page.getByLabel(say('sharing.code'), { exact: true })
  const submit = page.locator('form').filter({ has: input }).getByRole('button', { name: say('setup.key.submit') })
  await input.fill(codes.Ada!)
  await submit.click()
  const dialog = page.getByRole('dialog', { name: say('sharing.you', { name: 'Ada' }) })
  await expect(dialog).toBeVisible()
  await look(app, page, 'shared-you', async () => {
    await open()
    await page.locator('form input[type=password][maxlength="4000"]').first().fill(codes.Ada!)
    await page.locator('form input[type=password][maxlength="4000"]').first().press('Enter')
    await page.getByRole('dialog').waitFor()
  })
  if (process.env.LTP_SHOTS) return
  await dialog.getByRole('button', { name: say('sharing.you.no'), exact: true }).click()
  await expect(dialog).toHaveCount(0)
  const player = () => page.evaluate(async () => ((await window.api.getState()) as { sharing?: { name: string } | null }).sharing?.name ?? null)
  expect(await player()).toBeNull()
  await submit.click()
  await dialog.getByRole('button', { name: say('sharing.you.yes'), exact: true }).click()
  await expect.poll(player).toBe('Ada')
})

test('@spec TEAM-007.S4 what somebody deleted goes at the others, and anybody brings it back', async () => {
  const { boss, friend, join } = await two()
  await join()
  const { app, page } = friend
  await openTeamPage(boss.page, 'Teams')
  await openTeamPage(page, 'Teams')
  await expect(page.locator('.deleted')).toHaveCount(0)
  await teamRow(page, 'Lawine').click()
  await chooseInMenu(page, 'Lawine', say('teams.delete'))
  const dialog = page.getByRole('dialog', { name: say('teams.delete.title', { name: 'Lawine' }) })
  await expect(dialog).toContainText(TEXTS.en['entries.delete']!.replace('{{n}}', '30'))
  await expect(dialog).not.toContainText(say('teams.delete.final'))
  await dialog.getByRole('button', { name: say('teams.delete.yes'), exact: true }).click()
  await expect(teamRow(page, 'Lawine')).toHaveCount(0)
  await exchange(page, boss.page)
  await expect(teamRow(boss.page, 'Lawine')).toHaveCount(0)

  const list = boss.page.locator('.deleted')
  const show = () => list.getByRole('button', { expanded: false }).click()
  const showIn = (page: Page, name: 'Teams' | 'Matches') => async () => {
    await open(page, name)
    await page.locator('.deleted').getByRole('button', { expanded: false }).click()
  }
  await show()
  await expect(list.getByRole('listitem')).toHaveText(/Lawine.*by Ada/)
  await look(boss.app, boss.page, 'shared-deleted', showIn(boss.page, 'Teams'))
  await list.getByRole('button', { name: say('entries.deleted.back.label', { name: 'Lawine' }), exact: true }).click()
  await expect(playersOf(boss.page, 'Lawine').locator('.teams-who')).toHaveText(['Foe', 'Fog', 'Fox', 'Fir', 'Fen'])
  await expect(list).toHaveCount(0)
  await exchange(boss.page, page)
  await expect(teamRow(page, 'Lawine')).toBeVisible()

  // A match, by the one who deleted it.
  await openTeamPage(page, 'Matches')
  const card = page.getByRole('article').filter({ hasText: 'Lawine' })
  await card.getByRole('button', { name: /^Delete the match against Lawine/ }).click()
  await card.getByRole('group').getByRole('button', { name: say('match.delete'), exact: true }).click()
  await expect(page.locator('.history')).toHaveCount(0)
  await exchange(page)
  await page.locator('.deleted').getByRole('button', { expanded: false }).click()
  await expect(page.locator('.deleted').getByRole('listitem')).toContainText(say('entries.deleted.me'))
  await look(app, page, 'shared-deleted-match', showIn(page, 'Matches'))
  await page.locator('.deleted').getByRole('button', { name: /^Bring back Lawine/ }).click()
  await expect(page.locator('.history')).toContainText('Lawine')
  await expect(page.locator('.deleted')).toHaveCount(0)
  expect((await page.evaluate(() => window.api.getFixtures())).fixtures.map(({ date }) => date)).toEqual([dayIn(7)])
  expect(await cutOff(page)).toEqual([])
})

const openMatch = async (page: Page) => {
  await open(page, 'Matches')
  // Not the button before it, which would set it live.
  await page.locator('.history .toGame').first().click()
  await page.locator('.stage').waitFor()
}
const writes = (page: Page) => page.locator('.writes')
const youWrite = (page: Page) => page.locator('.youWrite')
const bans = (page: Page) => page.getByRole('group', { name: say('match.bans.us'), exact: true })
const banOf = (page: Page, champion: string) => bans(page).getByRole('button', { name: say('match.ban.set', { champion }), exact: true })
/** Without "Update" or a click. The logic tests measure how long it takes at the most. */
const BY_ITSELF = { timeout: 15_000 }

test('@spec TEAM-008.S1 TEAM-008.S2 TEAM-008.S3 TEAM-008.S5 what one of us enters in a live draft stands at the other, who can take over', async () => {
  const { boss, friend, join } = await two()
  await join()
  const { app, page } = friend
  const live = (page: Page) => page.locator('.live .liveOpen')
  await openMatch(boss.page)
  await boss.page.getByRole('button', { name: say('live.set'), exact: true }).click()
  await openMatch(page)
  await expect(live(page)).toContainText('Lawine', BY_ITSELF)
  // Opening it takes nothing.
  for (const each of [boss.page, page]) await expect(writes(each)).toHaveText('')
  await expect(draftField(page)).toBeFocused()
  await page.keyboard.type('Lu')

  await enterDraft(boss.page, ['Ahri'])
  await expect(youWrite(boss.page)).toHaveText(say('entries.writes.me'), BY_ITSELF)
  await expect(writes(page)).toContainText(say('entries.writes.other', { name: 'Pico' }), BY_ITSELF)
  await expect(banOf(page, 'Ahri')).toBeVisible(BY_ITSELF)
  // Everything that enters something is locked, and nothing else.
  await expect(draftField(page)).toHaveCount(0)
  await expect(banOf(page, 'Ahri')).toBeDisabled()
  for (const name of [say('match.result.won'), say('match.game.add'), say('match.undo'), say('match.first.us')]) await expect(page.getByRole('button', { name })).toBeDisabled()
  await expect(page.getByRole('button', { name: /^Delete the match against Lawine/ })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: say('match.fearless') })).toBeDisabled()
  await expect(page.getByRole('button', { name: say('match.when'), exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: say('match.prepare'), exact: true })).toBeEnabled()
  // No button takes what was meant for the field.
  await expect(page.locator('.phase strong')).toBeFocused()
  expect(await cutOff(page)).toEqual([])
  await look(app, page, 'live-watching', () => openMatch(page))
  await open(page, 'Matches')
  const card = page.getByRole('article').filter({ hasText: 'Lawine' })
  await expect(card).toContainText(say('entries.writes.list', { name: 'Pico' }))
  await expect(card.getByRole('button', { name: /^Delete the match/ })).toBeDisabled()
  await look(app, page, 'live-list', () => open(page, 'Matches'))

  await openMatch(page)
  await page.getByRole('button', { name: say('entries.writes.take'), exact: true }).click()
  await expect(youWrite(page)).toHaveText(say('entries.writes.me'), BY_ITSELF)
  await expect(draftField(page)).toBeFocused()
  await enterDraft(page, ['Zed'])
  await expect(writes(boss.page)).toContainText(say('entries.writes.other', { name: 'Ada' }), BY_ITSELF)
  await expect(boss.page.getByRole('group', { name: say('match.bans.them'), exact: true }).getByRole('button', { name: say('match.ban.set', { champion: 'Zed' }), exact: true })).toBeVisible(BY_ITSELF)
  await look(app, page, 'live-writing', async () => {
    await openMatch(page)
    // The page was loaded anew, so nobody writes until something is entered.
    await page.locator('.tools [data-result=won]').click()
    await expect(youWrite(page)).not.toHaveText('', BY_ITSELF)
  })

  // Whoever leaves the match gives it up, and a click of the other is enough.
  await open(page, 'Teams')
  await expect(writes(boss.page)).toHaveText('', BY_ITSELF)
  await expect(draftField(boss.page)).toBeVisible()
  await enterDraft(boss.page, ['Lux'])
  await expect(youWrite(boss.page)).toHaveText(say('entries.writes.me'), BY_ITSELF)

  // Somebody who only watches closes it for themselves, and who writes for all.
  await page.getByRole('button', { name: say('live.close'), exact: true }).click()
  await expect(live(page)).toHaveCount(0)
  await page.waitForTimeout(7_000)
  await expect(live(boss.page)).toHaveCount(1)
})

test('@spec TEAM-008.S4 TEAM-008.S6 without a connection the page says since when it stands still, and who was too late reads whose version counts', async () => {
  const { boss, friend, join } = await two()
  await join()
  const { app, page } = friend
  await openMatch(boss.page)
  await openMatch(page)
  await enterDraft(boss.page, ['Ahri'])
  await expect(banOf(page, 'Ahri')).toBeVisible(BY_ITSELF)
  neon.offline = true
  await expect(writes(page)).toContainText(/^No connection since \d.* This is what Pico had entered by then\./, BY_ITSELF)
  await expect(writes(boss.page)).toContainText(/^You write\. No connection since/, BY_ITSELF)
  await expect(banOf(page, 'Ahri')).toBeVisible()
  await look(app, page, 'live-cut', async () => {
    await openMatch(page)
    await page.locator('.writes button').waitFor()
  })
  await shoot(boss.app, boss.page, 'live-cut-writing-en')
  await page.getByRole('button', { name: say('entries.writes.take'), exact: true }).click().catch(() => undefined)
  await enterDraft(page, ['Lux'])
  await enterDraft(boss.page, ['Zed'])
  neon.offline = false
  await expect(writes(page)).toContainText(say('entries.writes.other', { name: 'Pico' }), { timeout: 70_000 })
  await expect(page.locator('.overtaken')).toContainText(say('entries.overtaken.match', { name: 'Pico' }), BY_ITSELF)
  await expect(banOf(page, 'Ahri')).toBeVisible()
  await expect(page.getByRole('button', { name: say('match.ban.set', { champion: 'Zed' }), exact: true })).toBeVisible(BY_ITSELF)
  await expect(page.getByRole('button', { name: say('match.ban.set', { champion: 'Lux' }), exact: true })).toHaveCount(0)
  await shoot(app, page, 'live-overtaken-en')
})

test('@spec TEAM-011.S6 what arrives stands on the open page without a click, and what is being typed stays', async () => {
  const { boss, friend, join } = await two()
  await join()
  const { page } = friend
  const nav = page.getByRole('navigation')

  await openTeamPage(page, 'Teams')
  await teamRow(page, 'Lawine').click()
  await playersOf(page, 'Lawine').getByRole('button', { name: say('teams.change'), exact: true }).click()
  const name = page.locator('.teams-form').getByLabel(say('teams.form.name'), { exact: true })
  await name.fill('Lawinen')
  await boss.page.evaluate(() => window.api.saveTeam({ id: null, kind: 'enemy', name: 'Murmeltiere', region: 'euw1', players: [{ id: null, name: 'Kauz', me: false, role: null, substitute: false, riotIds: ['Kauz#EUW'] }] }))
  await expect(teamRow(page, 'Murmeltiere')).toBeVisible({ timeout: 40_000 })
  await expect(name).toHaveValue('Lawinen')
  await expect(name).toBeFocused()
  await page.locator('.teams-form').getByRole('button', { name: say('account.cancel'), exact: true }).click()
  await page.getByRole('button', { name: say('teams.leave.yes'), exact: true }).click()

  await nav.getByRole('button', { name: say('nav.labels'), exact: true }).click()
  await boss.page.evaluate(() => window.api.saveOwnLabel(null, 'Siege', 'Hits from far away'))
  await expect(page.getByRole('main')).toContainText('Siege', { timeout: 40_000 })

  await nav.getByRole('button', { name: say('nav.synergies'), exact: true }).click()
  await page.getByRole('group', { name: say('syn.parts') }).getByRole('button', { name: say('syn.part.rules'), exact: true }).click()
  const rules = page.getByRole('main').getByRole('listitem')
  await expect(rules.first()).toBeVisible()
  const before = await rules.count()
  await boss.page.evaluate(() => window.api.saveRule(null, ['front'], ['afar']))
  await expect.poll(() => rules.count(), { timeout: 40_000 }).toBeGreaterThan(before)

  await openTeamPage(page, 'Teams')
  await page.locator('.teams-list [data-side=us]').click()
  await page.locator('button.teams-who', { hasText: 'Pico' }).click()
  await boss.page.evaluate(() => window.api.addToPool(266, 'main', 'TOP'))
  await expect(page.locator('.sharedPool')).toContainText('Aatrox', { timeout: 40_000 })
})
