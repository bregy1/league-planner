// The one match that is live: what the pages know about it, and its entry at the top of the sidebar. spec: MATCH-013
import { createContext, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { draftProgress, type Fixture } from '../../core/fixture'
import type { TeamView } from '../teams'
import { wholeNumber } from '../time'
import { inTurn } from './keeper'
import { gameToOpen } from './MatchList'
import { matchName } from './words'

export interface Live {
  fixture: Fixture | null
  /** The game of it that was open last, else the one a match opens at. */
  game: number
  /** The one that gave its place to another one (`by`). */
  replaced: { by: string; before: Fixture } | null
  /** Sets a match live and returns it. Null: that did not work. */
  set(id: string): Promise<Fixture | null>
  close(): Promise<boolean>
}

const NONE: Live = { fixture: null, game: 1, replaced: null, set: async () => null, close: async () => false }
export const LiveContext = createContext<Live>(NONE)

export function useLiveMatch({ fixture: open }: TeamView): Live {
  const [fixture, setFixture] = useState<Fixture | null>(null)
  const [left, setLeft] = useState<{ id: string; game: number; of: number }>()
  const [replaced, setReplaced] = useState<Live['replaced']>(null)
  const latest = useRef(0)
  const ask = useCallback(async () => {
    const request = ++latest.current
    // Without readable data there is none, and the page says why.
    const answer = await window.api.getLive().catch(() => null)
    if (request === latest.current) setFixture(answer)
    return answer
  }, [])
  useEffect(() => {
    void ask()
    return window.api.onChange(() => void ask())
  }, [ask])

  // spec: MATCH-013.S3 — the game it was left on. After another one was added or removed, the number can mean another game.
  useEffect(() => {
    if (fixture && open?.id === fixture.id) setLeft({ ...open, of: fixture.games.length })
  }, [open?.id, open?.game, fixture?.id, fixture?.games.length])
  useEffect(() => {
    if (open?.id !== replaced?.by) setReplaced(null)
  }, [open?.id])

  const kept = fixture && left?.id === fixture.id && left.of === fixture.games.length && fixture.games.some(({ number }) => number === left.game)
  const shown = fixture && open?.id === fixture.id ? open.game : kept ? left.game : fixture ? gameToOpen(fixture) : 1
  return {
    fixture,
    game: shown,
    replaced,
    async set(id) {
      const before = fixture
      try {
        await inTurn(() => window.api.setLive(id))
      } catch {
        return null
      }
      const next = await ask()
      if (next && before && before.id !== id) setReplaced({ by: id, before })
      return next
    },
    async close() {
      try {
        await inTurn(() => window.api.setLive(null))
      } catch {
        return false
      }
      setReplaced(null)
      await ask()
      return true
    },
  }
}

interface EntryProps {
  live: Live
  /** Its draft is the page that is open. */
  current: boolean
  onOpen(): void
  locale: string
}

/** At the top of the sidebar of the area Team. spec: MATCH-013.S1, MATCH-013.S4 */
export function LiveEntry({ live: { fixture, game, close }, current, onOpen, locale }: EntryProps) {
  const { t, i18n } = useTranslation()
  /** The match that was closed, named when it is shown, so that it follows the language (SET-025.S2). */
  const [closed, setClosed] = useState<{ fixture: Fixture; done: boolean }>()
  const shown = fixture?.games.find((each) => each.number === game)
  const progress = shown && draftProgress(shown)
  return (
    <div className="live" role="group" aria-label={t('live.match')}>
      <span className="said" role="status">
        {closed && (closed.done ? t('live.gone', { name: matchName(t, i18n.language, closed.fixture) }) : t('matches.problem.failed'))}
      </span>
      {fixture && shown && (
        <>
          <button type="button" className="liveOpen" aria-current={current ? 'page' : undefined} onClick={onOpen}>
            <span className="liveTag">{t('live.mark')}</span> <b>{fixture.team.name}</b>
            <small>
              {t('live.progress', {
                n: wholeNumber(locale, game),
                progress: !fixture.withDraft ? t('live.noDraft') : progress ? t(`live.${progress.kind}`, { n: progress.entered }) : t('live.locked'),
              })}
            </small>
          </button>
          <button
            type="button"
            className="liveX"
            aria-label={t('live.close')}
            title={t('live.close')}
            onClick={({ currentTarget }) => {
              // This button goes with the entry, so the keyboard goes to the switch of the areas above it.
              currentTarget.closest('.side')?.querySelector<HTMLElement>('.areas [aria-pressed=true]')?.focus()
              void close().then((done) => setClosed({ fixture, done }))
            }}
          >
            ×
          </button>
        </>
      )}
    </div>
  )
}
