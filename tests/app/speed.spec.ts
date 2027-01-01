import { expect, test, type Page } from '@playwright/test'
import { openStore } from '../../src/data/store'
import type { Role } from '../../src/core/match'
import { connect, dataFile, launch, newFolder, startFakeRiot } from './helpers'
import { seed, seedPublic } from './seed'
import { champions, openTeamPage, say, seedKits, seedTeams, type SeedTeam } from './teamSeed'

/** Pairs of the champions the own team plays, with the general strength of each. */
async function seedPairNumbers(folder: string) {
  const champions = [122, 266, 157, 238, 517]
  await seedPublic(folder, ROLES.flatMap((role) => champions.map((champion) => [champion, role, { [412]: [1, 1] }] as [number, Role, Record<number, [number, number]>])))
  const opened = openStore(dataFile(folder), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const now = Date.now()
  for (const championId of champions) {
    for (const role of ROLES) {
      for (const partnerRole of ROLES.filter((each) => each !== role)) {
        const stats = champions.filter((partnerId) => partnerId !== championId).map((partnerId) => ({ championId, role, partnerId, partnerRole, games: 3_000, wins: 1_500 + (partnerId % 90) + 40 * ROLES.indexOf(role), patch: '16.24' }))
        await opened.store.saveSynergy({ championId, role, partnerRole, askedAt: now, loadedAt: now, patch: '16.24', newerSince: null }, stats, now)
      }
    }
  }
  opened.store.close()
}

/** spec: STAT-039 — the page Strengths: from the click until all its boxes are drawn. Opened, then other roles, queues and periods. */
function measureStrengths(page: Page) {
  return page.evaluate(async () => {
    const main = document.querySelector('main')!
    const measured: Record<string, number[]> = {}
    const shown = <T extends Element>(what: string) => [...main.querySelectorAll<T>(what)].filter((each) => each.checkVisibility())
    // The chosen value itself changes at once, so only what is calculated counts.
    const numbers = () => shown('.measures tbody').map((each) => each.textContent).join()
    async function time(name: string, click: () => void, done: () => unknown) {
      await new Promise((end) => setTimeout(end, 200))
      const start = performance.now()
      click()
      while (!done()) {
        if (performance.now() - start > 5_000) throw new Error(`${name} changed nothing`)
        await new Promise(requestAnimationFrame)
      }
      await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
      ;(measured[name] ??= []).push(performance.now() - start)
    }
    async function changes(name: string, click: () => void) {
      const before = numbers()
      await time(name, click, () => numbers() && numbers() !== before)
    }
    const nav = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('nav button')].find((each) => each.textContent === text)!
    await time('strengths opened', () => nav('Strengths').click(), numbers)
    for (let i = 0; i < 2; i++) {
      await time('profile again', () => nav('Profile').click(), () => shown('.record').length > 0)
      await time('strengths again', () => nav('Strengths').click(), numbers)
    }
    const role = (index: number) => shown<HTMLButtonElement>('.roles button')[index]!
    for (const index of [1, 2, 0]) await changes('role', () => role(index).click())
    const queue = (index: number) => shown<HTMLButtonElement>('[role="tab"]')[index]!
    for (const index of [1, 2, 0]) await changes('queue', () => queue(index).click())
    // The period is a panel, its single choices in the order of `PERIODS`: 30 days, 60 days, the season, everything.
    const period = (index: number) => shown('.periodButton')[0]!.nextElementSibling!.querySelectorAll<HTMLInputElement>('input[type="radio"]')[index]!
    for (const index of [1, 3, 0, 3]) await changes('period', () => period(index).click())
    return measured
  })
}

