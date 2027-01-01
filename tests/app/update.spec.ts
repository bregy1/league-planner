import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { addAccount, firstKey, launch, listen, newFolder, startFakeRiot, updated, type Running } from './helpers'
import { cutOff, showGerman } from './teamSeed'

/** The one that is being built. */
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }

let riot: Awaited<ReturnType<typeof startFakeRiot>>
let releases: Awaited<ReturnType<typeof startReleases>>
let folder: string
let running: Running[]

/** Stands in for the releases on GitHub. */
async function startReleases() {
  const state = { version: null as string | null, broken: false, gone: false, unfinished: false, loading: null as number | null }
  const { server, url } = await listen((_request, response) => {
    if (state.broken) return response.writeHead(503).end('no')
    response.writeHead(200).end(JSON.stringify({ version: state.version, gone: state.gone, unfinished: state.unfinished, loading: state.loading }))
  })
  return Object.assign(state, { url, close: () => server.close() })
}

test.beforeEach(async () => {
  riot = await startFakeRiot()
  releases = await startReleases()
  folder = newFolder()
  running = []
})
test.afterEach(async () => {
  for (const { stop } of running) await stop()
  riot.close()
  releases.close()
})

async function start(more: Record<string, string> = { LTP_UPDATE_URL: releases.url }) {
  const started = await launch(folder, riot.url, more)
  running.push(started)
  return started
}

