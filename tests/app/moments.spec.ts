// The moments that decided a game, in the view "Over time" of SCR-game. spec: GAME-010 to GAME-013
import { expect, test, type Page } from '@playwright/test'
import Database from 'better-sqlite3'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { FakeRiot, GameOptions } from '../fakeRiot'
import { dataFile } from './helpers'
import { withGames } from './seed'
import { cutOff, resize, say, showGerman } from './teamSeed'

const [AHRI, ZED] = [103, 238]
const MINUTE = 60_000
const DRAKE_PIT = { x: 9_850, y: 4_400 }
const BARON_PIT = { x: 5_000, y: 10_400 }

/** Two moments: 3'000 behind at minute 11, and from minute 20 on ahead in two steps. */
const leadAt = (minute: number) => (minute < 11 ? 0 : minute < 20 ? -3_000 : minute < 21 ? -500 : 2_000)
const kill = (at: number, killerId: number, victimId: number, position = DRAKE_PIT, helpers: number[] = []) => ({ type: 'CHAMPION_KILL' as const, timestamp: at * MINUTE, killerId, victimId, position, assistingParticipantIds: helpers })
const monster = (at: number, killerId: number, monsterType: string, monsterSubType?: string) => ({ type: 'ELITE_MONSTER_KILL', timestamp: at * MINUTE, killerId, killerTeamId: killerId > 5 ? 200 : 100, monsterType, ...(monsterSubType && { monsterSubType }), position: DRAKE_PIT })
const tower = (at: number, killerId: number, teamId: number, laneType: string) => ({ type: 'BUILDING_KILL', timestamp: at * MINUTE, killerId, teamId, buildingType: 'TOWER_BUILDING', laneType, position: BARON_PIT })

/** I am number 1, Ahri in mid. Zed is number 6. */
function decided(riot: FakeRiot) {
  riot.kills = [kill(10.3, 6, 1, DRAKE_PIT, [7, 8]), kill(10.4, 7, 2), kill(10.6, 1, 8), kill(20.2, 1, 6, BARON_PIT, [3]), kill(20.3, 2, 7, BARON_PIT), kill(20.9, 0, 9, BARON_PIT)]
  riot.fallen = [monster(10.8, 7, 'DRAGON', 'FIRE_DRAGON'), monster(20.5, 2, 'BARON_NASHOR'), tower(20.7, 1, 200, 'MID_LANE'), tower(20.8, 3, 200, 'TOP_LANE'), monster(6, 7, 'HORDE')]
  const written = riot.courseText
  riot.courseText = (id, key) => {
    const sent = JSON.parse(written(id, key)) as { info: { frames: { timestamp: number; participantFrames: Record<string, { participantId: number; totalGold: number; xp: number }> }[] } }
    for (const { timestamp, participantFrames } of sent.info.frames) {
      const minute = Math.floor(timestamp / MINUTE)
      for (const frame of Object.values(participantFrames)) frame.totalGold = 500 + minute * 400 + (frame.participantId === 1 ? leadAt(minute) : 0)
    }
    return JSON.stringify(sent)
  }
}
/** As Riot counts them. The grub above is in no total, so this kind is left out. */
const totals = { dragon: { blue: 0, red: 1, first: 'red' }, baron: { blue: 1, red: 0, first: 'blue' }, tower: { blue: 2, red: 0, first: 'blue' } } as const
const mid = (more: GameOptions = {}): GameOptions => ({ championId: AHRI, role: 'MIDDLE', against: { MIDDLE: ZED }, minutes: 30, win: true, kills: 9, deaths: 2, assists: 8, objectives: totals, ...more })

