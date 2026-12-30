import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { DraftPage, Fixture, FixtureGame } from '../../core/fixture'
import { again, enter, move, settled, unsaved, type Store } from './keeper'

/**
 * One game of a match. What is entered shows at once and is stored after it. Every answer of the app core is shown, also
 * one that does not know the last entries: they are laid over it until an answer does. spec: MATCH-005, DRAFT-009
 */
export function useMatch(id: string, number: number, ownResults: boolean, changes: unknown[]) {
  const [answer, setAnswer] = useState<{ number: number; page: DraftPage | null }>()
  /** As it was entered, until an answer knows all of it. */
  const [mine, setMine] = useState(() => unsaved.of(id))
  const latest = useRef(mine)
  /** Count what was entered, asked for and shown. */
  const entered = useRef(0)
  const asked = useRef(0)
  const shown = useRef(0)
  const failed = useSyncExternalStore(unsaved.subscribe, () => unsaved.ids().includes(id))
  const [moving, setMoving] = useState(false)
  /** How often a game was added or removed. */
  const [moves, setMoves] = useState(0)

  function ask() {
    const request = ++asked.current
    void settled().then(async () => {
      // A later question is waiting already.
      if (request !== asked.current) return
      const before = entered.current
      const page = await window.api.getDraft(id, number, ownResults)
      if (request < shown.current) return
      shown.current = request
      setAnswer({ number, page })
      const left = unsaved.of(id)
      // It was entered at an earlier visit, and could not be stored only after the page was opened again.
      if (left && !latest.current) setMine((latest.current = left))
      if (before !== entered.current || left) return
      latest.current = page && page.fixture
      setMine(null)
    })
  }
  useEffect(ask, [id, number, ownResults, failed, moves, ...changes])
  // Once more when the page opens, and when it is left in any way.
  useEffect(() => {
    again(id)
    return () => again(id)
  }, [id])

  function show(update: (fixture: Fixture) => Fixture): Fixture {
    latest.current = update(latest.current!)
    entered.current++
    setMine(latest.current)
    return latest.current
  }
  /** `kind`: a later change of the same kind stores this one as well. */
  function change(kind: string, update: (fixture: Fixture) => Fixture, work: Store) {
    if (!latest.current) return
    enter(show(update), kind, work)
    ask()
  }

  return {
    /** Undefined until the first answer to this game, null when it was deleted. */
    page: answer?.number === number ? answer.page : undefined,
    fixture: mine ?? answer?.page?.fixture ?? null,
    /** Something is not stored, and the advice does not know it. spec: MATCH-005.S4 */
    failed,
    /** A game is being added or removed. Nothing can be entered meanwhile. */
    moving,
    /** Changes when the player added or removed a game, so that a number can mean another game. */
    moves,
    change,
    /** `game`: which one, because it can be another one by now. */
    changeGame(game: number, update: (game: FixtureGame) => FixtureGame) {
      change(
        `game ${game}`,
        (fixture) => ({ ...fixture, games: fixture.games.map((each) => (each.number === game ? update(each) : each)) }),
        (fixture) => {
          const now = fixture.games.find((each) => each.number === game)
          return now ? window.api.saveGame(id, now) : Promise.resolve()
        },
      )
    },
    /**
     * Shows it only when it is done, so that the numbers here are always those that are stored. `then` opens another game
     * in the same step: one that is gone would look like a deleted match.
     */
    async moveGames(update: (games: FixtureGame[]) => FixtureGame[], work: () => Promise<unknown>, then: () => void): Promise<boolean> {
      setMoving(true)
      const done = await move(id, work)
      if (done) {
        show((fixture) => ({ ...fixture, games: update(fixture.games) }))
        setMoves((before) => before + 1)
        then()
      }
      setMoving(false)
      return done
    },
    again: () => again(id),
  }
}

export type OpenMatch = ReturnType<typeof useMatch>
