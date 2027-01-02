// How the app works its numbers out (SCR-maths, the second section of SCR-docs).
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { PULL } from '../../src/core/pool'
import { AHEAD } from '../../src/core/advice'
import { connect, launch, newFolder, startFakeRiot, type Running } from './helpers'
import { cutOff, openTeamPage, resize, say, shoot, showGerman, TEXTS } from './teamSeed'

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let running: Running | undefined

test.beforeEach(async () => {
  riot = await startFakeRiot()
})
test.afterEach(async () => {
  await running?.stop()
  running = undefined
  riot.close()
})

const TOPICS = ['pool', 'counters', 'blind', 'gaps', 'bans', 'pick', 'lanes', 'synergies', 'strengths', 'live', 'tournament', 'modes', 'reality'] as const

/** The app with a key and nothing else, and no internet from then on. */
async function open(): Promise<{ app: ElectronApplication; page: Page }> {
  running = await launch(newFolder(), riot.url)
  await connect(running.page)
  riot.offline = true
  await openTeamPage(running.page, 'Docs')
  await topic(running.page, 'pool').click()
  return running
}
const topic = (page: Page, id: (typeof TOPICS)[number]) => page.getByRole('group', { name: say('docs.topics') }).getByRole('button', { name: say(`maths.topic.${id}`), exact: true })
const question = (page: Page, id: (typeof TOPICS)[number]) => page.getByRole('heading', { level: 2, name: say(`maths.question.${id}`), exact: true })

test('@spec SET-018.S1 SET-018.S3 SET-018.S4 SET-018.S5 one topic at a time, chosen again, and each seen without scrolling', async () => {
  const { app, page } = await open()
  await resize(app, 1366, 768)
  for (const id of TOPICS) {
    await topic(page, id).click()
    await expect(question(page, id)).toBeVisible()
    await expect(page.locator('.topic').getByRole('heading', { level: 2 })).toHaveCount(1)
    await expect(page.locator('.steps tbody tr').first()).toBeVisible()
    // The question, the formula and the whole example are in the window.
    for (const part of [question(page, id), page.locator('.formulas'), page.locator('.steps tbody tr').last(), page.locator('.unknowns')]) {
      await expect(part, id).toBeInViewport({ ratio: 1 })
    }
    await expect(page.locator('.worked header .hint')).toContainText('invented')
    await shoot(app, page, `maths-${id}`)
    await resize(app, 1366, 768)
    expect(await cutOff(page), id).toEqual([])
  }
  await topic(page, 'blind').click()
  await page.getByRole('navigation').getByRole('button', { name: 'Champion labels', exact: true }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Docs', exact: true }).click()
  await expect(question(page, 'blind')).toBeVisible()
  await expect(topic(page, 'blind')).toHaveAttribute('aria-pressed', 'true')
})

test('@spec SET-018.S2 SET-019.S1 SET-019.S2 SET-019.S3 the steps show their numbers, and the fixed numbers theirs', async () => {
  const { app, page } = await open()
  await resize(app, 1366, 768)
  const row = (name: string) => page.locator('.steps tbody tr').filter({ has: page.getByRole('rowheader', { name, exact: true }) })
  await expect(row(say('maths.pool.s.weigh')).locator('td.number')).toHaveText('15 wins in 25 games')
  await expect(row(say('maths.pool.s.start')).locator('td.number')).toHaveText('52.9%')
  await expect(row(say('maths.pool.s.estimate')).locator('td.number')).toHaveText('53.7%')
  const number = (id: string) => page.locator(`[data-number=${id}]`)
  await expect(number('pull').getByRole('rowheader')).toHaveText(`${PULL} games`)
  await expect(number('pull')).toContainText('measured')
  await expect(number('pull')).toContainText('3,883 matches')
  await expect(number('age')).toContainText('judgement')
  await topic(page, 'gaps').click()
  await expect(row(say('maths.gaps.s.answer')).locator('td.number')).toHaveText('+1.2')
  await expect(row(say('maths.gaps.s.first')).locator('td.number')).toHaveText('18')
  await expect(number('gapCounts').getByRole('rowheader')).toHaveText('10 games')
  await topic(page, 'pick').click()
  await expect(number('ahead').getByRole('rowheader')).toHaveText(`${AHEAD} points`)
  await expect(number('matchups')).toContainText('study')
  await expect(page.locator('.steps tbody tr').last().locator('td.number')).toHaveText('Ahri')
  await topic(page, 'lanes').click()
  await expect(row(say('maths.lanes.s.call')).locator('td.number')).toHaveText(say('laneMap.call.hard-winning'))
  await expect(number('volatile').getByRole('rowheader')).toHaveText('× 1.5 · × 1.25')
  await topic(page, 'synergies').click()
  await expect(row(say('maths.synergies.s.sure')).locator('td.number')).toHaveText(say('syn.sure.solid'))
  await expect(number('synHalf').getByRole('rowheader')).toHaveText("2'000 games")
  await topic(page, 'strengths').click()
  await expect(row(say('maths.strengths.s.verdict')).locator('td.number')).toHaveText(say('strengths.verdict.weakness'))
  await expect(row(say('maths.strengths.s.first')).locator('td.number')).toHaveText(say('strengths.cs10'))
  await expect(number('strRule').getByRole('rowheader')).toHaveText('20 games · 0.15 · 0.10')
  await expect(page.locator('.formulas')).toContainText('from 20 games (solo kills 40) and 0.15 on')
  await expect(number('strSolo').getByRole('rowheader')).toHaveText('40 games')
})

test('@spec SET-018 SET-019 nothing is cut off in either size and either language', async () => {
  test.setTimeout(90_000)
  const { app, page } = await open()
  for (const language of ['en', 'de'] as const) {
    if (language === 'de') {
      await showGerman(page)
      await page.getByRole('group', { name: TEXTS.de['nav.area']! }).getByRole('button', { name: 'Team', exact: true }).click()
      await page.getByRole('navigation').getByRole('button', { name: TEXTS.de['nav.docs']!, exact: true }).click()
    }
    for (const id of TOPICS) {
      await page.getByRole('group', { name: TEXTS[language]['docs.topics'] }).getByRole('button', { name: TEXTS[language][`maths.topic.${id}`], exact: true }).click()
      for (const [width, height] of [[960, 600], [1366, 768]] as const) {
        await resize(app, width, height)
        await expect.poll(() => cutOff(page), `${language} ${id} ${width}`).toEqual([])
      }
      if (language === 'de') await shoot(app, page, `maths-de-${id}`)
    }
  }
})
