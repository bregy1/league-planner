// With all ten picked: how we win, what loses the game, and where the jungler goes. spec: SCOUT-043, SCOUT-044, SCOUT-047
import { useTranslation } from 'react-i18next'
import type { DraftAdvice } from '../../core/advice'
import type { Side } from '../../core/fixture'
import type { PlanReason, Who } from '../../core/plan'
import type { Champion } from '../../core/types'
import { DRAKES, type Best, type Jungle, type LosePoint, type Picked, type Reason, type Way, type WinCondition, type WinPoint } from '../../core/winCondition'
import { Filled, Listed } from '../analysis/words'
import { PlanReasons } from './PlanReasons'
import { Volatile } from './LaneMap'
import { PlayerInText } from './PlayerInText'

interface Props {
  win: WinCondition
  places: DraftAdvice['places']
  /** Why the plan of the headline is the plan, or else only the warning (SCOUT-026.S5). */
  reasons: PlanReason[]
  /** The enemy team. */
  name: string
  locale: string
}

/** Who is meant, in the words of the page: the player with the champion, or the champion alone. */
function useNames(places: DraftAdvice['places']) {
  const placeOf = (side: Side, role: Picked['role']) => places[side].find((place) => place.role === role)!
  const champion = ({ side, role, championId }: Picked): Champion => placeOf(side, role).champion ?? { id: championId, name: `#${championId}` }
  const player = (who: Picked, named = true) => (
    <PlayerInText key={`${who.side} ${who.role}`} player={placeOf(who.side, who.role).player} role={who.role} side={who.side} champion={champion(who)} named={named} />
  )
  /** As the plan names them (SCOUT-026). */
  const planned = ({ id, name, role }: Who, side: Side) => <PlayerInText key={`${side} ${role}`} player={id === null ? null : { id, name }} role={role} side={side} champion={placeOf(side, role).champion} named={false} />
  const champions = (who: Picked[]) => <Listed items={who.map((each) => <b key={each.role}>{champion(each).name}</b>)} />
  return { placeOf, champion, player, planned, champions }
}
type Names = ReturnType<typeof useNames>

const rateOf = ({ record }: Best) => (record ? { rate: Math.round((100 * record.wins) / record.games), games: record.games } : null)

/** Their own games where there are enough of them, else why it is them. spec: SCOUT-044.S4 */
const fedKey = ({ record, bestMatchups }: Best) => (record ? 'win.fed.record' : bestMatchups ? 'win.fed.matchups' : 'win.fed.overall')

/** The two boxes. */
export function WinBoxes({ win, places, reasons, name, locale }: Props) {
  const { t } = useTranslation()
  const names = useNames(places)
  const { headline } = win.win
  const fed = win.lose.headline?.best
  const plan = headline.kind === 'plan' ? headline.plan : null
  // A plan B that is all about the one the point above goes through says the same twice. spec: SCOUT-044.S12
  const through = win.win.points.find((point) => point.kind === 'through')
  const second = plan?.otherwise
  const repeated = (second?.kind === 'lane' || second?.kind === 'carry') && second.who?.role === through?.best.role
  /** Then it would be odd to say that nobody can be named. spec: SCOUT-044.S6 */
  const named = [plan?.plan, second].some((each) => each?.who)
  const sentence = ({ kind, who }: { kind: string; who: Who | null }) => <Filled text={t(`plan.${kind}`)} parts={{ who: who && names.planned(who, 'us') }} />
  return (
    <div className="winBoxes">
      <section className="winBox us" aria-labelledby="win-us">
        <p className="about">{t('win.us')}</p>
        <h2 id="win-us">{plan ? sentence(plan.plan!) : t(`win.head.${headline.kind}`)}</h2>
        <PlanReasons {...{ reasons, name, locale }} planned={names.planned} />
        <ul>
          {win.win.points.map((point) => (
            <li key={point.kind}>
              <WinLine point={point} names={names} />
            </li>
          ))}
        </ul>
        {plan && !repeated && (
          <p>
            <b>{t('plan.otherwise')}</b> {plan.otherwise ? sentence(plan.otherwise) : t('plan.otherwise.none')}
          </p>
        )}
        {win.unknown.includes('our-best') && !named && <p className="hint">{t('win.unknown.our-best')}</p>}
        {win.unknown.includes('our-losing') && <p className="hint">{t('win.unknown.our-losing')}</p>}
      </section>
      <section className="winBox them" aria-labelledby="win-them">
        <p className="about">{t('win.them')}</p>
        <h2 id="win-them">{fed ? <Filled text={t('win.head.fed')} parts={{ who: names.player(fed, false) }} /> : t(win.unknown.includes('their-losing') ? 'win.head.losing' : 'win.head.unknown')}</h2>
        {fed && (
          <p>
            {[t(fedKey(fed), { champion: names.champion(fed).name, ...rateOf(fed) }), fed.canCarry && t('win.fed.carry')].filter(Boolean).join(' · ')}
          </p>
        )}
        <ul>
          {win.lose.points.map((point) => (
            <li key={point.kind}>
              <LoseLine point={point} names={names} />
            </li>
          ))}
        </ul>
        {win.unknown.includes('lanes') && <p className="hint">{t('win.unknown.lanes')}</p>}
        {/* spec: SCOUT-026.S8 — in the box that has the room. */}
        <p className="note">{t('plan.note')}</p>
      </section>
    </div>
  )
}

