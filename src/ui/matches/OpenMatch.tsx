import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { resultAfter, withGame, withoutGame, type Fixture, type FixtureInput, type Result } from '../../core/fixture'
import type { Champion } from '../../core/types'
import { isFocusLost } from '../comparison/focus'
import { EnemyOfMatch } from '../comparison/PlayerName'
import { pictureAttempt } from '../PageBar'
import { ChangedBy, Overtaken, useNews } from '../shared/News'
import { comparedWith, type TeamProps } from '../teams'
import { FromLeague } from '../leagues/FromLeague'
import { ownName } from '../teams/ownName'
import { useAnswer } from '../useAnswer'
import { useShowing } from '../useShowing'
import { Details } from './Details'
import { Draft } from './Draft'
import { FromRiot } from './FromRiot'
import { Head } from './Head'
import { forget, inTurn } from './keeper'
import { LiveContext } from './live'
import { Results } from './Results'
import { gameToOpen } from './MatchList'
import { useMatch } from './useMatch'
import { CanEnter, useWriter, WriterLine, YouWrite } from './writer'
import { matchName, matchTime } from './words'

interface Props extends TeamProps {
  id: string
  /** The game that is open. */
  number: number
}

const inputOf = ({ id, team, date, startsAt, league, withDraft, fearless }: Fixture): FixtureInput => ({ id, teamId: team.id ?? '', date, startsAt: startsAt ?? null, league, withDraft, fearless })
async function saveSettings(fixture: Fixture) {
  const result = await window.api.saveFixture(inputOf(fixture))
  if (!result.ok) throw new Error(result.reason)
}

