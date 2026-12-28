import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { QUESTIONS, type Question } from '../../core/draft'
import type { Role } from '../../core/match'
import type { ComparisonPage } from '../../core/team'
import { First, Losses, NoAnswer, Pair, ThinRoles, WhatIsLeft } from '../comparison/Answer'
import { Asks } from '../comparison/Asks'
import { shortAnswer, type Short } from '../comparison/short'
import { Bans } from '../comparison/Bans'
import { Bar } from '../comparison/Bar'
import { Board } from '../comparison/Board'
import { foeIn, idOf, laneOf, same, SIDES, useOf, usesIn, type Chosen, type Side } from '../comparison/chosen'
import { Details } from '../comparison/Details'
import { Find } from '../comparison/Find'
import { NoOwn, NoTeam } from '../comparison/Missing'
import { Unplaced } from '../comparison/Unplaced'
import { FIRST_SERIES, useNextMatch } from '../comparison/useNextMatch'
import { useWide } from '../comparison/useWide'
import { pictureAttempt } from '../PageBar'
import { PublicSources } from '../PublicNumbers'
import type { TeamProps, TeamView } from '../teams'
import { count, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useAnswer } from '../useAnswer'

type Series = TeamView['series'][string]

/** SCR-comparison. spec: SCOUT-012 to SCOUT-020, DRAFT-001 to DRAFT-007 */
export function Comparison(props: TeamProps) {
  const { t } = useTranslation()
  const page = useNextMatch(props, (team, { lineup, gone }) => window.api.getComparison(team, lineup, gone))
  if (!page) return null
  if (page.kind === 'comparison') return <Compared {...props} page={page} />
  return <NoTeam title={t('comparison.title')} own={page.own} onTeams={() => props.onPage('teams')} />
}

