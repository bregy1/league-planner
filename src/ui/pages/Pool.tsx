import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GOAL, type Champion, type PoolRow } from '../../core/types'
import { LearningPlan } from '../LearningPlan'
import { MyChampions, type PoolView, type StatusChoice } from '../MyChampions'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type PageProps } from '../PageBar'
import { Reliable } from '../Reliable'
import { Suggestions } from '../Suggestions'
import { count } from '../time'
import { useAnswer } from '../useAnswer'

interface Props extends PageProps {
  view: PoolView
  onView(view: PoolView): void
}

/** SCR-pool. spec: POOL-001 to POOL-009, STAT-021 */
export function Pool({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const data = useAnswer(() => window.api.getPool(), [accounts, sync])
  /** The row that was just changed, until the new numbers are there. Without `change` it leaves the pool. */
  const [ahead, setAhead] = useState<{ id: number; change: Partial<PoolRow> | null } | null>(null)
  useEffect(() => setAhead(null), [data])
  if (!data) return null
  const { plan, numbers } = data
  const attempt = pictureAttempt(status, sync)

  /** This page counts all games, so the page that opens does too (POOL-001.S6). */
  const openChampion = (champion: Champion) => {
    page.onFilters({ period: 'all', queue: null, role: null })
    page.onChampion(champion)
  }
  /** The row follows the click at once; the numbers follow as soon as it is stored. */
  function save({ champion: { id } }: PoolRow, change: Partial<PoolRow> | null, stored: Promise<void>) {
    setAhead({ id, change })
    stored.catch(() => setAhead(null))
  }
  function setStatus(row: PoolRow, status: StatusChoice) {
    const { id } = row.champion
    if (status === 'learning') return save(row, null, window.api.savePlan(id, GOAL.standard, ''))
    save(row, status ? { status, chosen: true } : { chosen: false }, window.api.setPoolStatus(id, status))
  }

  const learningPlan = <LearningPlan plan={plan} onChampion={openChampion} {...{ attempt, locale }} />
  if (numbers.kind === 'empty') {
    return (
      <>
        <PageBar {...page} title={t('pool.title')} scope={numbers} filterBy={['role']} />
        <NoNumbers {...page} reason={numbers.reason} />
        {learningPlan}
      </>
    )
  }
  const rows = numbers.rows.flatMap((row) => {
    if (row.champion.id !== ahead?.id) return [row]
    return ahead.change ? [{ ...row, ...ahead.change }] : []
  })
  return (
    <>
      <PageBar
        {...page}
        title={t('pool.title')}
        scope={numbers}
        counted={t('pool.counted', count(locale, numbers.games))}
        filterBy={['role']}
        picture={numbers.picture}
      >
        <Reliable {...numbers} locale={locale} />
      </PageBar>
      <MyChampions
        rows={rows}
        average={numbers.average}
        role={filters.role}
        onChampion={openChampion}
        onRate={(row, rating) => save(row, { rating }, window.api.rateChampion(row.champion.id, rating))}
        onStatus={setStatus}
        {...{ view, onView, attempt, locale }}
      />
      <div className="pair planned">
        {learningPlan}
        <Suggestions
          suggestions={numbers.suggestions}
          isPlayed={({ id }) => numbers.rows.some((row) => row.champion.id === id)}
          onChampion={openChampion}
          {...{ attempt, locale }}
        />
      </div>
    </>
  )
}
