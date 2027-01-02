import { expect, test, type Locator, type Page } from '@playwright/test'
import { momentOf } from '../../src/core/leagueMatch'
import { people, primeMatchPage, primeTeamPage, SECRET, type FakeSide } from '../leaguePages'
import { openStore } from '../../src/data/store'
import { dataFile, launch } from './helpers'
import { AATROX, ENEMY, JINX, LEE, LEONA, NO_BANS, played, seedMatches, VIKTOR } from './draftSeed'
import { cutOff, dayIn, enemyList, newTeam, openAnalysis, openTeamPage, pasteField, resize, say, seedTeams, shoot, showGerman, teamRow, withSeed, type SeedTeam } from './teamSeed'

/** Seven, as they are registered at a league. */
const WOLVES: SeedTeam = {
  kind: 'own',
  name: 'own',
  players: [
    { name: 'Steinbock', role: 'TOP', games: [played(AATROX, 3, 2)] },
    { name: 'Zimtstern', role: 'JUNGLE', games: [played(LEE, 3, 2)] },
    { name: 'Halm', role: 'MIDDLE', games: [played(VIKTOR, 3, 2)] },
    { name: 'Arve', role: 'BOTTOM', games: [played(JINX, 3, 1)] },
    { name: 'Moos', role: 'UTILITY', games: [played(LEONA, 3, 1)] },
    { name: 'Enzian', role: 'MIDDLE', substitute: true, games: [played(AATROX, 3, 1)] },
    { name: 'Distel', role: 'UTILITY', substitute: true, games: [] },
  ],
}
const idsOf = ({ players }: SeedTeam, count = players.length) => players.slice(0, count).map(({ name }) => `${name}#EUW`)
const OURS: FakeSide = { number: 501, name: 'Gletscherwölfe' }
const FALCONS: FakeSide = { number: 502, name: 'Alpenfalken' }
const evening = (days: number, time = '20:00') => momentOf(dayIn(days), time)!

