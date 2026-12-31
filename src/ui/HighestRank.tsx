import { useTranslation } from 'react-i18next'
import { RANK_QUEUES, type QueueName } from '../core/match'
import type { highestRank } from '../core/rank'
import { rankShort, shownName } from '../core/rules'
import { smurfOf } from '../core/smurf'
import type { Account } from '../core/types'
import { Crest } from './Crest'
import { OldYear } from './RankName'
import { SmurfLabel } from './Smurf'
import { wholeNumber } from './time'
import { Tip } from './Tip'

interface Props {
  best: NonNullable<ReturnType<typeof highestRank>>
  accounts: Account[]
  /** The queue filter of the page. */
  chosen: QueueName | null
  locale: string
  /** On the profile of somebody else. */
  ofOther?: boolean
}

/** Beside the key numbers of SCR-overview. spec: STAT-024 */
export function HighestRank({ best, accounts, chosen, locale, ofOther }: Props) {
  const { t } = useTranslation()
  const { account, rank } = best
  const queue = t(`queue.${best.queue}`)
  // With all queues, and with tournament games, which have no rank, it is the highest of any. spec: STAT-024.S4, STAT-024.S6
  const any = !RANK_QUEUES.some((each) => each === chosen)
  const tier = t(`rank.${rank.tier}`)
  const { division } = rankShort(rank)
  return (
    <section className="highest" aria-label={t('rank.highest')}>
      <Crest tier={rank.tier} />
      <div>
        <Tip
          className="term"
          text={rank.year ? t('rank.highest.meaning.old', { year: rank.year }) : t(any ? 'rank.highest.meaning' : 'rank.highest.meaning.queue', { context: ofOther ? 'profile' : undefined, queue })}
        >
          {t('rank.highest')}
        </Tip>
        <strong>
          {division ? t('rank.divided', { tier, division }) : tier}
          <OldYear rank={rank} />
        </strong>
        <small>{t(any ? 'rank.points.queue' : 'rank.points', { n: wholeNumber(locale, rank.points), queue, name: shownName(account.id, accounts) })}</small>
        <SmurfLabel smurf={smurfOf(account)} />
      </div>
    </section>
  )
}
