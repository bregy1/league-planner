import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion as ChampionData, Learning } from '../core/types'
import { Box } from './Box'
import { LastResults } from './Breakdown'
import { Champion } from './Champion'
import { Menu } from './Menu'
import { PlanDialog } from './PlanDialog'
import { wholeNumber } from './time'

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
          <table className="games">
            <thead>
              <tr>
                <th scope="col">{t('stat.by.champion')}</th>
                <th scope="col">{t('pool.plan.goal')}</th>
                <th scope="col" className="number">{t('stat.record')}</th>
                <th scope="col">{t('stat.last')}</th>
                <th scope="col" className="wide">{t('pool.plan.note')}</th>
                <td />
              </tr>
            </thead>
            <tbody>
              {plan.map((entry) => (
                <Row key={entry.champion.id} {...{ entry, onChampion, attempt, locale }} onChange={() => setEditing(entry)} />
              ))}
            </tbody>
          </table>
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
