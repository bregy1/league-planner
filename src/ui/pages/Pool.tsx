import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GOAL, type Champion, type PoolRow } from '../../core/types'
import { AddDialog } from '../AddDialog'
import { Gaps } from '../Gaps'
import { LearningPlan } from '../LearningPlan'
import { MyChampions, type PoolView, type StatusChoice } from '../MyChampions'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt, type OpensChampions, type PageProps } from '../PageBar'
import { Reliable } from '../Reliable'
import { Suggestions } from '../Suggestions'
import { count } from '../time'
import { useAnswer } from '../useAnswer'

/** A row that was just changed. Without `change` it leaves the pool. `open`: so many changes are still being stored. */
interface Ahead {
  change: Partial<PoolRow> | null
  open: number
}

interface Props extends PageProps, OpensChampions {
  view: PoolView
  onView(view: PoolView): void
}

/** SCR-pool. spec: POOL-001 to POOL-009, POOL-014 to POOL-016, STAT-021 */
export function Pool({ view, onView, ...page }: Props) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale, filters } = page
  const data = useAnswer(() => window.api.getPool(), [accounts, sync])
  // After the pool, which would otherwise wait for it: a rating shows at once (NFR-PERF-001). Each new answer of the pool asks again.
  const gaps = useAnswer(async () => data && window.api.getGaps(view.lane), [view.lane, data])
  // spec: POOL-016 — the open opponents of the lane, as long as this page is in front.
  const lane = gaps?.kind === 'gaps' && gaps.role === (view.lane ?? gaps.role) ? gaps.role : null
  useEffect(() => {
    if (lane === null) return
    void window.api.wantOnPage({ kind: 'gaps', role: lane })
    return () => void window.api.wantOnPage(null)
  }, [lane])
  const [ahead, setAhead] = useState<ReadonlyMap<number, Ahead>>(new Map())
  const [adding, setAdding] = useState(false)
  // Numbers that arrive while something is being stored may not know about it yet.
  useEffect(() => setAhead((all) => new Map([...all].filter(([, { open }]) => open > 0))), [data])
  if (!data) return null
  const { plan, numbers } = data
  const attempt = pictureAttempt(status, sync)

  /** This page counts all games, so the page that opens does too (POOL-001.S6). */
  const openChampion = (champion: Champion) => page.onChampion(champion, { period: 'all', queue: null, role: null })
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
    // spec: POOL-011.S7 — without a game there is nothing to sort by itself, so it leaves the pool.
    const change = status ? { status, chosen: true } : row.games > 0 ? { chosen: false } : null
    save(row, change, window.api.setPoolStatus(id, status))
  }

  const found = numbers.kind === 'numbers' ? numbers : null
  const rows = (found?.rows ?? []).flatMap((row) => {
    const next = ahead.get(row.champion.id)
    if (!next) return [row]
    return next.change ? [{ ...row, ...next.change }] : []
  })
  const isPlayed = ({ id }: Champion) => (found?.rows ?? []).some((row) => row.champion.id === id && row.games > 0)
  return (
    <>
      <PageBar
        {...page}
        page="pool"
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
          onAdd={() => setAdding(true)}
          {...{ view, onView, attempt, locale }}
        />
      )}
      {adding && found && <AddDialog offer={found.offer} plan={plan} attempt={attempt} locale={locale} onClose={() => setAdding(false)} />}
      {found && gaps?.kind === 'gaps' && (
        <Gaps
          page={gaps}
          lane={view.lane ?? gaps.role}
          onLane={(lane) => onView({ ...view, lane })}
          onChampion={openChampion}
          {...{ isPlayed, attempt, locale }}
          {...{ sources: status.sources, patch: status.patch }}
        />
      )}
      {/* Always in the same place, so that an open dialog stays when the first numbers arrive. */}
      <div className={found ? 'pair planned' : undefined}>
        <LearningPlan plan={plan} onChampion={openChampion} {...{ attempt, locale }} />
        {found && (
          <Suggestions
            suggestions={found.suggestions}
            onChampion={openChampion}
            {...{ isPlayed, attempt, locale }}
          />
        )}
      </div>
    </>
  )
}
