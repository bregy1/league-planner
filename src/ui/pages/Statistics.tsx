import { useTranslation } from 'react-i18next'
import { GROUPINGS, type Grouping, type OpponentKind, type SortColumn } from '../../core/types'
import { Breakdown } from '../Breakdown'
import { Choice } from '../Choice'
import { Matchups } from '../Matchups'
import { NoNumbers } from '../NoNumbers'
import { ALL_FILTERS, PageBar, pictureAttempt, type PageProps } from '../PageBar'
import type { Sorting } from '../SortHeading'
import { useAnswer } from '../useAnswer'

/** What the player has chosen on the pages. It stays while the app is open. */
export interface View {
  opponents: OpponentKind
  grouping: Grouping
  sorting: Sorting<SortColumn>
}
export const FIRST_VIEW: View = { opponents: 'lane', grouping: 'champion', sorting: { column: 'games', descending: true } }

/** The colour of a box says what its rows are. */
const COLOUR: Record<Grouping, string> = { champion: 'champs', opponent: 'foes', role: 'splits', queue: 'splits', account: '' }

interface Props extends PageProps {
  view: View
  onView(view: View): void
}

/** SCR-statistics. spec: STAT-007 to STAT-009, STAT-012 to STAT-014, STAT-017 */
export function Statistics({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters, onChampion } = page
  const { opponents, grouping, sorting } = view
  const data = useAnswer(async () => {
    // What a row says depends on the choices, so both change together.
    return { ...(await window.api.getStatistics(filters, grouping, opponents)), grouping, opponents }
  }, [filters, grouping, opponents, accounts, sync])
  if (!data) return null
  const attempt = pictureAttempt(status, sync)
  return (
    <>
      <PageBar {...page} title={t('statistics.title')} scope={data} filterBy={ALL_FILTERS} />
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} />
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
