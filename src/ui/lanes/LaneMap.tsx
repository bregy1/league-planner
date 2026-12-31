// The small map of the Rift: who wins which lane, filling in with every pick. spec: SCOUT-042
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Side } from '../../core/fixture'
import { lanesOf, lastCompleted, type Lane, type Laning, type LaneState, type Picks } from '../../core/laning'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { RoleDrawing } from '../RoleSymbol'

/** The ground of the drawing is 520 × 372. Our base is always at the bottom left. */
const PATHS: Partial<Record<Lane, string>> = { TOP: 'M44 318V52Q44 30 66 30H476', MIDDLE: 'M44 342 476 30', BOTTOM: 'M44 342H454Q476 342 476 320V54' }
/** Where ours, theirs and the call stand, in percent of width and height. */
const SPOTS: Record<Lane, Record<Side | 'call', [number, number]>> = {
  TOP: { us: [9, 60], them: [56, 8], call: [17, 15] },
  JUNGLE: { us: [27, 29], them: [66, 69], call: [25, 43] },
  MIDDLE: { us: [30, 75], them: [72, 27], call: [49, 55] },
  BOTTOM: { us: [45, 92], them: [90, 54], call: [82, 86] },
}
const at = ([left, top]: [number, number]) => ({ left: `${left}%`, top: `${top}%` })
/** The colour of the call, and of the word. */
export const lookOfLane = ({ call }: LaneState): Side | '' => (call === 'winning' || call === 'hard-winning' ? 'us' : call === 'losing' || call === 'hard-losing' ? 'them' : '')

/** How far up the lane our colour goes, in percent of it. */
const front = ({ chance }: LaneState) => Math.min(80, Math.max(20, 50 + (chance!.us - chance!.them) * 1.4))

function Line({ state }: { state: LaneState }) {
  const path = PATHS[state.lane]!
  const way = (stroke: string, dashes?: string) => <path d={path} pathLength={100} stroke={stroke} strokeWidth={13} strokeDasharray={dashes} />
  if (!state.chance) return way('var(--head)')
  const up = front(state)
  return (
    <>
      {way('var(--them)')}
      {way('var(--us)', `${up} 200`)}
      {/* Where the lane stands. */}
      <path className="front" d={path} pathLength={100} stroke="var(--ink)" strokeWidth={13} strokeDasharray={`0 ${up - 0.5} 1 200`} />
    </>
  )
}

interface Props {
  laning: Laning
  ours: Picks
  theirs: Picks
  /** The champions that were picked, in the order of the picks. */
  order: number[]
  champions: ReadonlyMap<number, Champion>
  attempt: string
  /** The stored matches are still being counted for the first time. */
  counting?: boolean
}

