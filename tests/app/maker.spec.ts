// The last line of the settings. spec: SET-029
import { expect, test, type Page } from '@playwright/test'
import { fingerprint } from '../../src/main/friends'
import { addAccount, connect, launch, newFolder, startFakeRiot, updated } from './helpers'
import { cutOff, resize, shoot, showGerman, TEXTS } from './teamSeed'

const { en, de } = TEXTS
const settings = (page: Page) => page.locator('footer [data-page=settings]').click()

/** An app with the account Steinbock#EUW. */
async function started(friend: string) {
  const riot = await startFakeRiot()
  riot.player('Steinbock')
  const { app, page, stop } = await launch(newFolder(), riot.url, { LTP_FRIENDS: fingerprint({ name: friend, tag: 'EUW' }) })
  await connect(page)
  await addAccount(page, 'Steinbock#EUW')
  await updated(page)
  return { app, page, maker: page.locator('.maker'), stop: async () => { await stop(); riot.close() } }
}

test('@spec SET-029.S1 SET-029.S2 SET-029.S5 a friend is asked, and each answer has its own', async () => {
  const { app, page, maker, stop } = await started('steinbock')
  await settings(page)
  await expect(maker).toContainText(en['maker.by']!)
  expect(await maker.evaluate((line) => line.parentElement!.lastElementChild === line)).toBe(true)
  const know = maker.getByRole('button', { name: en['maker.know']! })
  await know.click()
  await expect(maker.getByRole('button', { name: en['maker.yes']!, exact: true })).toBeFocused()
  await maker.scrollIntoViewIfNeeded()
  await shoot(app, page, 'maker-asked')
  await page.keyboard.press('Enter')
  await expect(maker.getByRole('status')).toHaveText(en['maker.yes.answer']!)
  await expect(maker.getByRole('button')).toHaveCount(0)
  await shoot(app, page, 'maker-yes')

  await page.getByRole('navigation').getByRole('button', { name: en['nav.pool']!, exact: true }).click()
  await settings(page)
  await know.click()
  await maker.getByRole('button', { name: en['maker.no']!, exact: true }).click()
  await expect(maker.getByRole('status')).toHaveText(en['maker.no.answer']!)

  // The page is loaded anew and begins with the Profile.
  await showGerman(page)
  await settings(page)
  await resize(app, 960, 700)
  await expect(maker).toContainText(de['maker.by']!)
  expect(await cutOff(page)).toEqual([])
  await shoot(app, page, 'maker-german')
  await stop()
})

test('@spec SET-029.S3 nobody else gets a hint', async () => {
  const { page, maker, stop } = await started('Gämse')
  await settings(page)
  await expect(maker).toHaveText(en['maker.by']!)
  // The answer of the app has arrived, and still nothing.
  expect(await page.evaluate(() => window.api.isFriend())).toBe(false)
  await expect(maker.getByRole('button')).toHaveCount(0)
  await stop()
})