const ROLES = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const
/** Three teams of five players with 100 games on five champions each, the next one with a whole season of 600. In the own team one player stands for the own accounts. */
const TEAMS: SeedTeam[] = [
  ...['Alpenfalken', 'Bergwoelfe', 'Gratlaeufer'].map((name, team): SeedTeam => ({
    ...{ kind: 'enemy', name, inDays: 3 + team },
    players: ROLES.map((role, i) => ({
      ...{ name: `Gast ${team}${i}`, role },
      games: [122, 266, 157, 238, 517].map((champion, n) => ({ champion, games: (30 - n * 5) * (team === 0 ? 6 : 1), wins: (15 - n * 2) * (team === 0 ? 6 : 1) })),
    })),
  })),
  // spec: SCOUT-009 — two years of opponents in the archive.
  ...Array.from({ length: 60 }, (_, i): SeedTeam => ({
    ...{ kind: 'enemy', name: `Alt ${i}`, inDays: -20 - i },
    players: ROLES.map((role) => ({ name: `Alt ${i}${role[0]}`, role, games: [] })),
  })),
  {
    ...{ kind: 'own', name: 'own' },
    players: [
      { name: 'Ich', role: 'TOP', me: true, games: [] },
      ...ROLES.slice(1).map((role, i) => ({ name: `Wir ${i}`, role, games: [122, 266, 157, 238, 517].map((champion, n) => ({ champion, games: 30 - n * 5, wins: 15 - n * 2 })) })),
    ],
  },
]