const main = (page: Page) => page.getByRole('main')
const rows = (page: Page) => page.locator('section:has(.games.recent)').filter({ visible: true }).locator('tbody tr')
const box = (page: Page) => page.getByRole('region', { name: say('moments.title'), exact: true })
const lines = (page: Page) => box(page).locator('tbody tr:not(.dm-open)')
const toggle = (page: Page, i: number) => lines(page).nth(i).getByRole('button')
const marks = (page: Page) => page.locator('.gd-field > .dm-number')
const pick = (page: Page, group: string, key: string) => page.getByRole('group', { name: say(group), exact: true }).getByRole('button', { name: say(key), exact: true }).click()
async function openGame(page: Page, i = 0) {
  await rows(page).nth(i).locator('[data-column="score"]').click()
  await pick(page, 'game.view', 'game.view.time')
}
/** As the minutes were stored before the app read kills and objectives in them. */
function makeOld(folder: string) {
  const db = new Database(dataFile(folder))
  for (const { id, body } of db.prepare('select id, body from match_course where body is not null').all() as { id: string; body: Buffer }[]) {
    const { kills: _kills, taken: _taken, ...course } = JSON.parse(gunzipSync(body).toString('utf8'))
    db.prepare('update match_course set body = ? where id = ?').run(gzipSync(JSON.stringify(course)), id)
  }
  db.prepare('update match_kills set body = null').run()
  db.close()
}

test('@spec GAME-010.S2 GAME-010.S3 GAME-011.S1 GAME-011.S4 GAME-012.S1 GAME-012.S2 GAME-012.S3 GAME-012.S5 GAME-013.S3 the moments with what fell in them, on the line and as a table', async () => {
  test.setTimeout(100_000)
  const { riot, app, page, stop } = await withGames([mid({ objectives: { ...totals, dragon: { blue: 0, red: 3, first: 'red' } } }), mid()], undefined, { before: decided })
  await resize(app, 1366, 768)
  const asked = riot.requests.length
  await openGame(page)
  await expect(lines(page)).toHaveCount(2)
  const [lost, won] = [lines(page).nth(0), lines(page).nth(1)]
  await expect(lost).toContainText(say('moments.minutes', { from: 10, to: 11 }))
  await expect(lost.locator('.dm-kills')).toHaveText('1 : 2')
  await expect(lost.locator('.dm-what')).toContainText(say('moments.place.drakePit'))
  await expect(lost.locator('.dm-taken.gd-them')).toHaveText(`${say('game.enemy')}: ${say('moments.taken.dragon.FIRE')}`)
  await expect(lost.locator('td.number')).toHaveText(["-3'000", "-3'000"])
  await expect(lost.locator('.dm-chance')).toContainText('50% › 17%')
  await expect(won).toContainText(say('moments.minutes', { from: 19, to: 21 }))
  await expect(won.locator('.dm-kills')).toHaveText('2 : 0')
  await expect(won.locator('.dm-what')).toContainText(say('moments.place.baronPit'))
  await expect(won.locator('.dm-taken.gd-us')).toHaveText([say('moments.taken.baron'), say('moments.taken.tower.more', { n: 2 })].map((text) => `${say('game.own')}: ${text}`))
  await expect(won.locator('td.number')).toHaveText(["+5'000", "+2'000"])
  // Ahead from minute 21 on, and that lies in the second one.
  await expect(box(page).locator('.dm-snowball')).toHaveCount(1)
  await expect(won.locator('.dm-snowball')).toHaveText(say('moments.snowball'))
  await expect(box(page).locator('.dm-story')).toHaveText(`${say('moments.story.from.own', { minute: 21 })} ${say('moments.comeback', { chance: '83%', minute: 11 })}`)

  // Both are marked, from the table, from the graph and with the keyboard.
  await expect(marks(page)).toHaveText(['1', '2'])
  await won.hover()
  await expect(marks(page).nth(1)).toHaveClass(/dm-marked/)
  await expect(marks(page).nth(0)).not.toHaveClass(/dm-marked/)
  const spot = (await marks(page).nth(0).boundingBox())!
  await page.mouse.move(spot.x + spot.width / 2, spot.y + 3)
  await expect(lost).toHaveClass(/dm-marked/)
  await expect(won).not.toHaveClass(/dm-marked/)
  await page.mouse.move(5, 5)
  await expect(lost).not.toHaveClass(/dm-marked/)
  await toggle(page, 0).focus()
  await expect(marks(page).nth(0)).toHaveClass(/dm-marked/)
  // The number is on the line, also of another value.
  for (const [group, key] of [['game.lead.value', 'game.lead.short.xp'], ['game.lead.sides', 'game.lead.sides.lane'], ['game.lead.value', 'game.lead.short.cs']] as const) {
    await pick(page, group, key)
    await expect(marks(page)).toHaveText(['1', '2'])
    await expect(lines(page)).toHaveCount(2)
  }

  // What happened in it, one after the other.
  await toggle(page, 0).press('Enter')
  const events = box(page).locator('.dm-open')
  await expect(events).toHaveCount(1)
  await expect(events.getByRole('listitem')).toHaveCount(4)
  const first = events.getByRole('listitem').first()
  for (const text of ['10:18', 'Zed', '+2', 'Ahri', say('moments.place.drakePit')]) await expect(first).toContainText(text)
  await expect(first.locator('.portrait')).toHaveCount(2)
  await expect(events.locator('.dm-mine')).toHaveCount(2)
  await expect(events.getByRole('listitem').last()).toContainText(`10:48${say('game.enemy')}: ${say('moments.taken.dragon.FIRE')}`)
  await won.click()
  await expect(events).toHaveCount(2)
  await expect(events.last()).toContainText(say('moments.noKiller'))
  await expect(toggle(page, 1)).toHaveAttribute('aria-expanded', 'true')
  await toggle(page, 1).click()
  await expect(events).toHaveCount(1)
  // No voidgrub anywhere: Riot's total has none.
  await expect(box(page)).not.toContainText(say('moments.taken.horde'))

  // In the other game Riot counts three drakes, so none is shown.
  await main(page).getByRole('button', { name: say('game.older'), exact: true }).click()
  await expect(lines(page)).toHaveCount(2)
  await expect(events).toHaveCount(0)
  await expect(lines(page).nth(0).locator('.dm-taken')).toHaveCount(0)
  await expect(lines(page).nth(1).locator('.dm-taken')).toHaveCount(2)
  expect(riot.requests.length).toBe(asked)

  await box(page).getByRole('button', { name: say('moments.maths'), exact: true }).click()
  await expect(main(page).getByRole('heading', { name: say('maths.question.moments'), exact: true })).toBeVisible()
  await expect(page.locator('.topics [aria-pressed="true"]')).toHaveText(say('maths.topic.moments'))
  // The game is still in its tab.
  await page.locator('.tabRow > span').first().getByRole('button').first().click()
  await expect(lines(page)).toHaveCount(2)
  await stop()
})

