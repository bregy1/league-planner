import { expect, it, vi } from 'vitest'
import type { Role } from '../../src/core/match'
import type { Fetch } from '../../src/sources/http'
import { createMetabot, readLanes } from '../../src/sources/metabot'
import { lanePageOf, type Leads } from '../fakeSources'

const [ZED, YASUO, LEBLANC] = [238, 157, 7]
const AGAINST: Leads = { [ZED]: [6_154, 256, -5.9, -1_219], [YASUO]: [30, null, null, null], [LEBLANC]: [512, 0, 0, 0] }
const page = (against = AGAINST, role = 'MIDDLE', patch?: string) => lanePageOf('Ahri', role, against, patch)

it('@spec CNTR-019.S1 reads how far each opponent is ahead, once for each opponent', () => {
  expect(readLanes(page(), 'Ahri')).toEqual({
    ...{ role: 'MIDDLE', patch: '16.24', elo: 'Emerald+', page: 'https://metabot.gg/en/league/champion/Ahri/counters' },
    records: [
      { key: 'Leblanc', games: 512, gold: 0, cs: 0, xp: 0 },
      { key: 'Yasuo', games: 30, gold: null, cs: null, xp: null },
      { key: 'Zed', games: 6_154, gold: 256, cs: -5.9, xp: -1_219 },
    ],
  })
})

it('@spec CNTR-019 names the role and the patch as the app does', () => {
  const words: [Role, string][] = [['TOP', 'Top'], ['JUNGLE', 'Jungle'], ['MIDDLE', 'Mid'], ['BOTTOM', 'Bot'], ['UTILITY', 'Support']]
  for (const [role, word] of words) {
    expect(page(AGAINST, role)).toContain(`>${word}</dd>`)
    expect(readLanes(page(AGAINST, role), 'Ahri').role).toBe(role)
  }
  expect(readLanes(page(AGAINST, 'TOP', '27.1'), 'Ahri').patch).toBe('17.1')
  expect(readLanes(page(AGAINST, 'TOP', '16.24'), 'Ahri').patch).toBe('16.24')
})

it('@spec CNTR-019.S5 a page of another form is no answer, never a wrong number', () => {
  const good = page()
  const changed: Record<string, string> = {
    empty: '',
    'no rows': page({}),
    'another champion': good.replaceAll('Ahri', 'Annie'),
    'whose lead it is': good.replace('the opponent&#x27;s lead', 'the lead of the champion'),
    'another minute': good.replace('lead at 15:00', 'lead at 10:00'),
    'an unknown lane': good.replace('>Mid</dd>', '>Middle</dd>'),
    'no patch': good.replace('>26.24</dd>', '>this one</dd>'),
    'two elos': good.replace('>Emerald+</dd>', '>Gold+</dd>'),
    'one opponent less than it says': good.replace('3 lane opponents', '4 lane opponents'),
    'other games than it says': good.replace('6,696 games', '6,697 games'),
    'a column with another name': good.replaceAll('XP @15', 'XP @14'),
    'a share in place of gold': good.replaceAll('+256', '+2.5%'),
    'a word in place of games': good.replaceAll('6,154', '6.1k'),
    'more gold than there is': good.replaceAll('+256', '+25,600'),
    'two values for one opponent': good.replace('>0.0<', '>+0.1<'),
    'an opponent without a link': good.replaceAll('/matchups/Zed', '/versus/Zed'),
  }
  for (const [what, html] of Object.entries(changed)) {
    expect(html, what).not.toBe(good)
    expect(() => readLanes(html, 'Ahri'), what).toThrow(expect.objectContaining({ problem: 'unexpected' }))
  }
})

it('@spec NFR-PRIV-001 asks for the plain page and says which program asks', async () => {
  const fetch = vi.fn<Fetch>(async () => new Response(lanePageOf('MonkeyKing', 'TOP', AGAINST)))
  await createMetabot(fetch, 'Planner/1.0').lanes('MonkeyKing')
  expect(fetch).toHaveBeenCalledTimes(1)
  const [url, init] = fetch.mock.calls[0]!
  expect(url).toBe('https://metabot.gg/en/league/champion/MonkeyKing/counters')
  expect(init!.headers).toEqual({ 'user-agent': 'Planner/1.0' })
})
