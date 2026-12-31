// What the map and a name in a sentence show in cases the app is hard to bring into.
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { I18nextProvider } from 'react-i18next'
import { beforeAll, describe, expect, it } from 'vitest'
import type { i18n as I18n } from 'i18next'
import { laningOf } from '../../src/core/laning'
import { startI18n } from '../../src/ui/i18n'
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

describe('the map while the stored matches are counted', () => {
  it('@spec SCOUT-042.S1 says that it is counting instead of too few games', () => {
    const picks = { TOP: 1 }
    const map = (counting: boolean) => shown(createElement(LaneMap, { laning: laningOf([], new Map()), ours: picks, theirs: { TOP: 2 }, order: [1, 2], champions: new Map(), attempt: '', counting }))
    expect(map(true)).toContain(i18n.t('laneMap.counting.text'))
    expect(map(false)).toContain(i18n.t('laneMap.few'))
    expect(map(false)).not.toContain(i18n.t('laneMap.counting.text'))
  })
})
