import { useTranslation } from 'react-i18next'
import { GROUPINGS, MEASURE_NAMES, type Grouping, type Measure } from '../../core/types'
import { Breakdown, type Sorting } from '../Breakdown'
import { Choice } from '../Choice'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { TrendChart } from '../TrendChart'
import { useAnswer } from '../useAnswer'

/** What the player has chosen on this page. It stays while the app is open. */
export interface View {
  measure: Measure
  grouping: Grouping
  sorting: Sorting
}
export const FIRST_VIEW: View = { measure: 'winRate', grouping: 'champion', sorting: { column: 'games', descending: true } }

interface Props extends PageProps {
  view: View
  onView(view: View): void
}

/** SCR-statistics. spec: STAT-007 to STAT-014 */
export function Statistics({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const { measure, grouping, sorting } = view
  const data = useAnswer(async () => {
    // The names of the rows depend on the grouping, so both change together.
    return { ...(await window.api.getStatistics(filters, grouping, measure)), grouping }
  }, [filters, grouping, measure, accounts, sync])
  if (!data) return null
  return (
    <>
      <PageBar {...page} title={t('statistics.title')} scope={data} withRole />
      {data.kind === 'empty' ? (
        <NoNumbers {...page} reason={data.reason} />
      ) : (
        <>
          <section className="panel flush" aria-label={t('stat.trend')}>
            <header>
              <h2>{t('stat.trend')}</h2>
              <Choice
                label={t('stat.trend.measure')}
                value={measure}
                options={MEASURE_NAMES.map((name) => [name, t(`stat.${name}`)])}
                onChange={(next) => onView({ ...view, measure: next })}
              />
              <span className="hint">{t('stat.trend.note')}</span>
            </header>
            <TrendChart trend={data.trend} locale={locale} />
          </section>
          <section className="panel flush" aria-label={t('stat.breakdown')}>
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
              accounts={accounts}
              attempt={pictureAttempt(status, sync)}
              locale={locale}
            />
          </section>
        </>
      )}
    </>
  )
}