/** Pastes a copied page as Ctrl+V does: with its marks, and with what can be read of it. */
async function pastePage(field: Locator, html: string) {
  await field.evaluate((element, html) => {
    const data = new DataTransfer()
    data.setData('text/html', html)
    data.setData('text', new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '')
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, html)
}
const newMatch = (page: Page) => page.getByRole('form', { name: say('matches.new') })
const pageField = (page: Page) => newMatch(page).locator('.pageField')
const create = (page: Page) => newMatch(page).getByRole('button', { name: say('matches.new'), exact: true })
const who = (scope: Page | Locator, team: string) => scope.locator('.whoPlays').filter({ hasText: say('five.title', { name: team }), visible: true })
const toList = async (page: Page) => {
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(newMatch(page)).toBeVisible()
}

test('@spec IMP-001.S1 IMP-001.S2 IMP-001.S3 IMP-001.S8 IMP-006.S4 IMP-007.S1 IMP-007.S2 IMP-007.S4 the page of a team fills the form, and later brings it up to date', async () => {
  const { app, page, stop } = await withSeed(async () => {})
  try {
    await openTeamPage(page, 'Teams')
    await newTeam(page).click()
    const form = page.getByRole('region', { name: say('teams.new') })
    const field = pasteField(form)
    await pastePage(field, '<p>Cookies and weather</p>'.repeat(80))
    await expect(form.locator('.teams-page')).toContainText('Ctrl+A')
    await expect(field).toHaveValue('')
    // A profile of the same site, with the accounts of whoever copied it.
    await pastePage(field, `<a href="https://www.primeleague.gg/users/9">Me</a><p>Somebody#EUW</p>${'<p>About me and my tickets</p>'.repeat(50)}`)
    await expect(form.locator('.teams-page')).toContainText(say('league.nothing'))
    await expect(field).toHaveValue('')
    await expect(form.locator('.teams-entry tbody tr')).toHaveCount(0)
    const seven = [...people('Granitkopf#EUW', 'Lawine#EUW', 'Quarz#EUW', 'Firn#EUW', 'Nebelhorn#EUW', 'Mürmel Tier#1234'), { name: 'Wiesel', riotId: null }]
    await pastePage(field, primeTeamPage({ number: 502, name: 'Alpenfalken', members: seven }))
    await expect(form.getByLabel(say('teams.form.name'))).toHaveValue('Alpenfalken')
    await expect(field).toHaveValue('')
    await expect(form.locator('.teams-entry tbody tr')).toHaveCount(6)
    await expect(form).toContainText('Mürmel Tier#1234')
    await expect(form.locator('.teams-page')).toContainText(say('teams.page.without', { names: 'Wiesel' }))
    await expect(form.locator('.freshTag')).toHaveCount(0)
    expect(await page.content()).not.toContain(SECRET)
    await shoot(app, page, 'team-new')
    await form.getByRole('button', { name: say('teams.form.save') }).click()
    await expect(form).toHaveCount(0)

    // The same page later: the form of the team opens by itself.
    await newTeam(page).click()
    await pastePage(pasteField(form), primeTeamPage({ number: 502, name: 'Alpenfalken', members: people('Granitkopf#EUW', 'Lawine#EUW', 'Quarz#EUW', 'Firn#EUW', 'Nebelhorn#EUW', 'Dachs#EUW') }))
    const change = page.getByRole('region', { name: say('teams.form.change', { name: 'Alpenfalken' }) })
    await expect(change.locator('.teams-entry tbody tr')).toHaveCount(7)
    await expect(change.locator('.freshTag')).toHaveCount(1)
    await expect(change.locator('.teams-page')).toContainText('Mürmel Tier')
    await pastePage(pasteField(change), primeTeamPage({ number: 503, name: 'Bergwoelfe', members: people('Fossil#EUW') }))
    await expect(change.locator('.teams-page')).toContainText(say('teams.page.other', { name: 'Bergwoelfe' }))
    await shoot(app, page, 'team-other')
    await expect(change.locator('.teams-entry tbody tr')).toHaveCount(7)
    await shoot(app, page, 'team-again')
    await change.getByRole('button', { name: say('teams.page.gone.remove') }).click()
    await expect(change.locator('.teams-entry tbody tr')).toHaveCount(6)
    await change.getByRole('button', { name: say('teams.form.save') }).click()
    await expect(change).toHaveCount(0)
    await expect(enemyList(page).locator('.teams-row')).toHaveCount(1)
  } finally {
    await stop()
  }
})

test('@spec IMP-002.S1 IMP-002.S2 IMP-002.S4 IMP-002.S5 IMP-004.S1 IMP-004.S6 IMP-004.S3 MATCH-001.S3 from the page of a match to the match, with its time and both line-ups', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [WOLVES]))
  try {
    await openTeamPage(page, 'Matches')
    await expect(newMatch(page)).toContainText(say('matches.noTeam'))
    const at = evening(5)
    // Nobody of ours is on it, and the app does not know the name of our team there.
    await pastePage(pageField(page), primeMatchPage({ at, sides: [OURS, { ...FALCONS, five: idsOf(ENEMY, 5) }] }))
    await expect(newMatch(page)).toContainText(say('league.ours'))
    await shoot(app, page, 'match-ours')
    await newMatch(page).getByRole('button', { name: 'Gletscherwölfe' }).click()
    await expect(newMatch(page)).toContainText('Alpenfalken')
    await expect(newMatch(page).getByLabel(say('matches.time'))).toHaveValue('20:00')
    await expect(newMatch(page).getByLabel(say('matches.date'))).toHaveValue(dayIn(5))
    await expect(newMatch(page)).toContainText('Best of 3')
    await expect(newMatch(page)).toContainText('Prime League')
    await expect(pageField(page)).toHaveValue('')
    await shoot(app, page, 'match-new')
    await create(page).click()

    const league = page.locator('.fromLeague')
    await expect(league).toContainText(say('league.missing', { name: say('teams.own') }))
    await expect(page.locator('.when')).toContainText('20:00')
    await shoot(app, page, 'match-open')
    // Another match changes nothing.
    await pastePage(league.locator('.pageField'), primeMatchPage({ number: 7002, at: evening(9), sides: [OURS, { number: 503, name: 'Bergwoelfe' }] }))
    await expect(league).toContainText(say('league.problem.other'))
    const five = ['Steinbock', 'Zimtstern', 'Enzian', 'Arve', 'Moos'].map((name) => `${name}#EUW`)
    await pastePage(league.locator('.pageField'), primeMatchPage({ at, sides: [{ ...OURS, five }, { ...FALCONS, five: idsOf(ENEMY, 5) }] }))
    await expect(league).toContainText(say('league.read'))
    await expect(league).not.toContainText(say('league.missing', { name: say('teams.own') }))
    await expect(who(page, say('teams.own')).locator('summary')).toContainText('Enzian')
    await expect(who(page, say('teams.own')).locator('summary')).not.toContainText('Halm')

    // From the list, the same page leads to the same match. Now it knows who we are.
    await toList(page)
    await pastePage(pageField(page), primeMatchPage({ at, sides: [{ ...OURS, five }, { ...FALCONS, five: idsOf(ENEMY, 5) }] }))
    await expect(league).toBeVisible()
    await toList(page)
    await expect(page.locator('.matches .match')).toHaveCount(1)
    await openTeamPage(page, 'Teams')
    await teamRow(page, 'Alpenfalken').click()
    await expect(page.locator('.teams-who')).toHaveCount(5)
  } finally {
    await stop()
  }
})