test('@spec GAME-006.S7 GAME-012.S4 minutes from before are there at once, and the rest comes by itself', async () => {
  test.setTimeout(100_000)
  const { riot, folder, page, stop } = await withGames([mid(), mid(), mid()], undefined, { before: decided })
  makeOld(folder)
  const before = riot.courseRequests().length
  riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 500 } : undefined)
  // The lanes at 15 minutes need nothing more.
  await rows(page).first().locator('[data-column="score"]').click()
  await expect(page.locator('.gd-lanes')).toBeVisible()
  await page.waitForTimeout(900)
  expect(riot.courseRequests().length).toBe(before)
  await pick(page, 'game.view', 'game.view.time')
  const what = say('moments.both')
  await expect(box(page).getByRole('status')).toHaveText(say('moments.missing.asking', { what }))
  await expect(lines(page)).toHaveCount(2)
  await expect(lines(page).first().locator('td.number').first()).toHaveText("-3'000")
  await expect(lines(page).first().locator('.dm-kills')).toHaveText(say('source.none'))
  await expect(box(page).getByRole('status')).toHaveText(say('moments.missing.failed', { what }), { timeout: 20_000 })
  const failed = riot.courseRequests().length
  await page.waitForTimeout(900)
  expect(riot.courseRequests().length).toBe(failed)
  await toggle(page, 0).click()
  await expect(box(page).locator('.dm-open')).toHaveText(say('moments.unknown'))
  riot.fault = undefined
  await box(page).getByRole('button', { name: say('data.tryAgain'), exact: true }).press('Enter')
  await expect(box(page).getByRole('heading')).toBeFocused()
  await expect(lines(page).first().locator('.dm-kills')).toHaveText('1 : 2')
  await expect(box(page).getByRole('status')).toHaveCount(0)
  expect(riot.courseRequests().length).toBe(failed + 1)

  // Riot has no more, so it is asked once.
  riot.fault = (_, path) => (path.endsWith('/timeline') ? { status: 404 } : undefined)
  const older = main(page).getByRole('button', { name: say('game.older'), exact: true })
  const newer = main(page).getByRole('button', { name: say('game.newer'), exact: true })
  await older.click()
  await expect(box(page).getByRole('status')).toHaveText(say('moments.missing.gone', { what }))
  await newer.click()
  await expect(lines(page).first().locator('.dm-kills')).toHaveText('1 : 2')
  await older.click()
  await expect(box(page).getByRole('status')).toHaveText(say('moments.missing.gone', { what }))
  await page.waitForTimeout(900)
  expect(riot.courseRequests().length).toBe(failed + 2)
  // The key was taken back.
  riot.fault = () => ({ status: 403 })
  await older.click()
  await expect(box(page).getByRole('status')).toHaveText(say('moments.missing.noKey', { what }))
  await stop()
})

