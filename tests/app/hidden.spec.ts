import { expect, test } from '@playwright/test'
import { enterKey, GOOD_KEY, launch, newFolder, startFakeRiot } from './helpers'

test('tests never show a window', async () => {
  const riot = await startFakeRiot()
  const { app, page, stop } = await launch(newFolder(), riot.url)
  await enterKey(page, GOOD_KEY)
  await expect(page.getByRole('dialog', { name: 'Add account' })).toBeVisible()
  const shown = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.isVisible() || w.isFocused()))
  expect(await shown()).toEqual([false])
  expect((await page.screenshot()).length).toBeGreaterThan(5_000)
  await stop()
  riot.close()
})