test('@spec IMP-002.S3 IMP-002.S7 IMP-007.S1 without a line-up the form asks for the page of the team, in the same field', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [WOLVES]))
  try {
    await openTeamPage(page, 'Matches')
    await pastePage(pageField(page), '<p>Something else</p>')
    await expect(newMatch(page)).toContainText('Ctrl+A')
    await shoot(app, page, 'match-how')
    await pastePage(pageField(page), primeMatchPage({ at: evening(5), sides: [{ ...OURS, five: idsOf(WOLVES, 5) }, FALCONS] }))
    await expect(newMatch(page)).toContainText(say('league.needsTeam', { name: 'Alpenfalken' }))
    await expect(create(page)).toHaveAttribute('aria-disabled', 'true')
    await shoot(app, page, 'match-needs')
    await pastePage(pageField(page), primeTeamPage({ number: 503, name: 'Bergwoelfe', members: people('Fossil#EUW') }))
    await expect(newMatch(page)).toContainText(say('league.otherTeam', { name: 'Bergwoelfe', foe: 'Alpenfalken' }))
    await pastePage(pageField(page), primeTeamPage({ number: 502, name: 'Alpenfalken', members: [...people(...idsOf(ENEMY)), { name: 'Wiesel', riotId: null }] }))
    await expect(newMatch(page)).toContainText(say('league.foe.created', { name: 'Alpenfalken', n: 6 }))
    await create(page).click()
    await expect(newMatch(page)).toContainText('Wiesel')
    await newMatch(page).getByRole('button', { name: say('matches.open') }).click()
    await expect(page.locator('.fromLeague')).toBeVisible()
  } finally {
    await stop()
  }
})

test('@spec IMP-003.S1 IMP-003.S2 IMP-003.S4 a match by hand has a time if somebody enters one', async () => {
  const { page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [WOLVES, { ...ENEMY, inDays: null }]))
  try {
    await openTeamPage(page, 'Matches')
    await newMatch(page).getByLabel(say('matches.date')).fill(dayIn(4))
    await create(page).click()
    const when = page.locator('.when')
    await expect(when).not.toContainText(':')
    await when.getByRole('button').click()
    await when.getByLabel(say('matches.time')).fill('19:30')
    await when.locator('.primary').click()
    await expect(when).toContainText('19:30')
    await when.getByRole('button').click()
    await when.locator('input[type=date]').fill(dayIn(6))
    await when.locator('.primary').click()
    await expect(when).toContainText('19:30')
    await toList(page)
    await expect(page.locator('.matches .match')).toContainText('19:30')
  } finally {
    await stop()
  }
})

