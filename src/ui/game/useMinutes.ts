import { useEffect, useState } from 'react'
import type { Course } from '../../core/match'
import type { Minutes } from '../../core/minutes'
import type { Account } from '../../core/types'
import { useAnswer } from '../useAnswer'

/** A game that is only passed by is not asked for. spec: GAME-006.S6 */
const SETTLED = 500

type Happened = Extract<Minutes, { state: 'stored' }>['happened']
export interface MinutesOfGame {
  /** Undefined until it is known what is stored. `asking`: Riot is asked, or is about to be. */
  state: 'stored' | 'asking' | 'noKey' | 'gone' | 'failed' | undefined
  course: Pick<Course, 'times' | 'players'> | null
  /** With the minutes. `asking`: as for them. */
  happened: (Omit<Happened, 'state'> & { state: 'known' | 'asking' | 'noKey' | 'gone' | 'failed' }) | null
  again(): void
}

/**
 * The minutes of a game, from Riot when they are not stored and a view wants them. `all`: it wants what happened in them as well.
 * Make it anew for another game. spec: GAME-006
 */
export function useMinutes(id: string, accounts: Account[], wanted: boolean, all: boolean): MinutesOfGame {
  const [asked, setAsked] = useState<Minutes | null>()
  // Also when the page was left and opened again before Riot answered. spec: GAME-006.S2
  const stored = useAnswer(() => window.api.getMinutes(id), [id, accounts])
  const minutes = asked === undefined || stored?.state === 'stored' ? stored : asked
  // The app core has written down what went wrong.
  const ask = () => window.api.loadMinutes(id).catch((): Minutes => ({ state: 'failed' })).then(setAsked)
  const isOpen = minutes?.state === 'open'
  const before = minutes?.state === 'stored' ? minutes.happened : null
  // spec: GAME-006.S7 — what the last request brought, as long as nothing newer is stored.
  const happened = before?.state === 'open' && asked?.state === 'stored' ? asked.happened : before
  const answer = happened?.state === 'open' && asked?.state === 'failed' ? 'failed' : happened?.state
  const isPart = answer === 'open'
  const asks = (wanted && isOpen) || (all && isPart)
  useEffect(() => {
    if (!asks) return
    const timer = setTimeout(() => void ask(), SETTLED)
    return () => clearTimeout(timer)
  }, [asks])
  return {
    state: minutes === undefined ? undefined : minutes === null ? 'gone' : isOpen ? 'asking' : (minutes.state as Exclude<MinutesOfGame['state'], 'asking'>),
    course: minutes?.state === 'stored' ? minutes.course : null,
    happened: happened && { ...happened, state: answer === undefined || answer === 'open' ? 'asking' : answer },
    again: () => {
      setAsked({ state: 'open' })
    },
  }
}
