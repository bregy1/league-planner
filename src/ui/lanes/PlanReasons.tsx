// Why the plan of the headline is the plan, in one dim line. spec: SCOUT-026, SCOUT-047
import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Side } from '../../core/fixture'
import type { PlanReason, Who } from '../../core/plan'
import { Filled, Listed } from '../analysis/words'
import { points } from '../matches/words'
import { wholeNumber } from '../time'

interface Props {
  reasons: PlanReason[]
  /** The enemy team. */
  name: string
  locale: string
  /** A player of a plan as a part of a sentence. */
  planned(who: Who, side: Side): ReactNode
}

/** Those of our plan: the page shows no others. */
export function PlanReasons({ reasons, name, locale, planned }: Props) {
  const { t } = useTranslation()
  if (reasons.length === 0) return null
  function sentence(reason: PlanReason): ReactNode {
    switch (reason.kind) {
      case 'fights':
        return t(reason.theirs === 0 ? 'plan.reason.fights.none' : 'plan.reason.fights', {
          ...{ mine: wholeNumber(locale, reason.mine), theirs: wholeNumber(locale, reason.theirs), team: t('ana.us'), other: name },
        })
      case 'can':
        return <Filled text={t(`plan.reason.can.${reason.trait}`, { count: reason.who.length })} parts={{ who: <Listed items={reason.who.map((who) => planned(who, 'us'))} /> }} />
      case 'nobody':
        return t(`plan.reason.nobody.${reason.trait}`, { Other: name })
      case 'only':
        return <Filled text={t('plan.reason.only', { other: name })} parts={{ who: planned(reason.who, 'them') }} />
      case 'ahead':
      case 'split':
        return (
          <Filled
            text={t(`plan.reason.${reason.kind}${reason.who.id === null ? '.unnamed' : ''}`, { points: points(locale, reason.points), champion: reason.champion.name })}
            parts={{ who: planned(reason.who, 'us') }}
          />
        )
      case 'care':
        return t(`plan.reason.care.${reason.trait}`, { other: name })
    }
  }
  return (
    <p className="planWhy">
      {reasons.map((reason, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className={reason.kind === 'care' ? 'care' : undefined}>{sentence(reason)}</span>
        </Fragment>
      ))}
    </p>
  )
}
