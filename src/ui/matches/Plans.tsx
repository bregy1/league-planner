import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { DraftAdvice } from '../../core/advice'
import type { Side } from '../../core/fixture'
import type { FoundPlan, Plan, PlanReason, Who } from '../../core/plan'
import type { PlansOfTen } from '../../core/tenPicks'
import { Card } from '../analysis/Card'
import { Filled, Listed } from '../analysis/words'
import { PlayerName } from '../comparison/PlayerName'
import { wholeNumber } from '../time'
import { points } from './words'

interface Props {
  plans: PlansOfTen
  places: DraftAdvice['places']
  /** The enemy team. */
  name: string
  attempt: string
  locale: string
}

/** How we win with the ten champions that were picked, and how they do. spec: SCOUT-026 */
export function Plans({ plans: { ours, theirs }, ...props }: Props) {
  const { t } = useTranslation()
  return (
    <section className="plans" aria-label={t('plan.title')}>
      <Found {...props} found={ours} side="us" />
      <Found {...props} found={theirs} side="them" />
      <p className="dim">{t('plan.note')}</p>
    </section>
  )
}

/** A link to the player. Where nobody is known, the champion stands there. spec: SCOUT-026.S10 */
const nameOf = ({ id, name, role }: Who, side: Side): ReactNode => (id === null ? <b>{name}</b> : <PlayerName key={id} player={{ id, name }} role={role} side={side} />)

/** Whom the plan is about, or else the first one of its reasons. */
const whoOf = ({ plan, reasons }: FoundPlan): Who | undefined => plan?.who ?? reasons.flatMap((reason) => (reason.kind === 'can' ? reason.who : 'who' in reason ? [reason.who] : []))[0]

function Found({ found, side, places, name, attempt, locale }: Omit<Props, 'plans'> & { found: FoundPlan; side: Side }) {
  const { t } = useTranslation()
  const { clear, plan, reasons, otherwise } = found
  const about = side === 'us' ? t('plan.ours') : t('plan.of', { name })
  const sentence = (key: string, { who }: Plan) => <Filled text={t(key)} parts={{ who: who && nameOf(who, side) }} />
  const role = whoOf(found)?.role
  const face = (places[side].find((place) => place.role === role) ?? places[side][0])?.champion ?? null
  return (
    <Card look={side} about={clear || !plan ? about : `${about}. ${t('plan.unclear')}`} title={plan ? sentence(`plan.${plan.kind}`, plan) : t('plan.none')} face={face} attempt={attempt}>
      {!plan && <p>{t('plan.none.text')}</p>}
      <ul>
        {reasons.map((reason, i) => (
          <li key={i} className={reason.kind === 'care' ? 'care' : undefined}>
            <Reason {...{ reason, side, name, locale }} />
          </li>
        ))}
      </ul>
      {/* What we do when it goes wrong, and what stops them. */}
      {side === 'them'
        ? plan && (
            <p className="else">
              <b>{t('plan.stop')}</b> {sentence(`plan.stop.${plan.kind}`, plan)}
            </p>
          )
        : clear && (
            <p className="else">
              <b>{t('plan.otherwise')}</b> {otherwise ? sentence(`plan.${otherwise.kind}`, otherwise) : t('plan.otherwise.none')}
            </p>
          )}
    </Card>
  )
}

function Reason({ reason, side, name, locale }: Pick<Props, 'name' | 'locale'> & { reason: PlanReason; side: Side }) {
  const { t } = useTranslation()
  const [us, them] = [
    { start: t('ana.we'), object: t('ana.us') },
    { start: name, object: name },
  ]
  const [team, other] = side === 'us' ? [us, them] : [them, us]
  switch (reason.kind) {
    case 'fights':
      return t(reason.theirs === 0 ? 'plan.reason.fights.none' : 'plan.reason.fights', {
        ...{ mine: wholeNumber(locale, reason.mine), theirs: wholeNumber(locale, reason.theirs), team: team.object, other: other.object },
      })
    case 'can':
      return <Filled text={t(`plan.reason.can.${reason.trait}`, { count: reason.who.length })} parts={{ who: <Listed items={reason.who.map((who) => nameOf(who, side))} /> }} />
    case 'nobody':
      return t(`plan.reason.nobody.${reason.trait}`, { Other: other.start })
    case 'only':
      return <Filled text={t('plan.reason.only', { other: other.object })} parts={{ who: nameOf(reason.who, side === 'us' ? 'them' : 'us') }} />
    case 'ahead':
    case 'split':
      return (
        <Filled
          text={t(`plan.reason.${reason.kind}${reason.who.id === null ? '.unnamed' : ''}`, { points: points(locale, reason.points), champion: reason.champion.name })}
          parts={{ who: nameOf(reason.who, side) }}
        />
      )
    case 'care':
      return t(`plan.reason.care.${reason.trait}`, { other: other.object })
  }
}
