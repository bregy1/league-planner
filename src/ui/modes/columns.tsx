import type { TFunction } from 'i18next'
import { ROLES } from '../../core/match'
import { evenPlace, percent, type ArenaChampion, type LabelRow, type ModeChampion, type NormalChampion } from '../../core/modes'
import { RoleSymbol } from '../RoleSymbol'
import { day, decimal, wholeNumber } from '../time'
import { show } from '../values'
import { WinRate } from '../WinRate'
import type { Column } from './ChampionBox'

export interface Words {
  t: TFunction
  locale: string
  now: number
}

/** How many of them, and never without them. */
export const rateOf = ({ wins, games }: Pick<LabelRow, 'wins' | 'games'>) => (games === 0 ? null : percent(wins, games))

type Counted = Pick<ModeChampion, 'games' | 'wins' | 'kda' | 'lastAt'>

function shared({ t, locale, now }: Words) {
  return {
    games: { key: 'games', text: t('stat.games'), value: ({ games }: { games: number }) => games, cell: ({ games }: { games: number }) => wholeNumber(locale, games) },
    winRate: { key: 'winRate', text: t('stat.winRate'), value: rateOf, cell: (row: Counted) => <WinRate value={rateOf(row)} games={row.games} locale={locale} /> },
    kda: { key: 'kda', text: t('stat.kda'), value: ({ kda }: { kda: number }) => kda, cell: ({ kda }: { kda: number }) => show(t, locale, 'kda', kda) },
    last: { key: 'last', text: t('modes.lastAt'), value: ({ lastAt }: { lastAt: number }) => lastAt, cell: ({ lastAt }: { lastAt: number }) => day(t, locale, lastAt, now), narrow: 2 as const },
  }
}

/** spec: MODE-004 */
export function aramColumns(words: Words): Column<ModeChampion>[] {
  const { games, winRate, kda, last } = shared(words)
  return [games, winRate, kda, last]
}

/** In the small boxes that stand side by side. */
export function shortColumns(words: Words): Column<ModeChampion>[] {
  const { games, winRate } = shared(words)
  return [games, winRate]
}

/** spec: MODE-003 */
export function normalColumns(words: Words): Column<NormalChampion>[] {
  const { t, locale } = words
  const { games, winRate, kda, last } = shared(words)
  return [
    { key: 'role', text: t('stat.by.role'), value: ({ role }) => role && ROLES.indexOf(role), cell: ({ role }) => (role ? <RoleSymbol role={role} /> : t('source.none')), rising: true, words: true },
    games,
    winRate,
    kda,
    { key: 'cs', text: t('stat.cs'), value: ({ cs }) => cs, cell: ({ cs }) => show(t, locale, 'cs', cs), narrow: 1 },
    {
      key: 'ranked',
      text: t('modes.inRanked'),
      meaning: t('modes.inRanked.meaning'),
      value: ({ ranked }) => ranked && ranked.winRate,
      cell: ({ ranked }) =>
        ranked ? (
          <>
            <WinRate value={ranked.winRate} games={ranked.games} locale={locale} /> <small className="mo-of">{t('modes.of', { n: wholeNumber(locale, ranked.games) })}</small>
          </>
        ) : (
          <span className="dim">{t('modes.never')}</span>
        ),
    },
    last,
  ]
}

/** Better than the middle is green. spec: MODE-005.S2 */
export const placeColour = (place: number, teams: number) => (place < evenPlace(teams) ? 'good' : place > evenPlace(teams) ? 'bad' : '')

/** Of the own champions, or in short those of the partners. spec: MODE-005 */
export function arenaColumns(words: Words, teams: number, short = false): Column<ArenaChampion>[] {
  const { t, locale } = words
  const { games, kda, last } = shared(words)
  const all: Column<ArenaChampion>[] = [
    games,
    {
      key: 'place',
      text: t('modes.place.short'),
      meaning: t('modes.place.meaning', { even: decimal(locale, evenPlace(teams), 1) }),
      value: ({ place }) => place,
      cell: ({ place }) => <span className={placeColour(place, teams)}>{decimal(locale, place, 1)}</span>,
      rising: true,
    },
    { key: 'upper', text: t('modes.upper'), meaning: t('modes.upper.meaning'), value: ({ upper, games }) => percent(upper, games), cell: ({ upper, games }) => show(t, locale, 'winRate', percent(upper, games), 0) },
  ]
  if (short) return all
  return [...all, { key: 'firsts', text: t('modes.firsts'), value: ({ firsts }) => firsts, cell: ({ firsts }) => wholeNumber(locale, firsts), narrow: 1 }, kda, last]
}