/** SCR-match. spec: MATCH-002 to MATCH-005, MATCH-012 */
export function OpenMatch(props: Props) {
  const { id, number, status, sync, locale, view, onView, onPage } = props
  const { t, i18n } = useTranslation()
  const match = useMatch(id, number, view.ownResults, [sync, status])
  const { page, fixture, failed, moving, change, changeGame, moveGames } = match
  const { news, read } = useNews('match', id, [page])
  // spec: TEAM-008
  const { isLocked, write, ...writing } = useWriter(id, [sync, status, page])
  const listed = useAnswer(() => window.api.getChampions(), [status])
  const stored = useAnswer(() => window.api.getMatchGames(id), [id, sync, status, page])
  const title = useRef<HTMLHeadingElement>(null)
  /** `times`: the same sentence twice is read out twice. */
  const [said, setSaid] = useState({ text: '', times: 0 })
  const say = (text: string) => setSaid(({ times }) => ({ text, times: times + 1 }))
  /** A game could not be added or removed, or the match not deleted. */
  const [problem, setProblem] = useState(false)
  const live = useContext(LiveContext)
  // spec: SCOUT-008.S1, A-344 — a match opens the players of both teams; the own ones are kept fresh anyway.
  useShowing(fixture?.team.id ? [fixture.team.id] : [], [], { kind: 'match', id })
  /** spec: MATCH-013.S2 — set after the line is there, so that a screen reader reads it. */
  const [gone, setGone] = useState('')
  useEffect(() => {
    setGone(live.replaced?.by === id ? t('live.gone', { name: matchName(t, i18n.language, live.replaced.before) }) : '')
  }, [live.replaced?.by, live.replaced?.before.id])
  const isThere = fixture !== null
  useEffect(() => {
    if (!isThere) return
    title.current?.closest('.page')?.scrollTo(0, 0)
    // The field for the next champion has taken it already, if there is one.
    if (isFocusLost()) title.current?.focus({ preventScroll: true })
  }, [isThere])
  const toList = () => onView({ ...view, fixture: null })
  const open = (game: number) => onView({ ...view, fixture: { id, game } })
  // It was deleted in the meantime, or only this game of it by somebody else.
  useEffect(() => {
    if (page !== null) return
    void window.api.getFixtures().then(({ fixtures }) => {
      const still = fixtures.find((each) => each.id === id)
      if (still) return open(gameToOpen(still))
      forget(id)
      toList()
    })
  }, [page === null])

  /** Also those of the stored games, which can be missing in the list of the current patch. */
  const champions = useMemo(() => {
    const all = new Map<number, Champion>()
    const lanes = page?.comparison?.lanes ?? []
    for (const { champion } of lanes.flatMap(({ ours, theirs }) => [...ours, ...theirs])) all.set(champion.id, champion)
    const places = page ? [...page.advice.places.us, ...page.advice.places.them].flatMap(({ champion }) => champion ?? []) : []
    for (const champion of [...places, ...(listed ?? [])]) all.set(champion.id, champion)
    return all
  }, [page, listed])

  const game = fixture?.games.find((each) => each.number === number)
  if (!fixture || !game) return null
  const attempt = pictureAttempt(status, sync)
  const gameName = (number: number) => t('match.game', { n: number })

  async function addGame() {
    const next = fixture!.games.length + 1
    const done = await moveGames(withGame, () => window.api.addGame(id), () => {
      say(t('match.game.added', { n: next }))
      open(next)
    })
    setProblem(!done)
  }
  async function removeGame(which: number) {
    // The later games move up, so that the open one stays open. When it is the one that goes, the next one is open, or the last.
    const isBefore = which < number || number === fixture!.games.length
    const done = await moveGames((games) => withoutGame(games, which), () => window.api.removeGame(id, which), () => {
      say(t('match.game.removed', { n: which }))
      if (isBefore) open(number - 1)
    })
    setProblem(!done)
    title.current?.focus({ preventScroll: true })
  }
  function setResult(pressed: Result) {
    const result = resultAfter(game!.result, pressed)
    changeGame(number, (now) => ({ ...now, result }))
    say(result ? t(`match.result.said.${result}`, { game: gameName(number) }) : t('match.result.said.none', { game: gameName(number) }))
  }
  const settings = (changed: Partial<Pick<Fixture, 'withDraft' | 'fearless' | 'date' | 'league' | 'startsAt'>>) => change('settings', (now) => ({ ...now, ...changed }), saveSettings)
  function remove() {
    void inTurn(() => window.api.removeFixture(id)).then(
      () => {
        forget(id)
        toList()
      },
      () => {
        setProblem(true)
        title.current?.focus({ preventScroll: true })
      },
    )
  }

  const isLive = live.fixture?.id === id
  async function toggleLive() {
    setProblem(!(isLive ? await live.close() : await live.set(id)))
  }

  const results = (
    <>
      <YouWrite writer={writing.writer} />
      <Results result={game.result} onResult={setResult} />
      <Details found={stored} number={number} />
    </>
  )
  return (
    <EnemyOfMatch value={fixture.team.id}>
      <CanEnter value={!isLocked}>
        <Head
          {...{ fixture, number, title, locale }}
          own={page?.own?.name}
          onList={toList}
          onGame={open}
          canMove={!failed && !moving && !isLocked}
          onAdd={() => void addGame()}
          onRemove={(which) => void removeGame(which)}
          onWhen={(changed) => {
            settings(changed)
            say(t('match.when.said', { league: t(`match.league.${changed.league}`), date: matchTime(i18n.language, changed.date, changed.startsAt) }))
          }}
          onFearless={(fearless) => settings({ fearless })}
          onDelete={remove}
          isLive={isLive}
          onLive={() => void toggleLive()}
          onOverview={() => {
            onView(comparedWith(view, fixture.team.id))
            onPage('facts')
          }}
        />
        <p className="hint liveGone" role="status">
          {gone}
        </p>
        <Overtaken by={news?.overtakenBy} what="match" onRead={read} />
        <FromLeague fixture={fixture} own={ownName(t, page?.own?.name)} changes={[sync, status, page]} />
        <FromRiot id={id} changes={[sync, status, fixture.date]} locale={locale} />
        <p className="said" role="status">
          <span key={said.times}>{said.text}</span>
        </p>
        {problem && (
          <p className="error" role="alert">
            {t('matches.problem.failed')}
          </p>
        )}
        {failed && (
          <p className="error" role="alert">
            {t('match.unsaved')}{' '}
            <button type="button" onClick={match.again}>
              {t('match.unsaved.again')}
            </button>
          </p>
        )}
        <WriterLine {...writing} onWrite={() => void write()} locale={locale} />
        {/* The numbers of the games are about to change, so nothing is entered meanwhile. */}
        <div className="entries" inert={moving}>
          {!fixture.withDraft ? (
            <section className="without">
              <h2>{t('match.without', { n: number })}</h2>
              <div>
                {results}
                {game.log.length === 0 && <span className="dim">{t('match.without.text')}</span>}
                {fixture.team.id !== null && (
                  <button type="button" disabled={isLocked} onClick={() => settings({ withDraft: true })}>
                    {t('match.without.add')}
                  </button>
                )}
              </div>
            </section>
          ) : (
            page && (
              <Draft
                // The same number after a game was removed is another game. One that Riot adds changes nothing (MATCH-010.S7).
                key={`${number} ${match.moves}`}
                {...{ match, page, fixture, number, champions, results, attempt, status, locale, view, onView, onPage }}
                say={say}
                onPrepare={() => {
                  onView({ ...comparedWith(view, fixture.team.id), part: 'prep' })
                  onPage('facts')
                }}
              />
            )
          )}
        </div>
        <ChangedBy news={news} locale={locale} />
      </CanEnter>
    </EnemyOfMatch>
  )
}
