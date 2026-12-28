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

const read = (text: string) => {
  const { riotIds, unreadable } = readRiotIds(text)
  return { riotIds, unreadable }
}

it.each([
  ['Granitkopf #EUW joined the lobby', 'Granitkopf#EUW'],
  ['Granitkopf #EUW ist der Lobby beigetreten', 'Granitkopf#EUW'],
  ['Lawine#EUW joined', 'Lawine#EUW'],
  ['Granit Kopf #EUW', 'Granit Kopf#EUW'],
  ['1. Lawine#EUW', 'Lawine#EUW'],
  ['2) Lawine#EUW', 'Lawine#EUW'],
  ['2)Lawine#EUW', 'Lawine#EUW'],
  ['- Lawine#EUW', 'Lawine#EUW'],
  ['• Lawine#EUW', 'Lawine#EUW'],
  ['Top: Firn#EUW', 'Firn#EUW'],
  ['1. Jungle: Firn#EUW', 'Firn#EUW'],
  ['- ADC : Firn#EUW', 'Firn#EUW'],
  ...['Mid', 'Bot', 'Support', 'Sup', 'Oben', 'Dschungel', 'Mitte', 'Unten', 'Unterstützer'].map((role) => [`${role}: Firn#EUW`, 'Firn#EUW']),
  ['Lawine\u2066 #\u2069EUW joined the lobby', 'Lawine#EUW'],
  ['1 Man Army#EUW', '1 Man Army#EUW'],
  ['Top Gun#EUW', 'Top Gun#EUW'],
  ['Zoë 다람쥐#한국1', 'Zoë 다람쥐#한국1'],
])('@spec SCOUT-002.S4 takes only the Riot ID of "%s"', (line, id) => {
  expect(read(line)).toEqual({ riotIds: [id], unreadable: [] })
})

it('@spec SCOUT-002.S4 takes several IDs separated by tabs or spaces', () => {
  const both = { riotIds: ['Lawine#EUW', 'Firn alt#4242'], unreadable: [] }
  expect(read('Lawine#EUW\tFirn alt#4242')).toEqual(both)
  expect(read('Lawine#EUW Firn alt#4242')).toEqual(both)
  expect(read('Lawine #EUW   Firn alt #4242')).toEqual(both)
  expect(read('1.\tTop:\tLawine#EUW\n2.\tMid:\tFirn alt#4242')).toEqual(both)
  expect(read('Aaa#EUW Bbb#EUW Ccc#EUW').riotIds).toHaveLength(3)
})

it.each([
  'Lawine#EUWEST',
  'Lawine#EU',
  'Ab#EUW',
  'A name that is far too long#EUW',
  'Captain: Lawine#EUW',
  '12:01 Lawine#EUW',
  'Bob: add Lawine#EUW',
  '1.Lawine#EUW',
  '(Lawine#EUW)',
  'Lawine#EUW.',
  'Lawine#EU W',
])('@spec SCOUT-002.S4 rather shows "%s" as not readable than takes a wrong name or tag', (line) => {
  expect(read(line)).toEqual({ riotIds: [], unreadable: [line] })
})
