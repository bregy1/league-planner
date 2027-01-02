import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Step } from '../../core/advice'
import { knowsPickOrder, takenIn, withRole, type DraftPage, type Fixture, type FixtureGame, type Side } from '../../core/fixture'
import { laningOf, type Picks } from '../../core/laning'
import type { Role } from '../../core/match'
import type { Champion, Status } from '../../core/types'
import { JunglePlan, WinBoxes } from '../lanes/GamePlan'
import { LaneMap } from '../lanes/LaneMap'
import { isFocusLost } from '../comparison/focus'
import { WhoPlays } from '../comparison/WhoPlays'
import { PlayerResults } from '../OwnResults'
import type { TeamProps } from '../teams'
import { ownName } from '../teams/ownName'
import { wholeNumber } from '../time'
import { Advice } from './Advice'
import { Chooser } from './Chooser'
import { DataAge } from './DataAge'
import { turnOf, withEntered, withEntry, withoutEntry, type Slot } from './entry'
import { Face } from './Face'
import { TeamLacks } from './Fits'
import { Bans, Five, Substitutes } from './Sides'
import type { OpenMatch } from './useMatch'
import { Entering, useCanEnter } from './writer'

interface Props extends Pick<TeamProps, 'view' | 'onView' | 'onPage'> {
  match: OpenMatch
  page: DraftPage
  /** As it was entered, also what `page` does not know yet. */
  fixture: Fixture
  number: number
  champions: ReadonlyMap<number, Champion>
  /** The buttons for the result. */
  results: ReactNode
  /** To the draft preparation against this team. */
  onPrepare(): void
  say(text: string): void
  status: Status
  attempt: string
  locale: string
}

