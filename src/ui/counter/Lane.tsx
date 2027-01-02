import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FEW_LANES, lanesInOrder, OWN_WEIGHT, type LaneCounters, type LaneMeasure, type LaneRow } from '../../core/laneCounters'
import type { Role } from '../../core/match'
import type { Champion as ChampionData } from '../../core/types'
import { Box } from '../Box'
import { Champion } from '../Champion'
import { HeldMark } from '../HeldMark'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { Tick } from '../Tick'
import { ago, decimal, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { Difference } from '../values'

const DIGITS: Record<LaneMeasure, number> = { gold: 0, cs: 1, xp: 0 }
const MEASURES = ['gold', 'cs', 'xp'] as const

interface Props {
  enemy: ChampionData
  role: Role
  /** Only the champions of my pool. */
  onlyPool: boolean
  onOnlyPool(onlyPool: boolean): void
  /** The numbers are asked for again whenever these change. */
  changes: unknown[]
  attempt: string
  locale: string
}

/** The tab "Lane" of SCR-counter: who is ahead of the enemy at 15 minutes. Another enemy or role needs another `key`. spec: CNTR-019 */
export function Lane({ enemy, role, onlyPool, onOnlyPool, changes, attempt, locale }: Props) {
  const { t } = useTranslation()
  // spec: CNTR-019.S4 — the page about the enemy is asked for only once this tab is seen.
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    let isLeft = false
    void window.api.loadLane(enemy.id, role).then(() => !isLeft && setAsked(true))
    return () => void (isLeft = true)
  }, [])
  const data = useAnswer(async () => ({ ...(await window.api.getLane(enemy.id, role)), asked }), [asked, ...changes])
  const { sorted, by } = useSorting(
    {
      name: ({ champion }: LaneRow) => champion.name,
      gold: ({ gold }) => gold,
      cs: ({ cs }) => cs,
      xp: ({ xp }) => xp,
      seen: ({ public: everybody }) => everybody?.games ?? null,
      own: ({ own }) => own?.games ?? null,
    },
    { column: 'gold', descending: true },
  )
  if (!data || data.kind === 'empty') return null
  const { rows, state, lane, failing, pages } = data
  const title = t('counter.lane.list', { name: enemy.name })
  const shown = onlyPool ? rows.filter(({ pool }) => pool) : rows
  // An answer from before the page was asked for cannot say that there is none.
  const isLoading = state === 'loading' || (!data.asked && state === 'failed')
  const about = { name: enemy.name, source: t('source.metabot'), lane: lane && t(`role.${lane}`) }

  const lead = (row: LaneRow, measure: LaneMeasure) => {
    const written = (value: number) => decimal(locale, value, DIGITS[measure], true)
    const value = row[measure]
    const [everybody, own] = [row.public?.[measure] ?? null, row.own?.[measure] ?? null]
    // Rounded as it is shown, so that 0 has no colour.
    const rounded = value === null ? null : Number(value.toFixed(DIGITS[measure]))
    return (
      <td key={measure} className="number">
        {rounded === null ? t('source.none') : <Difference value={rounded} digits={DIGITS[measure]} locale={locale} />}
        {/* spec: CNTR-019.S2 — what it is made of, unless it is the public number as it stands. */}
        {rounded !== null && (row.own || row.few) && (
          <small className="made">
            {everybody !== null && <span>{t('counter.lane.from.public', { n: written(everybody) })}</span>}
            {own !== null && <span>{t('counter.lane.from.own', { n: written(own) })}</span>}
          </small>
        )}
      </td>
    )
  }
  const line = (row: LaneRow) => (
    <tr key={row.champion.id} className={row.pool ? 'played' : undefined}>
      <th scope="row">
        <Champion champion={row.champion} attempt={attempt} />
        {row.pool && <small>{t('counter.lane.pool')}</small>}
        <HeldMark held={row.held} />
      </th>
      {MEASURES.map((measure) => lead(row, measure))}
      <td className="number">
        {row.public ? wholeNumber(locale, row.public.games) : t('source.none')}
        {/* spec: CNTR-019.S3 */}
        {row.few && <small className="made">{t('counter.lane.few')}</small>}
      </td>
      <td className="number">{row.own ? wholeNumber(locale, row.own.games) : t('source.none')}</td>
    </tr>
  )
  const heading = (column: LaneMeasure | 'seen' | 'own') => (
    <SortHeading
      key={column}
      {...by}
      column={column}
      text={t(`counter.lane.${column}`)}
      meaning={t(`counter.lane.${column}.meaning`, { ...about, few: FEW_LANES, weight: OWN_WEIGHT })}
      className="number"
    />
  )
  return (
    <Box
      className="champs"
      title={title}
      button={
        rows.length > 0 && (
          <Tick
            className="byTitle"
            text={t('counter.lane.onlyPool', { n: wholeNumber(locale, rows.filter(({ pool }) => pool).length) })}
            meaning={t('counter.lane.onlyPool.meaning')}
            checked={onlyPool}
            onChange={onOnlyPool}
          />
        )
      }
    >
      {/* spec: CNTR-019.S4, CNTR-019.S5 */}
      {(isLoading || state !== 'ready') && (
        <p className="note" role="status">
          {isLoading ? t('counter.lane.loading', about) : t(`counter.lane.${state}`, about)}
          {!isLoading && ` ${t(rows.length === 0 ? 'counter.lane.nothing' : pages.length > 0 ? 'counter.lane.rest' : 'counter.lane.own.alone')}`}
        </p>
      )}
      {rows.length > 0 && shown.length === 0 && <p className="note">{t('counter.lane.onlyPool.none', about)}</p>}
      {shown.length > 0 && (
        <Scroll rows={shown.length} label={title}>
          <table className="games matchups everybody laneLeads">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
                {MEASURES.map(heading)}
                {heading('seen')}
                {heading('own')}
              </tr>
            </thead>
            <tbody>{lanesInOrder(shown, sorted).map(line)}</tbody>
          </table>
        </Scroll>
      )}
      {(pages.length > 0 || failing) && <Source pages={pages} failing={failing} />}
    </Box>
  )
}

/** The pages the numbers come from, each with its link. spec: CNTR-019.S6 */
function Source({ pages, failing }: Pick<LaneCounters, 'pages' | 'failing'>) {
  const { t } = useTranslation()
  const now = useNow()
  return (
    <p className="foot">
      {t('counter.lane.source')}{' '}
      {pages.length === 0 && t('source.metabot')}
      {pages.map(({ champion, elo, patch, loadedAt }, index) => (
        <Fragment key={champion.id}>
          {index > 0 && '; '}
          <button className="link" type="button" title={t('counter.lane.source.open', { name: champion.name })} onClick={() => void window.api.openLanePage(champion.id)}>
            {t('source.metabot')}, {champion.name}
          </button>
          {t('counter.lane.source.what', { elo, patch, ago: ago(t, loadedAt, now) })}
        </Fragment>
      ))}
      {failing && t('counter.public.failing')}
      {pages.length > 0 && <span className="merged">{t('counter.lane.how', { weight: OWN_WEIGHT, few: FEW_LANES })}</span>}
    </p>
  )
}
