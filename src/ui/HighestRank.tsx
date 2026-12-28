import { useTranslation } from 'react-i18next'
import type { highestRank } from '../core/rank'
import { rankShort, shownName } from '../core/rules'
import type { Account } from '../core/types'
import { Crest } from './Crest'
import { wholeNumber } from './time'
import { Tip } from './Tip'

interface Props {
  best: NonNullable<ReturnType<typeof highestRank>>
  accounts: Account[]
  locale: string
}

/** Beside the key numbers of SCR-overview. spec: STAT-024 */
export function HighestRank({ best: { id, rank }, accounts, locale }: Props) {
  const { t } = useTranslation()
  const tier = t(`rank.${rank.tier}`)
  const { division } = rankShort(rank)
  return (
    <section className="highest" aria-label={t('rank.highest')}>
      <Crest tier={rank.tier} />
      <div>
        <Tip className="term" text={t('rank.highest.meaning')}>
          {t('rank.highest')}
        </Tip>
        <strong>{division ? t('rank.divided', { tier, division }) : tier}</strong>
        <small>{t('rank.points', { n: wholeNumber(locale, rank.points), name: shownName(id, accounts) })}</small>
      </div>
    </section>
  )
}
