import { expect, it } from 'vitest'
import { readRiotIds } from '../../src/core/riotIds'

it('@spec SCOUT-002.S1 takes names with tags, one per line or separated, and each once', () => {
  const found = readRiotIds('Granit Kopf#EUW\nLawine#4242, Zimtstern#EUW; Étoile Ünd#ch1\r\n\nlawine#4242')
  expect(found).toEqual({ riotIds: ['Granit Kopf#EUW', 'Lawine#4242', 'Zimtstern#EUW', 'Étoile Ünd#ch1'], unreadable: [], region: null })
})

it('@spec SCOUT-002.S2 takes the names and the region of a link', () => {
  const link = 'https://op.gg/lol/multisearch/euw?summoners=Granit+Kopf%23EUW,Lawine%20alt%234242%2CMurmel-CH1%2C%C3%89toile%23EUW'
  expect(readRiotIds(link)).toEqual({ riotIds: ['Granit Kopf#EUW', 'Lawine alt#4242', 'Murmel#CH1', 'Étoile#EUW'], unreadable: [], region: 'euw1' })
})

it('@spec SCOUT-002.S2 reads the other ways to write a link, with text around it', () => {
  for (const link of [
    'www.op.gg/multisearch/euw?summoners=Aaa%23EUW,Bbb%23EUW',
    'https://www.op.gg/de/lol/multisearch/euw?summoners=Aaa%23EUW,Bbb%23EUW',
    'op.gg/lol/multisearch/EUW?summoners=Aaa%23EUW%2CBbb%23EUW',
  ])
    expect(readRiotIds(`Their team: ${link}.\nGood luck`)).toEqual({ riotIds: ['Aaa#EUW', 'Bbb#EUW'], unreadable: [], region: 'euw1' })
  expect(readRiotIds('https://op.gg/lol/multisearch/na?summoners=Aaa%23NA1\nBbb#NA1')).toEqual({ riotIds: ['Aaa#NA1', 'Bbb#NA1'], unreadable: [], region: 'na1' })
})

it('@spec SCOUT-002.S3 shows what is not readable and takes the others', () => {
  expect(readRiotIds('Aaa#EUW\nno tag here\nB#1#2, Ccc#EUW')).toMatchObject({ riotIds: ['Aaa#EUW', 'Ccc#EUW'], unreadable: ['no tag here', 'B#1#2'] })
})

it('@spec SCOUT-002.S3 a damaged link does not stop the reading', () => {
  expect(readRiotIds('https://op.gg/lol/multisearch/euw?summoners=Aaa%23EUW,B%E0%A4%23EUW')).toMatchObject({ riotIds: ['Aaa#EUW'], unreadable: ['B%E0%A4#EUW'] })
  const empty = 'https://op.gg/lol/multisearch/xyz?summoners='
  expect(readRiotIds(empty)).toEqual({ riotIds: [], unreadable: [empty], region: null })
  for (const text of ['op.gg/lol/multisearch/euw', 'op.gg/lol/multisearch/euw?summoners=%', '', '%%%']) expect(() => readRiotIds(text)).not.toThrow()
})
