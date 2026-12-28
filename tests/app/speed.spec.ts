import { expect, test, type Page } from '@playwright/test'
import { connect, launch, newFolder, startFakeRiot } from './helpers'
import { seed } from './seed'

/** From each change of a control until the page with the answer is drawn. */
function measure(page: Page, control: string, values: string[]) {
  return page.evaluate(
    async ([control, values]) => {
      const main = document.querySelector('main')!
      const measured: number[] = []
      for (const value of values) {
        await new Promise((done) => setTimeout(done, 200))
        const select = document.querySelector<HTMLSelectElement>(`select[aria-label="${control}"]`)!
        // The chosen value itself changes at once, so only what is calculated counts.
        const shown = () => main.querySelector('.sides')!.textContent! + main.querySelector('.breakdown')!.textContent!
        const before = shown()
        const start = performance.now()
        select.value = value
        select.dispatchEvent(new Event('change', { bubbles: true }))
        while (shown() === before) {
          if (performance.now() - start > 5_000) throw new Error(`${control} ${value} changed nothing`)
          await new Promise(requestAnimationFrame)
        }
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        measured.push(performance.now() - start)
      }
      return measured
    },
    [control, values] as const,
  )
}

test('@spec NFR-PERF-001.S1 NFR-PERF-001.S2 NFR-PERF-001.S3 POOL-001 POOL-005 with 5,000 matches the numbers follow a click within 200 ms', async () => {
  test.setTimeout(120_000)
  const riot = await startFakeRiot()
  const folder = newFolder()
  const players = ['A', 'B', 'C'].map((name) => riot.player(name))
  const ids = Array.from({ length: 5_000 }, (_, i) =>
    riot.play([players[i % 3]!], { startedAt: Date.now() - (5_000 - i) * 3_600_000, win: i % 7 < 3 + (i % 3), queue: i % 5 ? 420 : 440, role: ['TOP', 'MIDDLE', 'UTILITY'][i % 4] ?? '' }),
  )
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  // The gold is still being loaded, which is the harder case.
  await seed(folder, riot, players, ids, false)

  const { page, stop } = await launch(folder, riot.url)
  await expect(page.getByRole('main')).toContainText(/3 accounts, 5.000 games/)
  await expect(page.getByRole('contentinfo')).toContainText('Updated just now')
  await expect(page.getByRole('contentinfo')).toContainText('Gold at 15 min')

  /** From the click until the new numbers are drawn. */
  const times = await page.evaluate(async () => {
    const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))
    const strip = () => document.querySelector('.numbers')!.textContent! + document.querySelector('main header')!.textContent!
    const measured: number[] = []
    for (const box of [...document.querySelectorAll<HTMLInputElement>('.who input')]) {
      // Off and on again.
      for (let i = 0; i < 4; i++) {
        await pause(200)
        const before = strip()
        const start = performance.now()
        box.click()
        while (strip() === before) await new Promise(requestAnimationFrame)
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        measured.push(performance.now() - start)
      }
    }
    return measured
  })
  console.log(`accounts, ms: ${times.map(Math.round).join(' ')}`)
  expect(Math.max(...times)).toBeLessThan(200)

  await page.getByRole('button', { name: 'Statistics', exact: true }).click()
  await expect(page.locator('.breakdown')).toBeVisible()
  const own = page.getByLabel('Champion', { exact: true }).locator('option')
  const mostPlayed = await own.evaluateAll((options) => [1, 2, 0].map((index) => (options[index] as HTMLOptionElement).value))
  for (const [control, values] of [
    ['Period', ['days60', 'all', 'days30', 'all']],
    ['Queue', ['flex', 'solo', '']],
    ['Role', ['MIDDLE', 'TOP', '']],
    ['Group by', ['opponent', 'role', 'account', 'champion']],
    ['Kind of opponent', ['jungler', 'any', 'duo', 'lane']],
    ['Champion', mostPlayed],
  ] as const) {
    const times = await measure(page, control, [...values])
    console.log(`${control}, ms: ${times.map(Math.round).join(' ')}`)
    expect(Math.max(...times), control).toBeLessThan(200)
  }

  /** From the click on the most played champion until its page is drawn, each kind of opponent in turn. */
  const opened: number[] = []
  for (const kind of ['lane', 'any', 'duo']) {
    await page.getByLabel('Kind of opponent').selectOption(kind)
    await page.getByRole('button', { name: 'Overview' }).click()
    await expect(page.getByRole('region', { name: 'Most played' })).toBeVisible()
    await page.waitForTimeout(200)
    opened.push(
      await page.evaluate(async () => {
        const start = performance.now()
        document.querySelector<HTMLButtonElement>('.most button.champion')!.click()
        while (!document.querySelector('.situations')) await new Promise(requestAnimationFrame)
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return performance.now() - start
      }),
    )
  }
  console.log(`champion, ms: ${opened.map(Math.round).join(' ')}`)
  expect(Math.max(...opened)).toBeLessThan(200)

  /** From the click in the sidebar until the champions of the pool are drawn. */
  const pool: number[] = []
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'Overview' }).click()
    await expect(page.getByRole('region', { name: 'Most played' })).toBeVisible()
    await page.waitForTimeout(200)
    pool.push(
      await page.evaluate(async () => {
        const link = [...document.querySelectorAll<HTMLButtonElement>('nav button')].find((each) => each.textContent === 'Champion pool')!
        const start = performance.now()
        link.click()
        while (!document.querySelector('.champs .rating')) {
          if (performance.now() - start > 5_000) throw new Error('the champion pool did not open')
          await new Promise(requestAnimationFrame)
        }
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return performance.now() - start
      }),
    )
  }
  console.log(`champion pool, ms: ${pool.map(Math.round).join(' ')}`)
  expect(Math.max(...pool)).toBeLessThan(200)

  /** From the click in the sidebar until the numbers of the page are drawn. */
  for (const [name, drawn] of [['Counter pick', '.detail'], ['Matchups', '.detail']] as const) {
    const times: number[] = []
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: 'Overview' }).click()
      await expect(page.getByRole('region', { name: 'Most played' })).toBeVisible()
      await page.waitForTimeout(200)
      times.push(
        await page.evaluate(async ([name, drawn]) => {
          const link = [...document.querySelectorAll<HTMLButtonElement>('nav button')].find((each) => each.textContent === name)!
          const start = performance.now()
          link.click()
          while (!document.querySelector(drawn)) {
            if (performance.now() - start > 5_000) throw new Error(`${name} did not open`)
            await new Promise(requestAnimationFrame)
          }
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
          return performance.now() - start
        }, [name, drawn] as const),
      )
    }
    // With the own results and without them.
    times.push(
      ...(await page.evaluate(async () => {
        const measured: number[] = []
        const parts = () => document.querySelector('.parts h3')!.textContent
        for (let i = 0; i < 4; i++) {
          await new Promise((done) => setTimeout(done, 200))
          const before = parts()
          const start = performance.now()
          document.querySelector<HTMLInputElement>('.tick input')!.click()
          while (parts() === before) {
            if (performance.now() - start > 5_000) throw new Error('the tick changed nothing')
            await new Promise(requestAnimationFrame)
          }
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
          measured.push(performance.now() - start)
        }
        return measured
      })),
    )
    console.log(`${name}, ms: ${times.map(Math.round).join(' ')}`)
    expect(Math.max(...times), name).toBeLessThan(200)
  }
  await page.getByRole('button', { name: 'Champion pool', exact: true }).click()
  await expect(page.locator('.champs .rating').first()).toBeVisible()

  /** From the click on a rating until what is calculated from it is drawn: giving it and taking it away. */
  const rated = await page.evaluate(async () => {
    const measured: number[] = []
    const row = document.querySelector('.champs .rating')!.closest('tr')!
    const check = () => row.querySelector('.check')!.textContent
    for (let i = 0; i < 4; i++) {
      await new Promise((done) => setTimeout(done, 200))
      const before = check()
      const start = performance.now()
      row.querySelectorAll<HTMLButtonElement>('.rating button')[4]!.click()
      while (check() === before) {
        if (performance.now() - start > 5_000) throw new Error('the rating changed nothing')
        await new Promise(requestAnimationFrame)
      }
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      measured.push(performance.now() - start)
    }
    return measured
  })
  console.log(`rating, ms: ${rated.map(Math.round).join(' ')}`)
  expect(Math.max(...rated)).toBeLessThan(200)
  await stop()
  riot.close()
})