export function LaneMap({ laning, ours, theirs, order, champions, attempt, counting = false }: Props) {
  const { t } = useTranslation()
  const [chosen, setChosen] = useState<Lane | null>(null)
  const states = lanesOf(laning, ours, theirs)
  const complete = states.filter(({ state }) => state === 'called' || state === 'few')
  const shown = complete.find(({ lane }) => lane === chosen) ?? lastCompleted(complete, order)
  const championOf = (id: number): Champion => champions.get(id) ?? { id, name: `#${id}` }
  const laneName = (lane: Lane) => t(`role.${lane}`)
  const word = ({ state, call }: LaneState) => t(state === 'called' ? `laneMap.call.${call}` : state === 'few' && counting ? 'laneMap.counting' : `laneMap.${state}`)

  function spot(state: LaneState, side: Side) {
    const picked = side === 'us' ? state.ours : state.theirs
    if (picked.length === 0) return null
    const share = state.chance?.[side]
    return (
      <div className="at" style={at(SPOTS[state.lane][side])}>
        <div className={`spot ${side}`} title={share === undefined ? undefined : t(`laneMap.spot.${side}`, { lane: laneName(state.lane), share })}>
          {state.lane === 'JUNGLE' && <RoleDrawing role="JUNGLE" />}
          {picked.map((id) => (
            <span key={id} title={championOf(id).name}>
              <Portrait champion={championOf(id)} attempt={attempt} />
              <span className="said">{championOf(id).name}</span>
            </span>
          ))}
          {share !== undefined && <span>{t('laneMap.share', { share })}</span>}
        </div>
      </div>
    )
  }
  function call(state: LaneState) {
    const style = at(SPOTS[state.lane].call)
    const complete = state.state === 'called' || state.state === 'few'
    return (
      <div className="at" style={style}>
        {complete ? (
          <button
            type="button"
            className={`call ${lookOfLane(state)}`}
            aria-pressed={shown?.lane === state.lane}
            aria-label={state.chance ? t('laneMap.call.said', { lane: laneName(state.lane), call: word(state), ...state.chance }) : t(counting ? 'laneMap.line.counting' : 'laneMap.line.few', { lane: laneName(state.lane) })}
            onClick={() => setChosen(state.lane)}
          >
            {word(state)}
          </button>
        ) : (
          <span className="call wait">
            <span className="said">{laneName(state.lane)}: </span>
            {word(state)}
          </span>
        )}
      </div>
    )
  }

  return (
    <section className="laneMap" aria-label={t('laneMap.title')}>
      <header>
        <h2>{t('laneMap.title')}</h2>
        <span className="hint">{t('laneMap.unit')}</span>
      </header>
      <div className="rift">
        <svg viewBox="0 0 520 372" aria-hidden="true">
          <path className="ground" d="M20 372V20H500V352H20" />
          <path className="river" d="M96 66 424 306" />
          {states.map((state) => PATHS[state.lane] && <Line key={state.lane} state={state} />)}
          <circle cx="44" cy="334" r="25" fill="var(--us)" stroke="var(--us-bar)" strokeWidth="2" />
          <circle cx="476" cy="38" r="25" fill="var(--them)" stroke="var(--them-bar)" strokeWidth="2" />
        </svg>
        <div className="at base" style={at([8.5, 90])}>
          {t('laneMap.base.us')}
        </div>
        <div className="at base" style={at([91.5, 10])}>
          {t('laneMap.base.them')}
        </div>
        {states.map((state) => (
          <div key={state.lane}>
            {spot(state, 'us')}
            {spot(state, 'them')}
            {call(state)}
          </div>
        ))}
      </div>
      <p className="laneline" aria-live="polite">
        {/* A lane that has its call says so also while others are still counted. spec: SCOUT-042.S6 */}
        {counting && shown?.state !== 'called' ? <span className="hint">{t('laneMap.counting.text')}</span> : shown ? <Line1 state={shown} /> : <span className="hint">{t('laneMap.fill')}</span>}
      </p>
    </section>
  )
}

/** spec: SCOUT-042.S8 — wherever it says "volatile", it says that this comes from the labels. */
export function Volatile({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <span title={t('laneMap.volatile.hint')}>
      {children}
      <span className="said"> ({t('laneMap.volatile.hint')})</span>
    </span>
  )
}

/** spec: SCOUT-042.S6 — what there is to say about one lane. */
function Line1({ state }: { state: LaneState }) {
  const { t } = useTranslation()
  const lane = t(`role.${state.lane}`)
  const { chance, shoves, volatile, outscales } = state
  const more = [
    volatile.value && <Volatile key="volatile">{t('laneMap.volatile')}</Volatile>,
    // Nothing is said about who shoves in the jungle.
    state.lane !== 'JUNGLE' && state.state === 'called' && <span key="shoves">{t(shoves.value ? `laneMap.shoves.${shoves.value}` : 'laneMap.shoves.none')}</span>,
    // A remark from the labels, and marked as one.
    outscales.value && (
      <span key="outscales" title={t('laneMap.label')}>
        {t(`laneMap.outscales.${outscales.value}`)}
      </span>
    ),
  ].filter((each) => each !== false && each !== null)
  return (
    <>
      <b className={lookOfLane(state)}>{chance ? t('laneMap.line', { lane, call: t(`laneMap.call.${state.call}`), ...chance }) : t('laneMap.line.few', { lane })}</b>{' '}
      <span className="dim">{more.map((each, i) => [i > 0 && ' · ', each])}</span>
    </>
  )
}

/** spec: SCOUT-042.S10 — for a row of the advice whose lane would be complete with the pick. */
export function LaneOfPick({ state }: { state: LaneState }) {
  const { t } = useTranslation()
  if (state.state !== 'called' && state.state !== 'few') return null
  return <span className={`laneOfPick ${lookOfLane(state)}`}>{state.chance ? t('laneMap.row', { call: t(`laneMap.call.${state.call}`), ...state.chance }) : `· ${t('laneMap.row.few')}`}</span>
}
