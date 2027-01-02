import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import type { DeletedEntry } from '../../core/entry'
import type { Fixture } from '../../core/fixture'
import { dayOf } from '../../core/team'
import { isFocusLost } from '../comparison/focus'
import { AlpineLine } from '../leagues/AlpineLine'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { Deleted } from '../shared/Deleted'
import { stays } from '../stays'
import type { TeamProps } from '../teams'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { again, forget, inTurn, move, settled, unsaved } from './keeper'
import { LiveContext } from './live'
import { MatchCard } from './MatchCard'
import { NewMatch } from './NewMatch'
import { Together } from './Together'
import { matchName } from './words'

/** So many matches are shown with all their games. spec: MATCH-006.S5 */
const WHOLE = 5

/** Where it was left: the first game without a result, or the last one. spec: MATCH-006.S2 */
export const gameToOpen = ({ games }: Pick<Fixture, 'games'>) => (games.find(({ result }) => result === null) ?? games.at(-1)!).number

/** SCR-matches. spec: MATCH-001, MATCH-005 to MATCH-007 */
export function MatchList({ status, sync, locale, view, onView, onPage }: TeamProps) {
  const { t, i18n } = useTranslation()
  const title = useRef<HTMLHeadingElement>(null)
  /** Changes when something was deleted or removed, so that the list is asked for again. */
  const [times, setTimes] = useState(0)
  const [said, setSaid] = useState('')
  const [failed, setFailed] = useState(false)
  const [deleted, setDeleted] = useState<string[]>([])
  /** A game is being removed. */
  const [moving, setMoving] = useState(false)
  /** Matches that were left before everything was stored. spec: MATCH-005.S4 */
  const open = useSyncExternalStore(unsaved.subscribe, unsaved.ids)
  const page = useAnswer(() => settled().then(async () => ({ ...(await window.api.getFixtures()), times })), [sync, status, times, open])
  const today = dayOf(useNow())
  const attempt = pictureAttempt(status, sync)
  const live = useContext(LiveContext)
  useEffect(() => {
    // The way back from a match ends here: its button is gone.
    if (isFocusLost()) title.current?.focus({ preventScroll: true })
  }, [page === undefined])
  if (!page) return null

  const show = (id: string, game: number) => onView({ ...view, fixture: { id, game } })
  async function remove(fixture: Fixture) {
    const { id } = fixture
    setDeleted((before) => [...before, id])
    setFailed(false)
    title.current?.focus({ preventScroll: true })
    try {
      await inTurn(() => window.api.removeFixture(id))
      forget(id)
      setSaid(t('match.deleted', { name: matchName(t, i18n.language, fixture) }))
    } catch {
      setDeleted((before) => before.filter((each) => each !== id))
      setFailed(true)
    }
    setTimes((before) => before + 1)
  }
  /** spec: TEAM-007.S4 */
  function showAgain({ id, name, date }: DeletedEntry) {
    setDeleted((before) => before.filter((each) => each !== id))
    setSaid(t('entries.back.match', { name: matchName(t, i18n.language, { team: { id: null, name }, date: date! }) }))
    title.current?.focus({ preventScroll: true })
    setTimes((before) => before + 1)
  }
  /** spec: MATCH-013.S1 */
  async function setLive(id: string) {
    const next = await live.set(id)
    setFailed(!next)
    if (next) show(id, gameToOpen(next))
  }
  /** spec: MATCH-002.S2 */
  async function removeGame({ id }: Fixture, n: number) {
    setMoving(true)
    title.current?.focus({ preventScroll: true })
    const done = await move(id, () => window.api.removeGame(id, n))
    if (done) setSaid(t('match.game.removed', { n }))
    setFailed(!done)
    setMoving(false)
    setTimes((before) => before + 1)
  }
  const champions = new Map(page.champions.map((champion) => [champion.id, champion]))
  const championOf = (id: number) => champions.get(id) ?? { id, name: `${id}` }
  const fixtures = page.fixtures.filter(({ id }) => !deleted.includes(id))
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="matches" heading={title} />
          <p className="hint">{t('matches.about')}</p>
        </div>
      </header>
      <p className="said" role="status">
        {said}
      </p>
      {failed && (
        <p className="error" role="alert">
          {t('matches.problem.failed')}
        </p>
      )}
      {fixtures
        .filter(({ id }) => open.includes(id))
        .map((fixture) => (
          <p key={fixture.id} className="error" role="alert">
            {t('matches.unsaved', { name: matchName(t, i18n.language, fixture) })}{' '}
            <button type="button" onClick={() => again(fixture.id)}>
              {t('match.unsaved.again')}
            </button>
          </p>
        ))}
      {fixtures.length === 0 && <p>{t('matches.none')}</p>}
      <NewMatch
        {...{ page, view, onPage, locale }}
        onCreated={(id) => {
          // The page of a match that was there already opens it where it was left. spec: IMP-002.S4
          const known = fixtures.find((fixture) => fixture.id === id)
          show(id, known ? gameToOpen(known) : 1)
        }}
      />
      {page.own && <AlpineLine changes={[page]} onTeams={() => onPage('teams')} />}
      {page.together.games > 0 && <Together together={page.together} attempt={attempt} locale={locale} />}
      {fixtures.length > 0 && (
        <section className="history" aria-label={t('matches.all')}>
          {fixtures.map((fixture, i) => (
            <MatchCard
              key={fixture.id}
              {...{ fixture, today, championOf, attempt, locale }}
              older={i >= WHOLE}
              onOpen={(game = gameToOpen(fixture)) => show(fixture.id, game)}
              onDelete={() => void remove(fixture)}
              isFresh={page.fresh.includes(fixture.id)}
              isLive={live.fixture?.id === fixture.id}
              onLive={() => void setLive(fixture.id)}
              writer={page.writtenBy[fixture.id]}
              // Until the list is new, a number can mean another game. While an entry waits, no number may change.
              canMove={!moving && page.times === times && !open.includes(fixture.id) && !(fixture.id in page.writtenBy)}
              onRemove={(game) => void removeGame(fixture, game)}
            />
          ))}
        </section>
      )}
      <Deleted kind="match" changes={[page]} onBack={showAgain} locale={locale} />
    </>
  )
}
