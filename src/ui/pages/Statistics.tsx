import { useTranslation } from 'react-i18next'
import { GROUPINGS, type Champion, type Filters, type Grouping, type OpponentKind, type SortColumn } from '../../core/types'
import { Breakdown } from '../Breakdown'
import { Choice } from '../Choice'
import { Matchups } from '../Matchups'
import { NoNumbers } from '../NoNumbers'
import { ALL_FILTERS, PageBar, pictureAttempt, type OpensChampions, type PageProps } from '../PageBar'
import type { Sorting } from '../SortHeading'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

/** What the player has chosen on the pages. It stays while the app is open. */
export interface View {
  opponents: OpponentKind
  grouping: Grouping
  sorting: Sorting<SortColumn>
  /** Only games on this own champion (STAT-023). */
  champion: Champion | null
}
export const FIRST_VIEW: View = {
  opponents: 'lane',
  grouping: 'champion',
  sorting: { column: 'games', descending: true },
  champion: null,
}

/** The colour of a box says what its rows are. */
const COLOUR: Record<Grouping, string> = { champion: 'champs', opponent: 'foes', role: 'splits', queue: 'splits', account: '' }

interface Props extends PageProps, OpensChampions {
  view: View
  onView(view: View): void
}

/** SCR-statistics. spec: STAT-007 to STAT-009, STAT-012 to STAT-014, STAT-017, STAT-023 */
export function Statistics({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onChampion } = page
  const { opponents, grouping, sorting, champion } = view
  const data = useAnswer(async () => {
    // What a row says depends on the choices, so both change together.
    return { ...(await window.api.getStatistics(filters, grouping, opponents, champion?.id ?? null)), grouping, opponents }
  }, [filters, grouping, opponents, champion, accounts, sync])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  const played = data.kind === 'numbers' ? data.played : []
  // The chosen one stays in the list, also when no game is left.
  const offered = champion && !played.some((each) => each.champion.id === champion.id) ? [...played, { champion, games: 0 }] : played
  const ownFilter = (
    <Choice
      label={t('filter.champion')}
      value={champion ? String(champion.id) : ''}
      options={[
        ['', t('filter.champion.all')],
        ...offered.map(
          (each) =>
            [String(each.champion.id), t('filter.champion.one', { name: each.champion.name, n: wholeNumber(locale, each.games) })] as const,
        ),
      ]}
      onChange={(id) => onView({ ...view, champion: offered.find((each) => String(each.champion.id) === id)?.champion ?? null })}
    />
  )
  function showAll(all: Filters) {
    page.onFilters(all)
    onView({ ...view, champion: null })
  }
  return (
    <>
      <PageBar {...page} page="statistics" scope={data} filterBy={ALL_FILTERS} ownFilter={ownFilter} />
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} onFilters={showAll} />
      ) : (
        <>
          <Matchups
            matchups={data.matchups}
            shown={data.opponents}
            chosen={opponents}
            onChoose={(next) => onView({ ...view, opponents: next })}
            {...{ attempt, locale }}
          />
          <section className={`panel flush ${COLOUR[data.grouping]}`} aria-label={t('stat.breakdown')}>
            <header>
              <h2>{t('stat.breakdown')}</h2>
              <Choice
                label={t('stat.breakdown.by')}
                value={grouping}
                options={GROUPINGS.map((name) => [name, t(`stat.by.${name}`)])}
                onChange={(next) => onView({ ...view, grouping: next })}
              />
            </header>
            <Breakdown
              groups={data.groups}
              grouping={data.grouping}
              sorting={sorting}
              onSort={(next) => onView({ ...view, sorting: next })}
              {...{ onChampion, accounts, attempt, locale }}
            />
          </section>
        </>
      )}
    </>
  )
}
