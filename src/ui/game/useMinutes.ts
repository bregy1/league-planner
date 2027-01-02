import { useEffect, useState } from 'react'
import type { Course } from '../../core/match'
import type { Minutes } from '../../core/minutes'
import type { Account } from '../../core/types'
import { useAnswer } from '../useAnswer'

/** A game that is only passed by is not asked for. spec: GAME-006.S6 */
const SETTLED = 500

export interface MinutesOfGame {
  /** Undefined until it is known what is stored. `asking`: Riot is asked, or is about to be. */
  state: 'stored' | 'asking' | 'noKey' | 'gone' | 'failed' | undefined
  course: Pick<Course, 'times' | 'players'> | null
  again(): void
}

/** The minutes of a game, from Riot when they are not stored and a view wants them. Make it anew for another game. spec: GAME-006 */
export function useMinutes(id: string, accounts: Account[], wanted: boolean): MinutesOfGame {
  const [asked, setAsked] = useState<Minutes | null>()
  // Also when the page was left and opened again before Riot answered. spec: GAME-006.S2
  const stored = useAnswer(() => window.api.getMinutes(id), [id, accounts])
  const minutes = asked === undefined || stored?.state === 'stored' ? stored : asked
  // The app core has written down what went wrong.
  const ask = () => window.api.loadMinutes(id).catch((): Minutes => ({ state: 'failed' })).then(setAsked)
  const isOpen = minutes?.state === 'open'
  useEffect(() => {
    if (!wanted || !isOpen) return
    const timer = setTimeout(() => void ask(), SETTLED)
    return () => clearTimeout(timer)
  }, [wanted, isOpen])
  return {
    state: minutes === undefined ? undefined : minutes === null ? 'gone' : isOpen ? 'asking' : (minutes.state as Exclude<MinutesOfGame['state'], 'asking'>),
    course: minutes?.state === 'stored' ? minutes.course : null,
    again: () => {
      setAsked({ state: 'open' })
    },
  }
}