function WinLine({ point, names }: { point: WinPoint; names: Names }) {
  const { t } = useTranslation()
  switch (point.kind) {
    case 'scaling':
      return point.side === null ? (
        t('win.scaling.even', { rate: point.winRate })
      ) : point.despite ? (
        <span title={t('laneMap.label')}>
          <Filled text={t('win.scaling.despite')} parts={{ who: names.champions(point.who) }} />
        </span>
      ) : (
        <span title={t('laneMap.label')}>
          <Filled text={t(`win.scaling.${point.side}`, { count: point.who.length })} parts={{ who: names.champions(point.who) }} />
        </span>
      )
    case 'through': {
      const record = rateOf(point.best)
      const text = record ? t('win.through', record) : t(point.best.bestMatchups ? 'win.through.matchups' : 'win.through.overall')
      return <Filled text={text} parts={{ who: names.player(point.best) }} />
    }
    case 'best-lane':
      return t('win.bestLane', { lane: t(`role.${point.lane}`) })
  }
}

function LoseLine({ point, names }: { point: LosePoint; names: Names }) {
  const { t } = useTranslation()
  switch (point.kind) {
    case 'two-lanes':
      return t('win.twoLanes', { lane: t(`role.${point.lane}`), left: point.left })
    case 'drakes':
      return t('win.drakes', { three: DRAKES[3], soul: DRAKES[4] })
    case 'stop': {
      const { kind, who } = point.plan.plan!
      return (
        <>
          {/* What is to be stopped stands before how. spec: SCOUT-044.S9 */}
          <b>{t('plan.theirs')}</b> <Filled text={t(`plan.${kind}`)} parts={{ who: who && names.planned(who, 'them') }} /> <b>{t('plan.stop')}</b> <Filled text={t(`plan.stop.${kind}`)} parts={{ who: who && names.planned(who, 'them') }} />
        </>
      )
    }
  }
}

/** spec: SCOUT-043 */
export function JunglePlan({ jungle, places }: { jungle: Jungle; places: DraftAdvice['places'] }) {
  const { t } = useTranslation()
  const names = useNames(places)
  const junglerOf = (side: Side) => {
    const { champion } = names.placeOf(side, 'JUNGLE')
    return champion && { side, role: 'JUNGLE' as const, championId: champion.id }
  }
  const ours = junglerOf('us')
  const { early, firstDrake } = jungle
  const earlier = early?.side ? junglerOf(early.side) : null
  return (
    <section className="junglePlan" aria-labelledby="jungle-plan">
      <header>
        <h2 id="jungle-plan">{t('jungle.title')}</h2>
        {ours && <span>{names.player(ours)}</span>}
      </header>
      <ol>
        {jungle.ways.map((way) => (
          <WayOf key={way.lane} way={way} names={names} />
        ))}
      </ol>
      <dl>
        <dt>{t('jungle.duel')}</dt>
        <dd>{!early ? t('laneMap.few') : earlier ? <Filled text={t(`jungle.duel.${early.side}`)} parts={{ who: <b>{names.champion(earlier).name}</b> }} /> : t('jungle.duel.even')}</dd>
        <dt>{t('jungle.drake')}</dt>
        <dd>{!firstDrake ? t('laneMap.few') : firstDrake.side ? t(`jungle.drake.${firstDrake.side}`, { right: firstDrake.right }) : t('jungle.drake.coinflip')}</dd>
      </dl>
    </section>
  )
}

function WayOf({ way, names }: { way: Way; names: Names }) {
  const { t } = useTranslation()
  const word = ({ key, who, origin }: Reason) => {
    const text = <Filled text={t(key === 'losing' && way.lane === 'BOTTOM' ? 'jungle.why.losing.bot' : `jungle.why.${key}`)} parts={{ who: names.champions(who) }} />
    if (key === 'volatile') return <Volatile>{text}</Volatile>
    return <span title={origin === 'label' ? t('laneMap.label') : undefined}>{text}</span>
  }
  const said = [...way.reasons.map((reason) => <span key={reason.key}>{word(reason)}</span>), ...(way.few && way.call ? [<span key="few">{t('laneMap.few')}</span>] : [])]
  return (
    <li>
      <b>{t(`role.${way.lane}`)}</b>
      <b className={way.call ?? 'unsaid'}>{t(way.call ? `jungle.call.${way.call}` : 'laneMap.few')}</b>
      {said.length > 0 && <small>{said.map((each, i) => [i > 0 && ' · ', each])}</small>}
    </li>
  )
}