/** spec: SCOUT — from a click in the area Team until the page has followed: its pages, a player, a highlight, and everything in a draft. */
function measureTeam(page: Page) {
  return page.evaluate(async (ownTeam) => {
    const main = () => document.querySelector('main')!
    const button = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('nav button')].find((each) => each.textContent === text)!
    const measured: Record<string, number[]> = {}
    async function time(name: string, click: () => void, done: () => unknown) {
      await new Promise((end) => setTimeout(end, 200))
      const start = performance.now()
      click()
      while (!done()) {
        if (performance.now() - start > 5_000) throw new Error(`${name} changed nothing`)
        await new Promise(requestAnimationFrame)
      }
      await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
      ;(measured[name] ??= []).push(performance.now() - start)
    }
    button('Team').click()
    // The area opens on Teams, so the first measured click has to come from another page.
    const part = (n: number) => main().querySelectorAll<HTMLButtonElement>('.an-parts button')[n]!
    await time('Face-off', () => button('Face-off').click(), () => main().querySelector('.an-parts'))
    function compare() {
      const second = main().querySelector<HTMLSelectElement>('#an-second')!
      second.value = second.options[1]!.value
      second.dispatchEvent(new Event('change', { bubbles: true }))
    }
    // The page opens with the players: those of the second team come beside the own ones. The lanes are only there with two teams.
    const alone = main().querySelectorAll('.ov-use').length
    await time('compare', compare, () => main().querySelectorAll('.ov-use').length > alone)
    for (let i = 0; i < 3; i++) {
      await time('Teams', () => button('Teams').click(), () => main().querySelector('.teams-card'))
      await time('Matches', () => button('Matches').click(), () => main().querySelector('article.match'))
      await time('Face-off', () => button('Face-off').click(), () => main().querySelector('.an-parts'))
      await time('lanes', () => part(1).click(), () => main().querySelector('.an-lanes'))
      await time('champions', () => part(2).click(), () => main().querySelector('.an-pool'))
      await time('facts', () => part(3).click(), () => main().querySelector('.an-facts'))
      await time('players', () => part(0).click(), () => main().querySelector('.ov-use'))
      await time('player', () => main().querySelector<HTMLButtonElement>('.ov-use')!.click(), () => main().querySelector('.pl-head'))
    }
    // spec: SCOUT-050 — the table of a whole team, opened, and of the next ones: a season of five players, and all own accounts.
    button('Teams').click()
    await time('Teams', () => {}, () => main().querySelector('.teams-card'))
    const team = (name: string) => [...main().querySelectorAll<HTMLButtonElement>('.teams-list button')].find((each) => each.textContent!.includes(name))!
    const open = () => main().querySelector('.teams-open > header')!.textContent!
    await time('team', () => team('Bergwoelfe').click(), () => open().includes('Bergwoelfe'))
    const rows = () => main().querySelector('.squad tbody')?.textContent
    await time('strengths of the team', () => main().querySelector<HTMLButtonElement>('.teams-open > header button[aria-expanded]')!.click(), rows)
    for (const name of ['Alpenfalken', 'Gratlaeufer', ownTeam, 'Alpenfalken']) {
      const before = rows()
      await time('strengths of the team', () => team(name).click(), () => rows() && rows() !== before)
    }
    button('Matches').click()
    await time('Matches', () => {}, () => main().querySelector('article.match'))
    await time('match', () => main().querySelector<HTMLButtonElement>('article.match .end button')!.click(), () => main().querySelector('.stage'))
    // All twenty entries: until the champion is in its place, and until the page has settled with the advice for the next step.
    const stage = main().querySelector('.stage')!
    for (let i = 0; i < 20; i++) {
      await new Promise((end) => setTimeout(end, 200))
      // Typed, because the champions of both teams run out.
      const field = stage.querySelector<HTMLInputElement>('.chooser input')!
      // There are fewer champions than entries, so three bans stay empty.
      let next = i < 3 ? stage.querySelector<HTMLButtonElement>('.chooser form button') : undefined
      for (const letter of 'aeiouy') {
        if (next) break
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, letter)
        field.dispatchEvent(new Event('input', { bubbles: true }))
        await new Promise((end) => setTimeout(end, 100))
        next = [...stage.querySelectorAll<HTMLButtonElement>('.chooser .mini')].find((each) => each.getAttribute('aria-disabled') !== 'true')
      }
      if (!next) throw new Error(`no champion left for entry ${i + 1}`)
      const changes: number[] = []
      const watch = new MutationObserver(() => changes.push(performance.now()))
      watch.observe(stage, { subtree: true, childList: true, characterData: true })
      const start = performance.now()
      next.click()
      await new Promise((end) => setTimeout(end, 600))
      watch.disconnect()
      if (changes.length === 0) throw new Error('the entry changed nothing')
      ;(measured['entry'] ??= []).push(changes[0]! - start)
      ;(measured['advice'] ??= []).push(changes.at(-1)! - start)
    }
    // spec: DRAFT-023 — the questions, in the draft preparation of Face-off.
    await time('Face-off', () => button('Face-off').click(), () => main().querySelector('.an-parts'))
    await time('preparation', () => part(4).click(), () => main().querySelector('[data-ask] .shortly'))
    for (const question of ['pair', 'counter', 'first', 'thin', 'lose', 'left', 'ban']) {
      const one = () => main().querySelector<HTMLButtonElement>(`[data-ask=${question}]`)!
      await time('question', () => one().click(), () => one().getAttribute('aria-expanded') === 'true')
    }
    return measured
  }, say('teams.own'))
}

// One after the other in one process, because both use the same data and measure.
test.describe.configure({ mode: 'default' })
let riot: Awaited<ReturnType<typeof startFakeRiot>>
let folder: string

/** What the page Strengths compares. The averages differ from role to role, by queue and over time, so that every change can be seen. */
const measuresOf = (game: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const some = ((game * 7 + i * 13) % 11) + (i < 5 ? (game % 4) + (game % 5 ? 0 : 2) + Math.floor(game / 500) : 0)
    return {
      ...{ totalMinionsKilled: 140 + 6 * some, visionScore: 15 + some, deaths: some % 8 },
      challenges: { laneMinionsFirst10Minutes: 55 + 2 * some, soloKills: some % 3, takedownsFirstXMinutes: some % 5, controlWardsPlaced: some % 4, wardTakedowns: some % 6, killParticipation: some / 30 },
    }
  })

