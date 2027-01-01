import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion as ChampionData, Learning } from '../core/types'
import { Box } from './Box'
import { LastResults } from './LastResults'
import { Champion } from './Champion'
import { Menu } from './Menu'
import { PlanDialog } from './PlanDialog'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { wholeNumber } from './time'
import { balance } from './values'

interface Props {
  plan: Learning[]
  onChampion(champion: ChampionData): void
  attempt: string
  locale: string
}

/** spec: POOL-007 */
export function LearningPlan({ plan, onChampion, attempt, locale }: Props) {
  const { t } = useTranslation()
  /** The champion to change, or null to add one. */
  const [editing, setEditing] = useState<Learning | null>()
  const { sorted, by } = useSorting({
    name: ({ champion }: Learning) => champion.name,
    goal: ({ games, goal }) => games / goal,
    record: balance,
    last: ({ last }) => (last.length > 0 ? last.filter(Boolean).length : null),
    note: ({ note }) => note || null,
  })
  return (
    <>
      <Box
        className="learn"
        title={t('pool.plan')}
        button={
          <button className="quiet" type="button" onClick={() => setEditing(null)}>
            {t('pool.plan.add')}
          </button>
        }
      >
        {plan.length === 0 ? (
          <p className="note">{t('pool.plan.none')}</p>
        ) : (
          <Scroll rows={plan.length} label={t('pool.plan')}>
            <table className="games">
              <thead>
                <tr>
                  <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
                  <SortHeading {...by} column="goal" text={t('pool.plan.goal')} />
                  <SortHeading {...by} column="record" text={t('stat.record')} className="number" />
                  <SortHeading {...by} column="last" text={t('stat.last')} />
                  <SortHeading {...by} column="note" text={t('pool.plan.note')} rising className="wide" />
                  <td />
                </tr>
              </thead>
              <tbody>
                {sorted(plan).map((entry) => (
                  <Row key={entry.champion.id} {...{ entry, onChampion, attempt, locale }} onChange={() => setEditing(entry)} />
                ))}
              </tbody>
            </table>
          </Scroll>
        )}
      </Box>
      {editing !== undefined && (
        <PlanDialog entry={editing} plan={plan} attempt={attempt} locale={locale} onClose={() => setEditing(undefined)} />
      )}
    </>
  )
}

interface RowProps extends Omit<Props, 'plan'> {
  entry: Learning
  onChange(): void
}

function Row({ entry, onChampion, onChange, attempt, locale }: RowProps) {
  const { t } = useTranslation()
  const { champion, goal, note, games, wins, losses, last, played } = entry
  return (
    <tr>
      <th scope="row">
        <Champion champion={champion} attempt={attempt} onOpen={played ? onChampion : undefined} />
      </th>
      <td className="goal">
        <span className="progress" aria-hidden="true">
          <i style={{ width: `${Math.min(100, (100 * games) / goal)}%` }} />
        </span>
        {t('pool.plan.progress', { n: wholeNumber(locale, games), goal: wholeNumber(locale, goal) })}
      </td>
      <td className="number">{games > 0 ? `${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}` : t('source.none')}</td>
      <td>{last.length > 0 && <LastResults results={last} />}</td>
      <td className="wide">
        {note && <p className="mine">{note}</p>}
        {games >= goal && (
          <p className="reached">
            {t('pool.plan.reached')}{' '}
            <button className="small" type="button" onClick={() => void window.api.setPoolStatus(champion.id, 'playing')}>
              {t('pool.plan.take')}
            </button>
          </p>
        )}
      </td>
      <td className="number">
        <Menu
          label={t('pool.plan.menu', { name: champion.name })}
          items={[
            { text: t('pool.plan.change'), onClick: onChange },
            { text: t('pool.plan.remove'), onClick: () => void window.api.setPoolStatus(champion.id, null) },
          ]}
        />
      </td>
    </tr>
  )
}
