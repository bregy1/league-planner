import { useTranslation } from 'react-i18next'
import type { PoolNumbers } from '../core/types'
import { count, wholeNumber } from './time'
import { show } from './values'

/** How many champions the player can rely on, and for which roles there is none. spec: POOL-003 */
export function Reliable({ reliable, average, locale }: Pick<PoolNumbers, 'reliable' | 'average'> & { locale: string }) {
  const { t } = useTranslation()
  const total = reliable.reduce((sum, { champions }) => sum + champions.length, 0)
  return (
    <section className="lead" aria-label={t('stat.numbers')}>
      <div className="big">
        <div className="term">
          <span>{t('pool.reliable', count(locale, total))}</span> <strong>{wholeNumber(locale, total)}</strong>
        </div>
        <p>
          <small>{t('pool.reliable.rule', { average: show(t, locale, 'winRate', average) })}</small>
        </p>
      </div>
      <div className="numbers perRole">
        {reliable.map(({ role, champions }) => (
          <div key={role} className={champions.length === 0 ? 'none' : undefined}>
            <span className="term">
              {t(`role.${role}`)} <strong>{wholeNumber(locale, champions.length)}</strong>
            </span>
            <small>{champions.map(({ name }) => name).join(', ') || t('pool.role.none')}</small>
          </div>
        ))}
      </div>
    </section>
  )
}