test.beforeAll(async () => {
  test.setTimeout(120_000)
  riot = await startFakeRiot()
  folder = newFolder()
  const players = ['A', 'B', 'C'].map((name) => riot.player(name))
  const ids = Array.from({ length: 5_000 }, (_, i) =>
    riot.play([players[i % 3]!], { startedAt: Date.now() - (5_000 - i) * 3_600_000, win: i % 7 < 3 + (i % 3), queue: i % 5 ? 420 : 440, role: ['TOP', 'MIDDLE', 'UTILITY'][i % 4] ?? '', more: measuresOf(i) }),
  )
  const first = await launch(folder, riot.url)
  await connect(first.page)
  await first.stop()
  // The gold is still being loaded, which is the harder case.
  await seed(folder, riot, players, ids, false)
  await seedTeams(folder, riot, TEAMS)
  await seedKits(folder)
})
test.afterAll(() => riot.close())

async function start() {
  const running = await launch(folder, riot.url)
  await expect(running.page.getByRole('main')).toContainText(/3 accounts, 5.000 games/)
  return running
}

test('@spec NFR-PERF-001.S1 NFR-PERF-001.S2 NFR-PERF-001.S3 POOL-001 POOL-005 with 5,000 matches the numbers follow a click within 200 ms', async () => {
  test.setTimeout(90_000)
  const { page, stop } = await start()
  await expect(page.getByRole('contentinfo')).toContainText('Updated just now')
  await expect(page.getByRole('contentinfo')).toContainText('Gold at 15 min')

  /** From the click until the new numbers are drawn. */
  const times = await page.evaluate(async () => {
    const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))
    // Not the head, which follows the tick at once: only what is calculated counts.
    const strip = () => document.querySelector('.record')!.textContent!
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
  // Soft, so that the pages behind this one are measured as well.
  expect.soft(Math.max(...times)).toBeLessThan(200)

  /** spec: STAT-034, STAT-038 — another queue. Then the accounts side by side: opened, an account ticked off and on, another queue, and back. */
  const views = await page.evaluate(async () => {
    const measured: number[] = []
    // The games and the record of all ticked accounts, because the names follow a tick at once.
    const rows = () => [...document.querySelectorAll('main .record, main .sideBySide tfoot :is([data-column="games"], [data-column="record"])')].map((each) => each.textContent).join()
    const queue = (index: number) => document.querySelectorAll<HTMLButtonElement>('main [role="tab"]')[index]!
    const view = (index: number) => document.querySelectorAll<HTMLButtonElement>('main .profileName [role="group"] button')[index]!
    async function time(click: () => void, done: () => unknown) {
      await new Promise((end) => setTimeout(end, 200))
      const start = performance.now()
      click()
      while (!done()) {
        if (performance.now() - start > 5_000) throw new Error('the click changed nothing')
        await new Promise(requestAnimationFrame)
      }
      await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
      measured.push(performance.now() - start)
    }
    async function changes(click: () => void) {
      const before = rows()
      await time(click, () => rows() && rows() !== before)
    }
    for (const index of [1, 2, 0]) await changes(() => queue(index).click())
    await changes(() => view(1).click())
    for (let i = 0; i < 2; i++) await changes(() => document.querySelector<HTMLInputElement>('.who input')!.click())
    for (const index of [1, 2, 0]) await changes(() => queue(index).click())
    await time(() => view(0).click(), () => document.querySelector('main .record')?.checkVisibility())
    return measured
  })
  console.log(`queues, all accounts, ms: ${views.map(Math.round).join(' ')}`)
  expect.soft(Math.max(...views)).toBeLessThan(200)

  for (const [name, times] of Object.entries(await measureStrengths(page))) {
    console.log(`${name}, ms: ${times.map(Math.round).join(' ')}`)
    expect.soft(Math.max(...times), name).toBeLessThan(200)
  }

  /** From the click on the most played champion until its page is drawn, each kind of opponent in turn. */
  const opened: number[] = []
  for (const next of ['any', 'duo', 'lane']) {
    await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
    await expect(champions(page)).toBeVisible()
    await page.waitForTimeout(200)
    opened.push(
      await page.evaluate(async () => {
        const start = performance.now()
        document.querySelector<HTMLButtonElement>('.profile .champs button.champion')!.click()
        while (!document.querySelector('.situations')) await new Promise(requestAnimationFrame)
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return performance.now() - start
      }),
      // The kind stays, so the next time the page opens with it.
      await page.evaluate(async (next) => {
        await new Promise((done) => setTimeout(done, 200))
        const select = document.querySelector<HTMLSelectElement>('select[aria-label="Kind of opponent"]')!
        const rows = () => document.querySelector('.sides')!.textContent
        const before = rows()
        const start = performance.now()
        select.value = next
        select.dispatchEvent(new Event('change', { bubbles: true }))
        while (rows() === before) {
          if (performance.now() - start > 5_000) throw new Error(`${next} changed nothing`)
          await new Promise(requestAnimationFrame)
        }
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return performance.now() - start
      }, next),
    )
  }
  console.log(`champion, and another kind of opponent, ms: ${opened.map(Math.round).join(' ')}`)
  expect(Math.max(...opened)).toBeLessThan(200)

  /** From the click in the sidebar until the champions of the pool are drawn. */
  const pool: number[] = []
  for (let i = 0; i < 3; i++) {
    await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
    await expect(champions(page)).toBeVisible()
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
  for (const [name, drawn, answers] of [['Counter pick', '.often button', '.detail']] as const) {
    const times: number[] = []
    for (let i = 0; i < 3; i++) {
      await page.getByRole('navigation').getByRole('button', { name: 'Profile' }).click()
      await expect(champions(page)).toBeVisible()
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
    // The answers against an enemy.
    times.push(
      await page.evaluate(async (answers) => {
        await new Promise((done) => setTimeout(done, 200))
        const start = performance.now()
        document.querySelector<HTMLButtonElement>('.often button')!.click()
        while (!document.querySelector(answers)) {
          if (performance.now() - start > 5_000) throw new Error('no answers')
          await new Promise(requestAnimationFrame)
        }
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
        return performance.now() - start
      }, answers),
    )
    // The three choices of whose results count.
    times.push(
      ...(await page.evaluate(async () => {
        const measured: number[] = []
        const parts = () => document.querySelector('.whose')!.textContent
        for (const which of [0, 2, 1, 2, 0]) {
          await new Promise((done) => setTimeout(done, 200))
          const before = parts()
          const start = performance.now()
          document.querySelectorAll<HTMLButtonElement>('.choice button')[which]!.click()
          while (parts() === before) {
            if (performance.now() - start > 5_000) throw new Error('the choice changed nothing')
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
})

test('@spec NFR-PERF-001.S1 NFR-PERF-001.S2 the pages about both teams and every step of a draft follow within 200 ms', async () => {
  test.setTimeout(90_000)
  const { page, stop } = await start()
  await page.getByRole('button', { name: 'Team', exact: true }).click()
  for (const [name, times] of Object.entries(await measureTeam(page))) {
    console.log(`${name}, ms: ${times.map(Math.round).join(' ')}`)
    expect(Math.max(...times), name).toBeLessThan(200)
  }
  await stop()
})

test('@spec NFR-PERF-001.S1 SCOUT-037 STAT-039 after a start Strengths, the profile of a player with 5,000 matches and one of their champions open within 200 ms', async () => {
  const { page, stop } = await start()
  // The very first page after the start: nothing of it was read before.
  const first = await page.evaluate(async () => {
    const start = performance.now()
    ;[...document.querySelectorAll<HTMLButtonElement>('nav button')].find((each) => each.textContent === 'Strengths')!.click()
    while (!document.querySelector('main .measures tbody')?.textContent) {
      if (performance.now() - start > 5_000) throw new Error('Strengths did not open')
      await new Promise(requestAnimationFrame)
    }
    await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
    return performance.now() - start
  })
  console.log(`strengths after a start, ms: ${Math.round(first)}`)
  expect.soft(first).toBeLessThan(200)
  await page.getByRole('button', { name: 'Team', exact: true }).click()
  await expect(page.locator('.teams-card').first()).toBeVisible()
  const times = await page.evaluate(async () => {
    const main = () => document.querySelector('main')!
    const measured: number[] = []
    // A page that is kept in the background does not count.
    const shown = <T extends Element>(what: string) => [...main().querySelectorAll<T>(what)].find((each) => each.checkVisibility())
    async function time(click: () => void, done: () => unknown) {
      await new Promise((end) => setTimeout(end, 200))
      const start = performance.now()
      click()
      while (!done()) {
        if (performance.now() - start > 5_000) throw new Error('the click changed nothing')
        await new Promise(requestAnimationFrame)
      }
      await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
      measured.push(performance.now() - start)
    }
    // "Me" stands for the own accounts with all their matches.
    const me = () => [...main().querySelectorAll<HTMLButtonElement>('button.teams-who')].find((each) => each.textContent === 'Ich')!
    for (let i = 0; i < 3; i++) {
      await time(() => me().click(), () => shown('.recent'))
      await time(() => shown<HTMLButtonElement>('.profile .champs button.champion')!.click(), () => shown('.situations'))
      await time(() => shown<HTMLButtonElement>('.pageName .back')!.click(), () => shown('.profile .champs'))
      // A tab has no "Back": its own first tab leads to the teams. spec: SET-034
      await time(() => document.querySelector<HTMLButtonElement>('.tabRow > button')!.click(), () => me()?.checkVisibility())
    }
    return measured
  })
  console.log(`profile, champion, back, back, ms: ${times.map(Math.round).join(' ')}`)
  expect(Math.max(...times)).toBeLessThan(200)
  await stop()
})

// Last, because it adds pairs to the data.
test('@spec NFR-PERF-001 SYN-002 SYN-004 with 5,000 matches a pair and two roles follow a click within 200 ms', async () => {
  test.setTimeout(90_000)
  await seedPairNumbers(folder)
  const { page, stop } = await start()
  await openTeamPage(page, 'Synergies')
  await expect(page.locator('table.synTable tbody tr').first()).toBeVisible()
  const times = await page.evaluate(async () => {
    const main = () => document.querySelector('main')!
    const measured: Record<string, number[]> = {}
    async function time(name: string, click: () => void, done: () => unknown) {
      await new Promise((end) => setTimeout(end, 300))
      const start = performance.now()
      click()
      while (!done()) {
        if (performance.now() - start > 5_000) throw new Error(`${name} changed nothing`)
        await new Promise(requestAnimationFrame)
      }
      await new Promise((end) => requestAnimationFrame(() => setTimeout(end)))
      ;(measured[name] ??= []).push(performance.now() - start)
    }
    const rows = () => [...main().querySelectorAll<HTMLButtonElement>('table.synTable button.pick')]
    const chosen = () => main().querySelector('.chosen h2')?.textContent ?? ''
    for (let i = 1; i < 6; i++) {
      const before = chosen()
      await time('pair', () => rows()[i % rows().length]!.click(), () => chosen() !== before)
    }
    const lane = (n: number) => main().querySelectorAll<HTMLButtonElement>('.choice.lanes button')[n]!
    // The numbers of the other roles, not only the new title.
    const first = () => main().querySelector('.pairsGrid table tbody')?.textContent
    for (const n of [1, 0, 1, 0]) {
      const before = first()
      await time('roles', () => lane(n).click(), () => first() !== undefined && first() !== before)
    }
    return measured
  })
  console.log(`synergies, ms: ${Object.entries(times).map(([name, each]) => `${name} ${each.map(Math.round).join(' ')}`).join('; ')}`)
  expect(Math.max(...Object.values(times).flat())).toBeLessThan(200)
  await stop()
})
