// What is open and chosen on SCR-synergies. It stays while the app runs. spec: SYN-001.S2
import { useState } from 'react'
import { PAGE, type DuoQueue, type LaneId } from '../../core/synergy'

export const PARTS = ['pairs', 'answers', 'rules', 'players'] as const
export type Part = (typeof PARTS)[number]

export interface View {
  part: Part
  /** The same for the pairs and the answers. */
  lane: LaneId
  ours: boolean
  champion: number | null
  worst: boolean
  count: number
  chosen: [number, number] | null
  theirs: [number, number] | null
  answerCount: number
  queue: DuoQueue
  /** The two players that are open, by their places. */
  duo: [number, number]
}

let kept: View = {
  ...{ part: 'pairs', lane: 'BOTTOM+UTILITY', ours: false, champion: null, worst: false, count: PAGE },
  ...{ chosen: null, theirs: null, answerCount: PAGE, queue: 'all', duo: [0, 1] },
}

export type SetView = (change: Partial<View>) => void

export function useView(): [View, SetView] {
  const [view, setView] = useState(kept)
  return [view, (change) => setView((now) => (kept = { ...now, ...change }))]
}