test('@spec IMP-008.S1 IMP-008.S4 IMP-008.S10 IMP-009.S6 IMP-010.S1 IMP-010.S2 the matches of the Alpine League come by themselves', async () => {
  const falcons = { slug: 'alpenfalken', name: 'Alpenfalken', riotIds: idsOf(ENEMY, 5) }
  const wolves = { slug: 'gletscherwoelfe', name: 'Gletscherwölfe', riotIds: idsOf(WOLVES) }
  const { app, folder, riot, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [WOLVES]))
  let next: Awaited<ReturnType<typeof launch>> | undefined
  const match = { id: '11111111-2222-3333-4444-555555555555', at: evening(8), sides: [wolves, falcons] as [typeof wolves, typeof falcons] }
  riot.sources.alpine = { ...riot.sources.alpine, teams: [wolves, falcons], matches: [match] }
  try {
    await openTeamPage(page, 'Matches')
    const line = page.locator('.alpine')
    await expect(line).toContainText(say('league.alpine.none'))
    await shoot(app, page, 'alpine-none')
    await line.getByRole('button').click()
    await page.getByRole('button', { name: /^Edit|^Change/ }).first().click()
    const form = page.locator('.teams-form')
    const link = form.getByLabel(say('teams.form.alpine'))
    await link.fill('https://www.alpineleague.gg/teams')
    await form.getByRole('button', { name: say('teams.form.save') }).click()
    await expect(form).toContainText(say('teams.problem.alpine'))
    await link.fill('https://www.alpineleague.gg/team/gletscherwoelfe')
    await shoot(app, page, 'alpine-link')
    await form.getByRole('button', { name: say('teams.form.save') }).click()
    await expect(form).toHaveCount(0)
    await openTeamPage(page, 'Matches')
    const card = page.locator('.matches .match')
    await expect(card).toContainText('Alpenfalken', { timeout: 25_000 })
    await expect(card.locator('.freshTag')).toHaveText(say('league.fresh', { league: 'Alpine League' }))
    await expect(line).toContainText('looked at', { timeout: 25_000 })
    await expect(line.getByRole('button')).toHaveAttribute('aria-disabled', 'true')
    await shoot(app, page, 'alpine-list')

    // Our own change stays, until we say otherwise.
    await card.getByRole('button', { name: /Alpenfalken/ }).first().click()
    const when = page.locator('.when')
    await when.getByRole('button').click()
    await when.locator('input[type=date]').fill(dayIn(9))
    await when.locator('.primary').click()
    await expect(when).toContainText('20:00')
    const offer = page.locator('.fromLeague .offer')
    await expect(offer).toContainText('20:00')
    await shoot(app, page, 'alpine-offer')
    await offer.getByRole('button', { name: /^Take over/ }).click()
    await expect(offer).toHaveCount(0)
    await toList(page)
    await expect(card.locator('.freshTag')).toHaveCount(0)
    await stop({ keepRiot: true })

    // Two days later the league has moved it.
    const opened = openStore(dataFile(folder), 'drizzle')
    if (!opened.ok) throw new Error(opened.problem)
    await opened.store.leagues.saveLook({ off: false, at: Date.now() - 2 * 24 * 60 * 60_000, team: wolves.slug })
    opened.store.close()
    riot.sources.alpine.matches = [{ ...match, at: evening(10, '21:00') }]
    next = await launch(folder, riot.url)
    await openTeamPage(next.page, 'Matches')
    await next.page.locator('.alpine').getByRole('button').click()
    await expect(next.page.locator('.matches .match')).toContainText('21:00', { timeout: 25_000 })
    await next.page.locator('.matches .match').getByRole('button', { name: /Alpenfalken/ }).first().click()
    await expect(next.page.locator('.fromLeague')).toContainText(/Moved from .* to .*21:00/)
    await shoot(next.app, next.page, 'alpine-moved')
  } finally {
    await (next ?? { stop }).stop()
    riot.close()
  }
})