test('@spec GAME-010.S5 GAME-011.S1 GAME-011.S3 GAME-011.S4 an even game, one that was lost for good early, and one that was won behind', async () => {
  test.setTimeout(100_000)
  const { app, page, stop } = await withGames([mid({ minutes: 15 }), mid({ win: false, minutes: 15 }), mid({ minutes: 9 }), mid()], undefined, { before: decided })
  await openGame(page)
  const older = main(page).getByRole('button', { name: say('game.older'), exact: true })
  await expect(lines(page)).toHaveCount(2)
  // Nine minutes at the same gold: nobody was ahead.
  await older.click()
  await expect(box(page).locator('.dm-story')).toHaveText([say('moments.story.behind.own'), say('moments.none')])
  await expect(lines(page)).toHaveCount(0)
  await expect(marks(page)).toHaveCount(0)
  await older.click()
  await expect(box(page).locator('.dm-story')).toHaveText([say('moments.story.from.enemy', { minute: 11 })])
  await expect(box(page).locator('.dm-snowball.gd-them')).toHaveCount(1)
  await older.click()
  await expect(box(page).locator('.dm-story')).toHaveText([`${say('moments.story.behind.own')} ${say('moments.comeback', { chance: '83%', minute: 11 })}`])
  await expect(lines(page)).toHaveCount(1)
  await expect(box(page).locator('.dm-snowball')).toHaveCount(0)

  await showGerman(page)
  await page.getByRole('button', { name: 'Profil', exact: true }).click()
  await rows(page).first().locator('[data-column="score"]').click()
  await page.getByRole('button', { name: 'Verlauf', exact: true }).click()
  const table = page.locator('.dm-table')
  await expect(table.locator('tbody tr')).toHaveCount(2)
  await table.locator('tbody button').first().click()
  for (const [width, height] of [[960, 640], [1366, 768], [1920, 1080]] as const) {
    await resize(app, width, height)
    await page.waitForTimeout(150)
    expect.soft(await cutOff(page), `at ${width}`).toEqual([])
    if (process.env.LTP_SHOTS) {
      await page.locator('.dm-box').evaluate((each) => each.scrollIntoView({ block: 'end' }))
      await page.screenshot({ path: `${process.env.LTP_SHOTS}/moments-de-${width}.png` })
    }
  }
  await stop()
})