function Compared({ status, sync, locale, view, onView, onPage, page }: TeamProps & { page: ComparisonPage }) {
  const { t } = useTranslation()
  const fieldId = useId()
  const attempt = pictureAttempt(status, sync)
  const champions = useAnswer(() => window.api.getChampions(), [attempt]) ?? []
  const { id } = page.team
  const { gone, lineup } = view.series[id] ?? FIRST_SERIES
  const [team, setTeam] = useState(id)
  // The page Teams changes the team as well, so the choice itself says for which one it was made.
  const kept = view.chosen?.team === id ? view.chosen : { team: id, foes: {}, them: null, us: null }
  const isGone = useOf(page, kept.them)?.gone === true
  /** One that is gone is of interest only as long as its details are open. */
  const at: Record<Side, Chosen | null> = { them: foeIn(page, isGone && view.ask !== 'counter' ? null : kept.them), us: useOf(page, kept.us) ? kept.us : null }
  /** The own champion that was chosen can have left the board, with another player or another team. */
  const ask: Question | null = view.ask ?? (at.us ? null : 'ban')
  /** The champion the page is about, if it is about one. */
  const chosen = ask === 'counter' ? at.them : ask === null ? at.us : null
  const wide = useWide()
  const [pointed, setPointed] = useState<Chosen[]>([])
  const [all, setAll] = useState(false)
  /** What was chosen or marked stays on the board, so that no row goes away under the mouse. */
  const [pinned, setPinned] = useState<ReadonlySet<string>>(() => new Set(SIDES.flatMap((side) => at[side] ? [idOf(at[side])] : [])))
  const [said, setSaid] = useState('')
  // Another team. A new `key` for the whole page would be shorter, but it would take the focus from the choice of the team.
  if (team !== id) {
    setTeam(id)
    setPointed([])
    setAll(false)
    setPinned(new Set(SIDES.flatMap((side) => at[side] ? [idOf(at[side])] : [])))
    setSaid('')
  }
  const subject = { page, pair: view.pair, foes: kept.foes, foe: at.them }
  const short = Object.fromEntries(QUESTIONS.map((each) => [each, shortAnswer(t, locale, each, subject)])) as Record<Question, Short>
  const heading = useRef<HTMLHeadingElement>(null)
  const details = useRef<HTMLElement>(null)
  /** The champion whose button has the focus, by `idOf`. */
  const held = useRef<string | null>(null)
  /** The champion that gets the focus as soon as it is drawn. */
  const next = useRef<string | null>(null)
  /** Something was chosen, and its large number is to be seen as soon as it is drawn. */
  const fresh = useRef(view.fact !== null)
  /** The choice was made inside the box, which now shows something else. */
  const inside = useRef(false)
  const toAnswer = () => details.current?.querySelector('h2')?.focus({ preventScroll: true })

  useLayoutEffect(() => {
    const target = next.current && document.getElementById(next.current)
    next.current = null
    if (target) {
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'nearest' })
    }
    if (inside.current) toAnswer()
    inside.current = false
    // Beside the board the details are always in sight. After `Still`, which would keep the board in its place.
    if (fresh.current && !wide && details.current) bringInSight(details.current.querySelector('.large, .caption')!, heading.current!.closest('.bar')!)
    fresh.current = false
  })
  // The button that led here is gone with its page. spec: NFR-ACC-001.S1, DRAFT-008.S3
  useEffect(() => {
    if (view.fact && ask) setSaid(t('draft.said', { question: short[ask].title, answer: short[ask].answer }))
    if (document.activeElement !== document.body) return
    if (view.fact) toAnswer()
    else heading.current?.focus({ preventScroll: true })
  }, [])
  // What had the focus can leave the page with new numbers. The keyboard then goes on beside it. spec: NFR-ACC-001.S1
  useEffect(() => {
    if (held.current === null || document.activeElement !== document.body) return
    const [side, role] = held.current.split('-')
    const target = document.getElementById(held.current) ?? document.querySelector<HTMLElement>(`#${side}-${role} [tabindex="0"]`) ?? heading.current
    target?.focus({ preventScroll: true })
  })

  const pin = (place: Chosen) => !pinned.has(idOf(place)) && setPinned(new Set([...pinned, idOf(place)]))
  /** From here on this team stays, also when another one gets an earlier match day. spec: SCOUT-018.S3 */
  const change = (series: Partial<Series>) =>
    onView({ ...view, team: id, chosen: { ...kept, ...(chosen && { [chosen.side]: chosen }) }, series: { ...view.series, [id]: { gone, lineup, ...series } } })

  function open(ask: Question) {
    fresh.current = true
    // spec: SCOUT-016.S4
    onView({ ...view, ask, fact: null, chosen: isGone ? { ...kept, them: null } : view.chosen })
    const about = ask === 'counter' && isGone ? shortAnswer(t, locale, ask, { ...subject, foe: foeIn(page, null) }) : short[ask]
    setSaid(t('draft.said', { question: about.title, answer: about.answer }))
  }
  /** Other two players, or other champions on the other side. */
  function changePair(change: Partial<Pick<TeamView, 'pair'>>, foes = kept.foes) {
    onView({ ...view, ...change, chosen: { ...kept, foes } })
    const { title, answer } = shortAnswer(t, locale, 'pair', { ...subject, ...change, foes })
    setSaid(t('draft.said', { question: title, answer }))
  }
  /** spec: DRAFT-001.S5 */
  function choose(place: Chosen) {
    pin(place)
    fresh.current = true
    inside.current = details.current?.contains(document.activeElement) === true
    onView({ ...view, ask: place.side === 'them' ? 'counter' : null, fact: null, chosen: { ...kept, [place.side]: place } })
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
      // Not in the sidebar or the status bar.
      if (target !== document.body && !target.closest('.comparison')) return
      const focused = target.closest<HTMLElement>('[data-champion]')
      const champion = focused ? Number(focused.dataset.champion) : chosen?.champion
      const found = [...usesIn(page, 'them'), ...usesIn(page, 'us')].find((each) => each.champion === champion)
      if (found) toggleGone(found.champion, found.use.champion.name)
    }
    document.addEventListener('keydown', press)
    return () => document.removeEventListener('keydown', press)
  })

  function answer() {
    const parts = { page, attempt, locale, box: details }
    if (chosen) {
      return (
        <Details
          key={`details-${id}`}
          {...parts}
          chosen={chosen}
          onGone={(place, name) => toggleGone(place.champion, name)}
          onTeams={() => onPage('teams')}
          onHold={() => !same(kept[chosen.side], chosen) && onView({ ...view, chosen: { ...kept, [chosen.side]: chosen } })}
        />
      )
    }
    const { title } = short[ask!]
    const names = new Map([...champions, ...page.lanes.flatMap(({ theirs, ours }) => [...theirs, ...ours].map(({ champion }) => champion))].map(({ id, name }) => [id, name]))
    const props = { ...parts, title, label: t('draft.answer', { question: title }), onChoose: choose, fact: view.fact, gone: gone.flatMap((id) => names.get(id) ?? []) }
    if (ask === 'ban') return <Bans {...props} onPoint={setPointed} />
    if (ask === 'pair') {
      return (
        <Pair
          {...props}
          pair={view.pair}
          foes={kept.foes}
          onPair={(pair) => changePair({ pair })}
          onFoe={(role, champion) => changePair({}, { ...kept.foes, [role]: champion })}
        />
      )
    }
    const Answer = { counter: NoAnswer, first: First, thin: ThinRoles, lose: Losses, left: WhatIsLeft }[ask!]
    return <Answer {...props} />
  }
  const about = answer()
  return (
    <div
      className="comparison"
      onFocus={({ target }) => (held.current = target.closest<HTMLElement>('[data-place]')?.dataset.place ?? null)}
      onBlur={() => (held.current = null)}
    >
      <Bar
        title={t('comparison.title')}
        match={page}
        {...{ heading, locale }}
        onTeam={(team) => onView({ ...view, team, chosen: null, fact: null })}
        onRenew={() => {
          void window.api.renewTeam(id)
          setSaid(t('comparison.said.renew', { name: page.team.name }))
        }}
      >
        {gone.length > 0 && (
          <span className="count">
            <span>{t('comparison.gone.count', { n: wholeNumber(locale, gone.length) })}</span>
            <Tip text={t('comparison.gone.reset.meaning')} onClick={reset}>
              {t('comparison.gone.reset')}
            </Tip>
          </span>
        )}
      </Bar>
      <p className="said" role="status">
        {said}
      </p>
      {!page.own && <NoOwn onTeams={() => onPage('teams')} />}
      <Asks {...{ short, ask, attempt }} onAsk={open}>
        <Find
          key={id}
          {...{ page, champions, fieldId, attempt }}
          onFind={(place, name) => {
            if (!place) return setSaid(t('comparison.find.none', { name }))
            choose(place)
            next.current = idOf(place)
          }}
        />
      </Asks>
      <div className="work">
        {!wide && about}
        <Unplaced names={page.unplaced} />
        <Board
          key={id}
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
        {wide && about}
      </div>
    </div>
  )
}

/** Scrolls only as far as it has to, and not at all when the number is in sight. The bar covers the top of the page. */
function bringInSight(number: Element, bar: Element) {
  const page = number.closest('.page')!
  const { top, bottom } = number.getBoundingClientRect()
  const [from, to] = [Math.max(page.getBoundingClientRect().top, bar.getBoundingClientRect().bottom), page.getBoundingClientRect().bottom]
  if (top < from) page.scrollTop -= from - top + 10
  else if (bottom > to) page.scrollTop += bottom - to + 10
}