test('@spec IMP-005.S1 IMP-005.S2 IMP-005.S3 IMP-005.S4 IMP-004.S1 out of seven, five are chosen, here or for the match', async () => {
  const five = { ...ENEMY, players: ENEMY.players.slice(0, 5), together: [] }
  const { app, page, stop } = await withSeed(async (folder, riot) => {
    await seedTeams(folder, riot, [WOLVES, five])
    await seedMatches(folder, 'Alpenfalken', [{ days: 3, games: [{ log: NO_BANS }] }])
  })
  try {
    await openAnalysis(page, 'players', 'Alpenfalken')
    await expect(page.locator('.whoPlays')).toHaveCount(1)
    const ours = who(page, say('teams.own'))
    await ours.locator('summary').click()
    await expect(ours.getByRole('checkbox')).toHaveCount(7)
    await expect(ours.getByRole('checkbox', { checked: true })).toHaveCount(5)
    await expect(ours.getByRole('checkbox', { name: /Enzian/ })).toBeDisabled()
    await shoot(app, page, 'five-facts')
    await ours.getByRole('checkbox', { name: /Halm/ }).click()
    await expect(ours.getByRole('checkbox', { name: /Enzian/ })).toBeEnabled()
    await ours.getByRole('checkbox', { name: /Enzian/ }).click()
    await expect(ours.locator('summary')).toContainText('Enzian')
    await expect(ours.locator('summary')).not.toContainText('Halm')
    await expect(page.locator('.comparison')).toContainText('Enzian')
    await ours.getByRole('button', { name: /^Keep for the match/ }).click()
    await expect(ours.getByRole('button', { name: /^Keep for the match/ })).toHaveCount(0)

    await openTeamPage(page, 'Matches')
    await page.locator('.matches .match').getByRole('button', { name: /Alpenfalken/ }).first().click()
    const onMatch = who(page, say('teams.own'))
    await expect(onMatch).toContainText('Enzian')
    await onMatch.locator('summary').click()
    await shoot(app, page, 'five-match')
    // Two for one role, and none for another.
    await onMatch.getByRole('checkbox', { name: /Arve/ }).click()
    await onMatch.getByRole('checkbox', { name: /Halm/ }).click()
    await expect(onMatch).toContainText(say('five.open', { role: say('role.BOTTOM') }))
    await shoot(app, page, 'five-open')
  } finally {
    await stop()
  }
})

test('@spec NFR-INTL-001 IMP-007.S3 in German everything fits, also in the smallest window', async () => {
  const { app, page, stop } = await withSeed((folder, riot) => seedTeams(folder, riot, [WOLVES]))
  try {
    await showGerman(page)
    await resize(app, 960, 600)
    await page.getByRole('group', { name: 'Bereich' }).getByRole('button', { name: 'Team', exact: true }).click()
    await page.getByRole('navigation').getByRole('button', { name: 'Matches', exact: true }).click()
    const field = page.locator('.new .pageField')
    await pastePage(field, primeMatchPage({ at: evening(5), lang: 'en', sides: [OURS, { ...FALCONS, name: 'Alpenfalken vom Hinteren Gletscher', five: idsOf(ENEMY, 5) }] }))
    await page.locator('.new .ours').getByRole('button').first().click()
    await expect(page.locator('.new')).toContainText('Alpenfalken vom Hinteren Gletscher')
    expect(await cutOff(page)).toEqual([])
    await shoot(app, page, 'de-new')
    await page.locator('.new .primary').click()
    await expect(page.locator('.fromLeague')).toContainText('Lineup')
    await resize(app, 960, 600)
    expect(await cutOff(page)).toEqual([])
    await shoot(app, page, 'de-open')
  } finally {
    await stop()
  }
})
