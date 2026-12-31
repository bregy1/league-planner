// What the map and a name in a sentence show in cases the app is hard to bring into.
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import type { i18n as I18n } from 'i18next'
import type { DraftAdvice } from '../../src/core/advice'
import { laningOf } from '../../src/core/laning'
import type { LosePoint, WinCondition } from '../../src/core/winCondition'
import { startI18n } from '../../src/ui/i18n'
import { WinBoxes } from '../../src/ui/lanes/GamePlan'
import { LaneMap } from '../../src/ui/lanes/LaneMap'
import { PlayerInText } from '../../src/ui/lanes/PlayerInText'

let i18n: I18n
beforeAll(async () => {
  i18n = await startI18n('en')
})
const shown = (element: ReactElement) => renderToStaticMarkup(createElement(I18nextProvider, { i18n, children: element }))

describe('a player in a sentence', () => {
  const player = { id: 'p', name: 'Granitkopf' }

  it('@spec SCOUT-047.S4 without a known lane the name stands without a symbol', () => {
    const html = shown(createElement(PlayerInText, { player, role: null, side: 'them' }))
    expect(html).toContain('Granitkopf')
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('<button')
  })
  it('@spec SCOUT-047.S1 SCOUT-047.S3 the lane in words, the colour of the team, and the champion behind', () => {
    const html = shown(createElement(PlayerInText, { player, role: 'TOP', side: 'them', champion: { id: 122, name: 'Darius' }, open: () => {} }))
    expect(html).toMatch(/<button[^>]*class="inText them"/)
    expect(html).toContain('role="img" aria-label="Top"')
    expect(html).toContain('Granitkopf</button> (Darius)')
  })
})