/** The draft of one game with its advice, and with ten picks how to win. spec: DRAFT-009 to DRAFT-016, DRAFT-018, SCOUT-018, SCOUT-020.S3, SCOUT-026 */
export function Draft(props: Props) {
  const { match, page, fixture, number, champions, results, onPrepare, say, status, view, onView, onPage, attempt, locale } = props
  const { t } = useTranslation()
  const game = fixture.games.find((each) => each.number === number)!
  const [slot, setSlot] = useState<Slot | null>(null)
  const [text, setText] = useState('')
  /** Where the last champion went in, for "Undo". */
  const lastAt = useRef<number | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const phase = useRef<HTMLElement>(null)
  const canEnter = useCanEnter()
  /** The field gets the focus when the page opens and after every entry, so that the next name can be typed. */
  const toField = useRef(game.result === null)
  const championOf = (id: number): Champion => champions.get(id) ?? { id, name: `#${id}` }
  const taken = useMemo(() => takenIn(fixture, number), [fixture, number])
  const advice = useMemo(() => withEntered(page.advice, page.fixture, fixture, number, championOf), [page, fixture, number, champions])
  const turn = turnOf(game, slot)
  // spec: SCOUT-042 — from the picks as they are entered, so that the map follows each one at once.
  const laning = useMemo(() => laningOf(page.lanes.sums, page.lanes.labels), [page.lanes])
  const picksOf = (side: Side): Picks => Object.fromEntries(advice.places[side].flatMap(({ role, champion }) => (champion ? [[role, champion.id]] : [])))
  const picks = { us: picksOf('us'), them: picksOf('them') }
  // Not `useEffect`: it could run after the next click, and take the wish of that click for a page that is gone.
  useLayoutEffect(() => {
    if (!toField.current) return
    toField.current = false
    ;(field.current ?? phase.current)?.focus({ preventScroll: true })
  })

  // The field goes when somebody else writes, and is there again with "Write myself". spec: TEAM-008.S2
  const couldEnter = useRef(canEnter)
  useLayoutEffect(() => {
    if (couldEnter.current === canEnter) return
    couldEnter.current = canEnter
    if (canEnter || isFocusLost()) (field.current ?? phase.current)?.focus({ preventScroll: true })
  }, [canEnter])

  const change = (update: (game: FixtureGame) => FixtureGame) => match.changeGame(number, update)
  const words = ({ kind, side, number }: Step) => t(`match.turn.${kind}.${side}`, { n: wholeNumber(locale, number) })

  function enter(champion: Champion | null) {
    if (champion && taken.has(champion.id)) return say(t('match.gone', { champion: champion.name }))
    const entered = withEntry(game, slot, champion?.id ?? null)
    if (!entered || !turn) return
    change((now) => withEntry(now, slot, champion?.id ?? null)?.game ?? now)
    lastAt.current = entered.at
    setSlot(null)
    setText('')
    toField.current = true
    const next = turnOf(entered.game, null)
    say(t('match.entered', { champion: champion?.name ?? t('match.noBan'), place: words(turn), next: next ? words(next) : t('match.complete') }))
  }
  function takeBack(at: number, next: Slot | null) {
    const entry = game.log[at]
    if (!entry) return
    change((now) => withoutEntry(now, at)?.game ?? now)
    say(t('match.takenBack', { champion: entry.champion === null ? t('match.noBan') : championOf(entry.champion).name }))
    lastAt.current = null
    setSlot(next)
    toField.current = true
  }
  const slotOf = (at: number) => withoutEntry(game, at)?.slot ?? null
  function undo() {
    const at = lastAt.current ?? game.log.length - 1
    // What was put into a gap leaves the gap open again.
    takeBack(at, at < game.log.length - 1 ? slotOf(at) : null)
  }
  function choose(next: Slot) {
    setSlot(next)
    toField.current = true
  }
  function setRole(side: Side, { id, name }: Champion, role: Role) {
    change((now) => withRole(now, advice.places[side], id, role))
    say(t('match.role.said', { champion: name, role: t(`role.${role}`) }))
    // The control that was used can be gone, or belong to another champion.
    toField.current = true
  }
  /** spec: DRAFT-020.S4 */
  function setBlind(blind: Role) {
    change((now) => ({ ...now, blind }))
    say(t('advice.blind.said', { role: t(`role.${blind}`) }))
  }
  /** `instead`: whose place they take. */
  const setLineup = (players: string[], instead: string[]) =>
    match.change(
      'lineup',
      (now) => ({ ...now, lineup: [...now.lineup.filter((id) => !instead.includes(id)), ...players] }),
      ({ id, lineup }) => window.api.setFixtureLineup(id, lineup),
    )
  const setPlayer = (choice: { id: string }[], player: string) => setLineup([player], choice.map(({ id }) => id))
  /** spec: IMP-005.S2 */
  const setFive = (players: string[], members: string[]) => setLineup(players, members)
  const bans = (side: Side) => <Bans {...{ side, game, turn, slot, championOf, attempt }} onSlot={choose} onRemove={(at) => takeBack(at, slotOf(at))} />
  const five = (side: Side) => (
    <Five
      {...{ side, advice, turn, slot, attempt, locale }}
      ordered={knowsPickOrder(game)}
      lanes={page.comparison?.lanes ?? []}
      onSlot={choose}
      onRemove={({ id }) => {
        const at = game.log.findIndex(({ champion }) => champion === id)
        takeBack(at, slotOf(at))
      }}
      onRole={(champion, role) => setRole(side, champion, role)}
    >
      {page.comparison && page.own && fixture.team.id !== null && (
        <WhoPlays
          id={side === 'us' ? page.own.id : fixture.team.id}
          name={side === 'us' ? ownName(t, page.own.name) : fixture.team.name}
          lineup={fixture.lineup}
          onLineup={setFive}
          changes={[page]}
          disabled={!canEnter}
          locale={locale}
        >
          <Substitutes side={side} lanes={page.comparison.lanes} lineup={fixture.lineup} onPlayer={setPlayer} />
        </WhoPlays>
      )}
    </Five>
  )
  const { after, gone } = advice
  // Until the app core has answered to a change, its plan can be about other champions. spec: SCOUT-026.S11
  const asked = page.fixture.games.find((each) => each.number === number)
  const isAsked = asked?.log === game.log && asked.roles === game.roles
  const win = !turn && isAsked ? page.win : null
  const map = (
    <LaneMap
      laning={laning}
      ours={picks.us}
      theirs={picks.them}
      order={game.log.flatMap(({ kind, champion }) => (kind === 'pick' && champion !== null ? [champion] : []))}
      {...{ champions, attempt }}
      counting={page.lanes.counting}
    />
  )
  const then = slot ? t('match.turn.other') : after ? t(`match.then.${after.kind}.${after.side}`) : t('match.then.last')
  const team = (side: Side) => (
    <div className={`half ${side}`} data-turn={turn?.side === side ? '' : undefined}>
      {bans(side)}
      {five(side)}
    </div>
  )
  return (
    <>
      <div className="tools">
        <Entering className="filter" label={t('match.first')}>
          {(['us', 'them'] as const).map((each) => (
            <button key={each} type="button" aria-pressed={game.first === each} onClick={() => change((now) => ({ ...now, first: each }))}>
              {t(`match.first.${each}`)}
            </button>
          ))}
        </Entering>
        {page.comparison && <PlayerResults view={view} onView={onView} />}
        <span className="end">{results}</span>
      </div>
      <div className="stage">
        {team('us')}
        {/* Whose turn it is, in the colour of that side and with an arrow to it. spec: DRAFT-009.S5, DRAFT-009.S8 */}
        <div className={`phase ${turn?.side ?? ''}`}>
          {turn && (
            <span className="arrow" aria-hidden="true">
              {turn.side === 'us' ? '◀' : '▶'}
            </span>
          )}
          <div>
            <strong ref={phase} tabIndex={-1}>
              {turn ? words(turn) : t('match.complete')}
            </strong>
            <span>{turn ? then : game.result === null && t('match.complete.text')}</span>
          </div>
          <button type="button" disabled={game.log.length === 0 || !canEnter} onClick={undo}>
            <span aria-hidden="true">↶</span> {t('match.undo')}
          </button>
        </div>
        <div className="middle">
          {turn ? (
            <div className="withMap">
              {/* Beside the field and the first advice where there is room, else below the advice. */}
              {map}
              {canEnter && (
                <Chooser
                  {...{ field, text, turn, taken, champions, attempt }}
                  lanes={page.comparison?.lanes ?? []}
                  places={advice.places}
                  onText={setText}
                  onEnter={enter}
                  onEscape={() => (text ? setText('') : setSlot(null))}
                />
              )}
              <Advice {...{ advice, page, fixture, turn, game, attempt, locale, onPage }} patch={status.patch} onBlind={setBlind} laning={laning} picks={picks} />
            </div>
          ) : (
            <div className="atTen">
              {win && (
                <section className="tenPlan" aria-label={t('plan.title')}>
                  <WinBoxes
                    win={win}
                    places={advice.places}
                    // Without a clear plan only the warning stays. spec: SCOUT-026.S5
                    reasons={(page.plans?.ours.reasons ?? []).filter(({ kind }) => page.plans?.ours.clear || kind === 'care')}
                    name={fixture.team.name}
                    locale={locale}
                  />
                </section>
              )}
              <div className="underPlan">
                {map}
                {win && <JunglePlan jungle={win.jungle} places={advice.places} />}
              </div>
            </div>
          )}
          <TeamLacks lacks={advice.lacks} ours={advice.places.us} />
          {gone.length > 0 && (
            <div className="goneBefore">
              <span>{t('match.goneBefore')}</span>
              <ul>
                {gone.map((champion) => (
                  <li key={champion.id}>
                    <Face champion={champion} attempt={attempt} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {team('them')}
      </div>
      {/* spec: DRAFT-023.S4 — where the questions were, because the head has no room for it. */}
      {fixture.team.id !== null && (
        <button type="button" className="toPreparation" onClick={onPrepare}>
          {t('match.prepare')}
        </button>
      )}
      {page.comparison && <DataAge page={page.comparison} status={status} locale={locale} />}
    </>
  )
}
