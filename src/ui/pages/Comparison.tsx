import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../core/match'
import type { ComparisonPage } from '../../core/team'
import { Bans } from '../comparison/Bans'
import { Bar } from '../comparison/Bar'
import { Board } from '../comparison/Board'
import { chosenIn, idOf, laneOf, same, usesIn, type Chosen, type Side } from '../comparison/chosen'
import { Details } from '../comparison/Details'
import { Unplaced } from '../comparison/Unplaced'
import { pictureAttempt } from '../PageBar'
import { PublicSources } from '../PublicNumbers'
import type { TeamProps, TeamView } from '../teams'
import { count, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

type Series = TeamView['series'][string]
const FIRST_SERIES: Series = { gone: [], lineup: [] }

/** SCR-comparison. spec: SCOUT-012 to SCOUT-020 */
export function Comparison(props: TeamProps) {
  const { t } = useTranslation()
  const { status, sync, view, onView, onPage } = props
  const asked = view.team
  const series = (asked !== null && view.series[asked]) || FIRST_SERIES
  const answer = useAnswer(async () => ({ asked, page: await window.api.getComparison(asked, series.lineup, series.gone) }), [asked, series, sync, status])
  // The chosen team was deleted, so the next one takes its place.
  const lost = answer !== undefined && asked !== null && answer.asked === asked && (answer.page.kind === 'noTeam' || answer.page.team.id !== asked)
  useEffect(() => {
    if (lost) onView({ ...view, team: null, chosen: null })
  }, [lost])
  if (!answer || lost) return null
  const { page } = answer
  if (page.kind === 'comparison') return <Compared {...props} page={page} />
  return (
    <div className="comparison">
      <header className="bar">
        <div className="top">
          <h1>{t('comparison.title')}</h1>
        </div>
      </header>
      <section className="panel">
        <h2>{t('comparison.noTeam.title')}</h2>
        <p>{t('comparison.noTeam')}</p>
        {!page.own && <p>{t('comparison.answers.noOwn')}</p>}
        <button className="primary" type="button" onClick={() => onPage('teams')}>
          {t('comparison.toTeams')}
        </button>
      </section>
    </div>
  )
}

function Compared({ status, sync, locale, view, onView, onPage, page }: TeamProps & { page: ComparisonPage }) {
  const { t } = useTranslation()
  const fieldId = useId()
  const attempt = pictureAttempt(status, sync)
  const champions = useAnswer(() => window.api.getChampions(), [attempt]) ?? []
  const { id } = page.team
  const { gone, lineup } = view.series[id] ?? FIRST_SERIES
  const chosen = chosenIn(page, view.chosen)
  const [pointed, setPointed] = useState<Chosen[]>([])
  const [all, setAll] = useState(false)
  /** What was chosen or marked stays on the board, so that no row goes away under the mouse. */
  const [pinned, setPinned] = useState<ReadonlySet<string>>(() => new Set(chosen && [idOf(chosen)]))
  const [said, setSaid] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const details = useRef<HTMLElement>(null)
  /** The champion whose button has the focus, by `idOf`. */
  const held = useRef<string | null>(null)
  /** The champion that gets the focus as soon as it is drawn. */
  const next = useRef<string | null>(null)

  useLayoutEffect(() => {
    const target = next.current && document.getElementById(next.current)
    next.current = null
    if (target) goTo(target, details.current)
  })
  // What had the focus can leave the page with new numbers. The keyboard then goes on beside it. spec: NFR-ACC-001.S1
  useEffect(() => {
    if (held.current === null || document.activeElement !== document.body) return
    const [side, role] = held.current.split('-')
    const target = document.getElementById(held.current) ?? document.querySelector<HTMLElement>(`#${side}-${role} [tabindex="0"]`) ?? heading.current
    target?.focus({ preventScroll: true })
  })

  const pin = (place: Chosen) => !pinned.has(idOf(place)) && setPinned(new Set([...pinned, idOf(place)]))
  /** From here on this team stays, also when another one gets an earlier match day. spec: SCOUT-018.S3 */
  const change = (series: Partial<Series>) => onView({ ...view, team: id, chosen, series: { ...view.series, [id]: { gone, lineup, ...series } } })

  function choose(place: Chosen) {
    pin(place)
    onView({ ...view, chosen: place })
    const { use } = usesIn(page, place.side).find((each) => same(each, place))!
    const { name } = use.champion
    const answers = 'answers' in use ? use.answers.length : 0
    setSaid(answers > 0 ? t('comparison.said.answers', { ...count(locale, answers), name }) : t('comparison.said.chosen', { name }))
  }
  function toggleGone(champion: number, name: string) {
    const back = gone.includes(champion)
    const left = back ? gone.filter((each) => each !== champion) : [...gone, champion]
    change({ gone: left })
    setSaid(t(back ? 'comparison.said.back' : 'comparison.said.gone', { name, n: wholeNumber(locale, left.length) }))
  }
  function reset() {
    change({ gone: [] })
    setSaid(t('comparison.said.reset'))
    // The button leaves the page.
    document.getElementById(fieldId)?.focus()
  }
  /** spec: SCOUT-020 */
  function play(role: Role, side: Side, player: { id: string; name: string }) {
    const choice = laneOf(page, role).choice[side].map((each) => each.id)
    change({ lineup: [...lineup.filter((each) => !choice.includes(each)), player.id] })
    setSaid(t('comparison.said.plays', { name: player.name, role: t(`role.${role}`) }))
  }

  /** spec: SCOUT-018.S4 */
  useEffect(() => {
    function press({ key, repeat, ctrlKey, altKey, metaKey, target }: KeyboardEvent) {
      if (key.toLowerCase() !== 'g' || repeat || ctrlKey || altKey || metaKey) return
      if (!(target instanceof Element) || target.closest('input, select, textarea, dialog')) return
      const focused = target.closest<HTMLElement>('[data-champion]')
      const champion = focused ? Number(focused.dataset.champion) : chosen?.champion
      const found = [...usesIn(page, 'them'), ...usesIn(page, 'us')].find((each) => each.champion === champion)
      if (found) toggleGone(found.champion, found.use.champion.name)
    }
    document.addEventListener('keydown', press)
    return () => document.removeEventListener('keydown', press)
  })

  return (
    <div
      className="comparison"
      onFocus={({ target }) => (held.current = target.closest<HTMLElement>('[data-place]')?.dataset.place ?? null)}
      onBlur={() => (held.current = null)}
    >
      <Bar
        {...{ page, champions, heading, fieldId, attempt, locale }}
        gone={gone.length}
        onTeam={(team) => onView({ ...view, team, chosen: null })}
        onFind={(place, name) => {
          if (!place) return setSaid(t('comparison.find.none', { name }))
          choose(place)
          next.current = idOf(place)
        }}
        onReset={reset}
        onRenew={() => {
          void window.api.renewTeam(id)
          setSaid(t('comparison.said.renew', { name: page.team.name }))
        }}
      />
      <p className="said" role="status">
        {said}
      </p>
      {!page.own && (
        <section className="panel">
          <h2>{t('comparison.noOwn.title')}</h2>
          <p>{t('comparison.noOwn')}</p>
          <button className="primary" type="button" onClick={() => onPage('teams')}>
            {t('comparison.toTeams')}
          </button>
        </section>
      )}
      <Bans {...{ page, chosen, attempt, locale }} onChoose={choose} onPoint={setPointed} />
      <div className="work">
        <Unplaced key={id} names={page.unplaced} />
        <Board
          {...{ page, chosen, pointed, all, pinned, attempt, locale }}
          onAll={setAll}
          onChoose={choose}
          onGone={(place, name) => {
            pin(place)
            toggleGone(place.champion, name)
          }}
          onPlay={play}
        >
          {page.own && <PublicSources state={page.public} patch={status.patch} />}
        </Board>
        {chosen && (
          <Details
            {...{ page, chosen, attempt, locale }}
            box={details}
            onGone={(place, name) => toggleGone(place.champion, name)}
            onTeams={() => onPage('teams')}
            onHold={() => !same(view.chosen, chosen) && onView({ ...view, chosen })}
          />
        )}
      </div>
    </div>
  )
}

/** Shows the champion on the board and its details, which come first when they stand above it. */
function goTo(target: HTMLElement, details: HTMLElement | null) {
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'nearest' })
  if (details && details.getBoundingClientRect().bottom <= target.getBoundingClientRect().top) details.scrollIntoView({ block: 'nearest' })
}