/** At half a screen nothing is cut off. With `LTP_SHOTS` there is a picture of each width. */
async function fits({ app, page }: Running, name: string) {
  for (const width of [1920, 1366, 960]) {
    await app.evaluate(({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, 700), width)
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
    expect(await cutOff(page)).toEqual([])
    if (!['ready', 'gone'].includes(name)) await page.locator('.panel.updates').evaluate((box) => box.scrollIntoView({ block: 'end' }))
    if (process.env.LTP_SHOTS) await page.screenshot({ path: `${process.env.LTP_SHOTS}/${name}-${width}.png` })
  }
}

const settings = (page: Running['page']) => page.getByRole('contentinfo').getByRole('button', { name: 'Settings' }).click()

test('@spec SET-024.S5 started from the source it says so and never looks', async () => {
  const { page } = await start({})
  await firstKey(page)
  await page.keyboard.press('Escape')
  await settings(page)
  const box = page.locator('.panel.updates')
  await expect(box).toContainText(`Version ${version}`)
  await expect(box).toContainText('Started from the source')
  await expect(box.getByRole('button')).toHaveCount(0)
})

test('@spec SET-024.S4 SET-024.S8 the settings name the version and the last look, and "Check now" looks', async () => {
  const started = await start()
  const { page } = started
  await firstKey(page)
  await page.keyboard.press('Escape')
  await settings(page)
  const box = page.locator('.panel.updates')
  await expect(box).toContainText(`Version ${version}`)
  await expect(box).toContainText('Not checked yet')
  const check = box.getByRole('button', { name: 'Check now' })

  releases.broken = true
  await check.focus()
  await page.keyboard.press('Enter')
  await expect(box.getByRole('alert')).toContainText('The update did not work')
  await expect(box).toContainText('Not checked yet')

  Object.assign(releases, { broken: false, unfinished: true })
  await check.click()
  await expect(box.getByRole('alert')).toHaveText('A new version is on its way, but its files are not on GitHub yet. Try again in a few minutes.')
  await fits(started, 'unfinished')

  releases.unfinished = false
  await check.click()
  await expect(box).toContainText('Last checked just now')
  await expect(box).toContainText('This is the newest version.')
  await expect(box.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('contentinfo')).not.toContainText('is downloaded')
  await fits(started, 'settings')
})

test('@spec SET-024.S1 SET-024.S2 the status bar offers to install, which waits for the match that is being loaded', async () => {
  const player = riot.player('Player')
  for (let i = 0; i < 8; i++) riot.play([player], { startedAt: Date.now() - (i + 1) * 3_600_000 })
  const started = await start()
  const { app, page } = started
  await firstKey(page)
  releases.version = '1.2.0'
  riot.slow = 700
  await addAccount(page, 'Player#EUW')
  const bar = page.getByRole('contentinfo')
  await expect(bar).toContainText(/[1-6] of 8 loaded/, { timeout: 20_000 })
  await settings(page)
  await page.locator('.panel.updates').getByRole('button', { name: 'Check now' }).click()
  await expect(bar).toContainText('Version 1.2.0 is downloaded')
  const installed = () => app.evaluate(() => (globalThis as { installed?: number }).installed ?? 0)
  // Nothing restarts by itself.
  expect(await installed()).toBe(0)
  await fits(started, 'ready')

  const restart = bar.getByRole('button', { name: 'Install' })
  await restart.focus()
  await page.keyboard.press('Enter')
  await expect(bar.getByRole('button', { name: 'Installing' })).toBeDisabled()
  await expect.poll(installed).toBe(1)
  // Every match that was asked for is stored, also the one that was on its way, and no further one is asked for.
  const stored = async () => Number.parseInt((await bar.getByText(/match(es)? stored/).textContent())!)
  const asked = riot.matchRequests().length
  expect(asked).toBeLessThan(8)
  await expect.poll(stored).toBe(asked)
  await page.waitForTimeout(2_000)
  expect(riot.matchRequests()).toHaveLength(asked)

  // After the restart loading goes on.
  riot.slow = 0
  await running.pop()!.stop()
  const again = await start()
  await updated(again.page)
  await expect(again.page.getByRole('contentinfo')).toContainText('8 matches stored')
})

test('@spec SET-024.S1 SET-024.S3 SET-024.S9 a bar shows the download, then nothing happens until "Install"', async () => {
  const started = await start()
  const { app, page } = started
  await firstKey(page)
  await page.keyboard.press('Escape')
  await settings(page)
  const box = page.locator('.panel.updates')
  const bar = page.getByRole('contentinfo')
  Object.assign(releases, { version: '1.2.0', loading: 7 })
  await box.getByRole('button', { name: 'Check now' }).click()
  for (const place of [box, bar]) {
    await expect(place.getByRole('progressbar', { name: 'Downloading version 1.2.0' })).toHaveAttribute('value', '7')
    await expect(place).toContainText('7%')
  }
  releases.loading = 64
  for (const place of [box, bar]) await expect(place.getByRole('progressbar')).toHaveAttribute('value', '64')
  await expect(page.getByRole('button', { name: 'Install' })).toHaveCount(0)
  await fits(started, 'download')

  releases.loading = null
  await expect(box).toContainText('Version 1.2.0 is downloaded. Installing closes the app and opens it again.')
  await expect(bar).toContainText('Version 1.2.0 is downloaded')
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await fits(started, 'downloaded')
  const installed = () => app.evaluate(() => (globalThis as { installed?: number }).installed ?? 0)
  expect(await installed()).toBe(0)

  // In German, with the longer words.
  await showGerman(page)
  await bar.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(box).toContainText('Version 1.2.0 ist heruntergeladen. Zum Installieren schliesst sich die App und öffnet sich wieder.')
  await fits(started, 'downloaded-de')
  await box.getByRole('button', { name: 'Installieren' }).click()
  await expect.poll(installed).toBe(1)
})

test('@spec SET-024.S6 with the loaded file gone, "Install" keeps the app open and offers the download again', async () => {
  releases.version = '9.9.9'
  releases.gone = true
  const started = await start()
  const { app, page } = started
  await firstKey(page)
  await page.keyboard.press('Escape')
  await settings(page)
  const box = page.locator('.panel.updates')
  await box.getByRole('button', { name: 'Check now' }).click()
  const bar = page.getByRole('contentinfo')
  await bar.getByRole('button', { name: 'Install' }).click()
  await expect(bar.getByRole('alert')).toHaveText('The downloaded version is gone')
  expect(await app.evaluate(() => (globalThis as { installed?: number }).installed ?? 0)).toBe(0)
  await fits(started, 'gone')

  releases.gone = false
  await bar.getByRole('button', { name: 'Download again' }).focus()
  await page.keyboard.press('Enter')
  await expect(bar).toContainText('Version 9.9.9 is downloaded')

  // The release is taken back: nothing is offered any more.
  releases.version = null
  await box.getByRole('button', { name: 'Check now' }).click()
  await expect(box).toContainText('newest version')
  await expect(bar.getByRole('button', { name: 'Install' })).toHaveCount(0)
})

test('@spec SET-024.S4 the last look is still known after the next start', async () => {
  const first = await start()
  await firstKey(first.page)
  await first.page.keyboard.press('Escape')
  await settings(first.page)
  await first.page.locator('.panel.updates').getByRole('button', { name: 'Check now' }).click()
  await expect(first.page.locator('.panel.updates')).toContainText('Last checked')
  await running.pop()!.stop()

  const { page } = await start()
  await settings(page)
  await expect(page.locator('.panel.updates')).toContainText('Last checked')
})
