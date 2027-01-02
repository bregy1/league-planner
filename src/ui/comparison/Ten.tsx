import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage } from '../../core/analysis'
import { ONLY_MASTERY } from '../../core/compare'
import { ROLES, type Role } from '../../core/match'
import type { Lane } from '../../core/team'
import { FEW } from '../../core/types'
import { lookOf } from '../analysis/words'
import { stays } from '../stays'
import { MARKED, ORDERS, type Marked, type Order } from '../teams'
import { Tip } from '../Tip'
import { points } from '../values'
import { isOpen, usesOf } from './chosen'
import { Half, type HalfProps, type Pointed } from './Half'
import { reallyPlayed } from './Use'

export { useAbout } from './Use'

interface Props extends Pick<HalfProps, 'marked' | 'order' | 'onOpen' | 'onPlay' | 'attempt' | 'locale'> {
  page: AnalysisPage
  onMarked(marked: Marked): void
  /** The role with all champions of both players side by side. Null: all five roles. spec: SCOUT-012.S15 */
  lane: Role | null
  onLane(lane: Role | null): void
  onOrder(order: Order): void
}
type ViewProps = Pick<Props, 'page' | 'marked' | 'order' | 'onOpen' | 'onPlay' | 'attempt' | 'locale'>

const roleButton = (role: Role | null) => `ov-role-${role ?? 'all'}`

/** Five roles from top to support, with the player of the first team above, or one role with both beside each other. spec: SCOUT-012 */
export function Ten({ marked: chosen, onMarked, lane, onLane, onOrder, ...props }: Props) {
  const { t } = useTranslation()
  const { page, order, locale } = props
  const isAlone = page.teams.length === 1
  // What both teams play is a question for two teams.
  const marks = MARKED.filter((each) => !isAlone || each !== 'both')
  const marked = marks.includes(chosen) ? chosen : 'all'
  const one = page.lanes.find(({ role }) => role === lane)
  return (
    <section className="ov-ten" aria-label={t(isAlone ? 'comparison.board.alone' : 'comparison.board')}>
      <div ref={stays} className="ov-tools stays">
        <div role="group" aria-label={t('over.roles')}>
          {[null, ...ROLES].map((role) => (
            <button key={role} type="button" id={roleButton(role)} aria-pressed={lane === role} onClick={() => onLane(role)}>
              {t(role ? `role.${role}` : 'over.roles.all')}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t('over.marks')}>
          <span aria-hidden="true">{t('over.marks')}</span>
          {marks.map((each) => (
            <button key={each} type="button" aria-pressed={marked === each} onClick={() => onMarked(each)}>
              {t(`over.marks.${each}`)}
            </button>
          ))}
        </div>
        <div role="group" aria-label={t('only.order')}>
          <span aria-hidden="true">{t('only.order')}</span>
          {ORDERS.map((each) => (
            <button key={each} type="button" aria-pressed={order === each} onClick={() => onOrder(each)}>
              {t(`only.order.${each}`)}
            </button>
          ))}
        </div>
      </div>
      {one ? <OneRole key={one.role} {...props} lane={one} marked={marked} /> : <AllRoles {...props} marked={marked} onLane={onLane} />}
      <p className="ov-key">
        <span>
          <b>{t('over.otp')}</b> {t('over.otp.legend')}
        </span>
        <span>{t('over.mastery.legend')}</span>
        {!isAlone && <span>{t('comparison.legend.both', reallyPlayed(t, locale))}</span>}
        <span>{t('over.few.legend', { few: FEW })}</span>
        {one && !isAlone && <span>{t('over.bar.legend')}</span>}
        {page.lanes.some((each) => page.teams.some(({ side }) => each[side]?.onlyMastery.length)) && <span>{t('only.legend', { n: points(t, locale, ONLY_MASTERY) })}</span>}
        <span>{t('over.winRate.legend')}</span>
      </p>
    </section>
  )
}

/** spec: SCOUT-012.S2 */
function AllRoles({ page, onLane, ...props }: ViewProps & Pick<Props, 'onLane'>) {
  const { t } = useTranslation()
  const { teams } = page
  function open(role: Role) {
    onLane(role)
    // The heading goes, and its role stays chosen above.
    document.getElementById(roleButton(role))?.focus({ preventScroll: true })
  }
  return (
    <div className="ov-lanes">
      {page.lanes.map((lane) => (
        <section key={lane.role} className="ov-lane" aria-label={t(`role.${lane.role}`)} data-alone={teams.length === 1 || undefined}>
          <h2>
            <Tip text={t('over.roles.meaning')} onClick={() => open(lane.role)}>
              {t(`role.${lane.role}`)}
            </Tip>
          </h2>
          {teams.map(({ side }, i) => (
            <Half key={side} {...props} {...{ lane, side }} team={i as 0 | 1} look={lookOf(teams, i)} open={isOpen(page, lane, side)} />
          ))}
        </section>
      ))}
    </div>
  )
}

/** spec: SCOUT-012.S15 to SCOUT-012.S17 */
function OneRole({ page, lane, ...props }: ViewProps & { lane: Lane }) {
  const { t } = useTranslation()
  const { teams } = page
  const [pointer, setPointer] = useState<Pointed | null>(null)
  const [keyboard, setKeyboard] = useState<Pointed | null>(null)
  // One scale for both, so that their bars can be compared.
  const full = Math.max(...teams.flatMap(({ side }) => (lane[side]?.stage === 'games' ? usesOf(lane, side).map(({ share }) => share) : [])))
  const beside = { full, pointed: pointer ?? keyboard, onPointer: setPointer, onKeyboard: setKeyboard }
  return (
    <section className="ov-one" aria-label={t(`role.${lane.role}`)}>
      {teams.map(({ side }, i) => (
        <div key={side} className={`ov-half ${lookOf(teams, i)}`}>
          <Half {...props} {...{ lane, side, beside }} team={i as 0 | 1} look={lookOf(teams, i)} open={isOpen(page, lane, side)} />
        </div>
      ))}
    </section>
  )
}