describe('the two boxes', () => {
  const places: DraftAdvice['places'] = {
    us: [
      { role: 'BOTTOM', player: { id: 'a', name: 'Arve' }, champion: { id: 222, name: 'Jinx' }, pick: 1, fixed: false, unsure: false, likely: [] },
      { role: 'TOP', player: { id: 's', name: 'Steinbock' }, champion: { id: 89, name: 'Leona' }, pick: 2, fixed: false, unsure: false, likely: [] },
    ],
    them: [{ role: 'TOP', player: { id: 'g', name: 'Granitkopf' }, champion: { id: 122, name: 'Darius' }, pick: 1, fixed: false, unsure: false, likely: [] }],
  }
  const boxes = (win: Partial<WinCondition['win']>, lose: LosePoint[] = []) => {
    const condition: WinCondition = {
      jungle: { ways: [], early: null, firstDrake: null },
      win: { headline: { kind: 'one-lane' }, points: [], ...win },
      lose: { headline: null, points: lose },
      unknown: [],
    }
    // As it is read: without the tags.
    return shown(createElement(WinBoxes, { win: condition, places, reasons: [], name: 'Alpenfalken', locale: 'en-GB' }))
      .replace(/<[^>]*>/g, '')
      .replace(/&#x27;/g, "'")
  }
  const best = { side: 'us' as const, role: 'BOTTOM' as const, championId: 222, playerId: 'a', value: 1, matchups: 0, bestMatchups: false, record: null, canCarry: false }

  it('@spec SCOUT-044.S2 names the best matchups only for the pick that has them', () => {
    const through = (bestMatchups: boolean) => boxes({ points: [{ kind: 'through', origin: 'tested', best: { ...best, bestMatchups } }] })
    expect(through(true)).toContain('best matchups into their comp')
    expect(through(false)).toContain('best overall, patch strength plus matchups')
    expect(through(false)).not.toContain('best matchups')
  })

  it('@spec SCOUT-044.S4 says why it is them where there are too few games for a record', () => {
    const fed = (more: object) => {
      const condition: WinCondition = {
        jungle: { ways: [], early: null, firstDrake: null },
        win: { headline: { kind: 'one-lane' }, points: [] },
        lose: { headline: { kind: 'fed', best: { ...best, side: 'them', role: 'TOP', championId: 122, playerId: 'g', ...more } }, points: [] },
        unknown: [],
      }
      return shown(createElement(WinBoxes, { win: condition, places, reasons: [], name: 'Alpenfalken', locale: 'en-GB' }))
    }
    expect(fed({ bestMatchups: true })).toContain('Darius, best matchups into our comp')
    expect(fed({})).toContain('Darius, best overall: patch strength plus matchups')
    expect(fed({ record: { games: 24, wins: 15 } })).toContain('Darius, 63% WR over 24 games')
  })

  it('@spec SCOUT-044.S11 says that nobody wins on the pick, not that games are missing', () => {
    const condition: WinCondition = {
      jungle: { ways: [], early: null, firstDrake: null },
      win: { headline: { kind: 'one-lane' }, points: [] },
      lose: { headline: null, points: [] },
      unknown: ['our-losing', 'their-losing'],
    }
    const html = shown(createElement(WinBoxes, { win: condition, places, reasons: [], name: 'Alpenfalken', locale: 'en-GB' }))
    expect(html).toContain('Nobody of us has a winning record on the pick.')
    expect(html).toContain('Nobody of them has a winning record on the pick.')
    expect(html).not.toContain('Too few games')
  })

  it('@spec SCOUT-044.S12 does not repeat as plan B whom the point already goes through', () => {
    const text = (kind: 'lane' | 'carry' | 'side', role: 'BOTTOM' | 'TOP') => {
      const otherwise = { kind, who: { id: 'a', name: 'Arve', role } }
      const plan = { clear: true, plan: { kind: 'fight' as const, who: null }, reasons: [], otherwise }
      return boxes({ headline: { kind: 'plan', plan }, points: [{ kind: 'through', origin: 'tested', best }] })
    }
    expect(text('lane', 'BOTTOM')).not.toContain('Plan B')
    expect(text('carry', 'BOTTOM')).not.toContain('Plan B')
    // Somebody else, or something else to do with them.
    expect(text('lane', 'TOP')).toContain('Plan B')
    expect(text('side', 'BOTTOM')).toContain('Plan B')
  })

  it('@spec SCOUT-044.S6 does not say that nobody can be named beside a plan that names somebody', () => {
    const text = (who: { id: string; name: string; role: 'MIDDLE' } | null) => {
      const plan = { clear: true, plan: { kind: 'fight' as const, who: null }, reasons: [], otherwise: { kind: 'lane' as const, who } }
      const condition: WinCondition = { jungle: { ways: [], early: null, firstDrake: null }, win: { headline: { kind: 'plan', plan }, points: [] }, lose: { headline: null, points: [] }, unknown: ['our-best'] }
      return shown(createElement(WinBoxes, { win: condition, places, reasons: [], name: 'Alpenfalken', locale: 'en-GB' }))
    }
    expect(text({ id: 'b', name: 'Birk', role: 'MIDDLE' })).not.toContain('Too few games to say whom')
    expect(text(null)).toContain('Too few games to say whom')
  })

  it('@spec SCOUT-044.S5 says what is left with two lanes down net', () => {
    expect(boxes({}, [{ kind: 'two-lanes', origin: 'tested', lane: 'BOTTOM', left: 14 }])).toContain('Bot is behind. Two lanes down net: 14% WR.')
  })

  it('@spec SCOUT-044.S9 names their plan before what stops it', () => {
    const plan = { clear: true, plan: { kind: 'fight' as const, who: null }, reasons: [], otherwise: null }
    const text = boxes({}, [{ kind: 'stop', origin: 'label', plan }])
    expect(text).toContain(`Their plan: ${i18n.t('plan.fight')} Stop it: ${i18n.t('plan.stop.fight')}`)
    expect(boxes({})).not.toContain('Stop it')
  })

  it('@spec SCOUT-044.S10 says that they outscale in spite of the plan', () => {
    const text = boxes({ points: [{ kind: 'scaling', origin: 'label', side: 'them', who: [{ side: 'them', role: 'TOP', championId: 122 }], winRate: null, despite: true }] })
    expect(text).toContain('They still outscale: Darius.')
    expect(text).not.toContain('Turn an early lead')
  })
})

describe('the map while the stored matches are counted', () => {
  it('@spec SCOUT-042.S6 says that it is counting instead of too few games', () => {
    const picks = { TOP: 1 }
    const map = (counting: boolean) => shown(createElement(LaneMap, { laning: laningOf([], new Map()), ours: picks, theirs: { TOP: 2 }, order: [1, 2], champions: new Map(), attempt: '', counting }))
    expect(map(true)).toContain(i18n.t('laneMap.counting.text'))
    expect(map(false)).toContain(i18n.t('laneMap.few'))
    expect(map(false)).not.toContain(i18n.t('laneMap.counting.text'))
  })
})
