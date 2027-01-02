// The drawing of the Rift, for the draft and for a game that was played. spec: SCOUT-042, GAME-008
import type { ReactNode } from 'react'
import type { Side } from '../../core/fixture'
import type { Lane } from '../../core/laning'

/** The ground of the drawing is 520 × 372. Our base is always at the bottom left. */
const PATHS: Partial<Record<Lane, string>> = { TOP: 'M44 318V52Q44 30 66 30H476', MIDDLE: 'M44 342 476 30', BOTTOM: 'M44 342H454Q476 342 476 320V54' }
/** Where ours, theirs and the call stand, in percent of width and height. */
export const SPOTS: Record<Lane, Record<Side | 'call', [number, number]>> = {
  TOP: { us: [9, 60], them: [56, 8], call: [17, 15] },
  JUNGLE: { us: [27, 29], them: [66, 69], call: [25, 43] },
  MIDDLE: { us: [30, 75], them: [72, 27], call: [49, 55] },
  BOTTOM: { us: [45, 92], them: [90, 54], call: [82, 86] },
}
export const at = ([left, top]: [number, number]) => ({ left: `${left}%`, top: `${top}%` })

/** `up`: how far up the lane our colour goes, in percent of it. Null: nothing is known. */
function Line({ lane, up }: { lane: Lane; up: number | null }) {
  const path = PATHS[lane]
  if (!path) return null
  const way = (stroke: string, dashes?: string) => <path d={path} pathLength={100} stroke={stroke} strokeWidth={13} strokeDasharray={dashes} />
  if (up === null) return way('var(--head)')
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
  lanes: { lane: Lane; up: number | null }[]
  /** What stands at the two bases. */
  us: string
  them: string
  /** Placed with `at`. */
  children: ReactNode
}

/** Stands in a `.laneMap`, which has the colours. */
export function Rift({ lanes, us, them, children }: Props) {
  return (
    <div className="rift">
      <svg viewBox="0 0 520 372" aria-hidden="true">
        <path className="ground" d="M20 372V20H500V352H20" />
        <path className="river" d="M96 66 424 306" />
        {lanes.map((each) => (
          <Line key={each.lane} {...each} />
        ))}
        <circle cx="44" cy="334" r="25" fill="var(--us)" stroke="var(--us-bar)" strokeWidth="2" />
        <circle cx="476" cy="38" r="25" fill="var(--them)" stroke="var(--them-bar)" strokeWidth="2" />
      </svg>
      <div className="at base" style={at([8.5, 90])}>
        {us}
      </div>
      <div className="at base" style={at([91.5, 10])}>
        {them}
      </div>
      {children}
    </div>
  )
}
