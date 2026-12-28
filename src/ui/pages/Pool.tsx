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

/** A row that was just changed. Without `change` it leaves the pool. `open`: so many changes are still being stored. */
interface Ahead {
  change: Partial<PoolRow> | null
  open: number
}

interface Props extends PageProps {
  view: PoolView
  onView(view: PoolView): void
}

/** SCR-pool. spec: POOL-001 to POOL-009, STAT-021 */
export function Pool({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const data = useAnswer(() => window.api.getPool(), [accounts, sync])
  const [ahead, setAhead] = useState<ReadonlyMap<number, Ahead>>(new Map())
  // Numbers that arrive while something is being stored may not know about it yet.
  useEffect(() => setAhead((all) => new Map([...all].filter(([, { open }]) => open > 0))), [data])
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
    const edit = (next: (now?: Ahead) => Ahead | undefined) =>
      setAhead((all) => {
        const row = next(all.get(id))
        const others = [...all].filter(([other]) => other !== id)
        return new Map(row ? [...others, [id, row]] : others)
      })
    edit((now) => ({ change: change && { ...now?.change, ...change }, open: (now?.open ?? 0) + 1 }))
    stored.then(
      () => edit((now) => now && { ...now, open: now.open - 1 }),
      () => edit(() => undefined),
    )
  }
  function setStatus(row: PoolRow, status: StatusChoice) {
    const { id } = row.champion
    if (status === 'learning') return save(row, null, window.api.savePlan(id, GOAL.standard, ''))
    save(row, status ? { status, chosen: true } : { chosen: false }, window.api.setPoolStatus(id, status))
  }

  const found = numbers.kind === 'numbers' ? numbers : null
  const rows = (found?.rows ?? []).flatMap((row) => {
    const next = ahead.get(row.champion.id)
    if (!next) return [row]
    return next.change ? [{ ...row, ...next.change }] : []
  })
  return (
    <>
      <PageBar
        {...page}
        title={t('pool.title')}
        scope={numbers}
        counted={found ? t('pool.counted', count(locale, found.games)) : undefined}
        filterBy={['role']}
        picture={found?.picture}
      >
        {found && <Reliable {...found} locale={locale} />}
      </PageBar>
      {numbers.kind === 'empty' ? (
        <NoNumbers {...page} reason={numbers.reason} />
      ) : (
        <MyChampions
          rows={rows}
          average={numbers.average}
          role={filters.role}
          onChampion={openChampion}
          onRate={(row, rating) => save(row, { rating }, window.api.rateChampion(row.champion.id, rating))}
          onStatus={setStatus}
          {...{ view, onView, attempt, locale }}
        />
      )}
      {/* Always in the same place, so that an open dialog stays when the first numbers arrive. */}
      <div className={found ? 'pair planned' : undefined}>
        <LearningPlan plan={plan} onChampion={openChampion} {...{ attempt, locale }} />
        {found && (
          <Suggestions
            suggestions={found.suggestions}
            isPlayed={({ id }) => found.rows.some((row) => row.champion.id === id)}
            onChampion={openChampion}
            {...{ attempt, locale }}
          />
        )}
      </div>
    </>
  )
}
