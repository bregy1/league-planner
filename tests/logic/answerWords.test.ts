import { expect, it } from 'vitest'
import { blocksOf, boldOf } from '../../src/ui/chat/blocks'

it('@spec ASK-009.S2 an answer is taken apart into paragraphs and lists', () => {
  const answer = ['First line', 'and the second one.', '', '- One', '- Two', '  goes on', '', '* Three', '', '1. Now', '2) Then', '', 'End.'].join('\r\n')
  expect(blocksOf(answer)).toEqual([
    { kind: 'text', text: 'First line\nand the second one.' },
    { kind: 'list', start: null, items: ['One', 'Two\ngoes on', 'Three'] },
    { kind: 'list', start: 1, items: ['Now', 'Then'] },
    { kind: 'text', text: 'End.' },
  ])
  expect(blocksOf('3. Third')).toEqual([{ kind: 'list', start: 3, items: ['Third'] }])
  expect(blocksOf('')).toEqual([])
})

it('@spec ASK-009.S2 a title is a bold line, and everything else stays as it was written', () => {
  expect(blocksOf('## **Bans** ##\nDarius')).toEqual([
    { kind: 'text', text: '**Bans**' },
    { kind: 'text', text: 'Darius' },
  ])
  const plain = '[a link](https://example.com) <img src=x> `code` | a | b | 16.24 2.5 -3'
  expect(blocksOf(plain)).toEqual([{ kind: 'text', text: plain }])
  // A number with a point in it begins no list, and a minus is no bullet.
  expect(blocksOf('16.24 is the patch')).toEqual([{ kind: 'text', text: '16.24 is the patch' }])
  expect(blocksOf('-3 CS')).toEqual([{ kind: 'text', text: '-3 CS' }])
})

it('@spec ASK-009.S2 bold words, and stars that mean nothing', () => {
  expect(boldOf('Ban **Darius** and **Zed**.')).toEqual([
    { text: 'Ban ', isBold: false },
    { text: 'Darius', isBold: true },
    { text: ' and ', isBold: false },
    { text: 'Zed', isBold: true },
    { text: '.', isBold: false },
  ])
  expect(boldOf('2 ** 3 and **open')).toEqual([{ text: '2 ** 3 and **open', isBold: false }])
  expect(boldOf('**All**')).toEqual([{ text: 'All', isBold: true }])
})
