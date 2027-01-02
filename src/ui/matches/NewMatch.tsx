import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FIXTURE_LEAGUES, type FixtureLeague, type FixtureProblem, type FixturesPage } from '../../core/fixture'
import { clockOf, momentOf, type PagePreview, type PageResult } from '../../core/leagueMatch'
import type { PageMatch, PageOfTeam, ReadPages } from '../../core/leaguePage'
import { dayOf } from '../../core/team'
import { HowToCopy, PageField } from '../leagues/PageField'
import { WhichIsOurs } from '../leagues/WhichIsOurs'
import type { TeamProps } from '../teams'
import { count } from '../time'
import { inTurn } from './keeper'
import { isWholeDate } from './words'

interface Props extends Pick<TeamProps, 'view' | 'onPage' | 'locale'> {
  page: FixturesPage
  onCreated(id: string): void
}

/** The page of a match that stands in the form. */
interface Pasted {
  match: PageMatch
  preview: PagePreview
  /** The page of the enemy, pasted as well. */
  team: PageOfTeam | null
}
/** `wrong`: the text is no page that can be read here. */
type Note = { kind: 'wrong' } | { kind: 'said'; text: string }

const isNamedLike = (a: string, b: string) => a.normalize('NFKC').toLowerCase().trim() === b.normalize('NFKC').toLowerCase().trim()
const withRiotId = ({ members }: PageOfTeam) => members.filter(({ riotId }) => riotId !== null).length

/** By hand, or from the page of a match at the Prime League. spec: MATCH-001, IMP-002 */
export function NewMatch({ page: { own, teams, fixtures }, view, onPage, onCreated, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [team, setTeam] = useState(view.team)
  const [date, setDate] = useState(() => dayOf(Date.now()))
  const [time, setTime] = useState('')
  const [chosen, setLeague] = useState<FixtureLeague | null>(null)
  const [withDraft, setWithDraft] = useState(true)
  const [fearless, setFearless] = useState(true)
  const [problem, setProblem] = useState<FixtureProblem | 'failed' | null>(null)
  const [busy, setBusy] = useState(false)
  const [pasted, setPasted] = useState<Pasted | null>(null)
  const [note, setNote] = useState<Note | null>(null)
  /** It is stored, but not everybody of the page is in the team. */
  const [done, setDone] = useState<Extract<PageResult, { ok: true }> | null>(null)
  const submit = useRef<HTMLButtonElement>(null)
  // The next thing to do with a page is to create the match.
  const isReady = pasted !== null && pasted.preview.ours !== null
  useEffect(() => {
    if (isReady) submit.current?.focus({ preventScroll: true })
  }, [isReady])
  // The newest one was not always entered last, but it is the nearest to the next match.
  const league = chosen ?? fixtures[0]?.league ?? 'alpine'
  const against = teams.find((each) => each.id === team) ?? teams[0]
  /** The enemy on the page, as soon as it is clear who of both that is. */
  const foe = pasted && pasted.preview.ours !== null ? pasted.match.teams[pasted.preview.ours === 0 ? 1 : 0] : null
  /** Nobody of them is known, neither from the app nor from the page. spec: IMP-002.S3 */
  const isUnknown = foe !== null && pasted!.preview.enemy === null && foe.riotIds.length === 0 && (pasted!.team === null || withRiotId(pasted!.team) === 0)
  const toTeams = (
    <button type="button" onClick={() => onPage('teams')}>
      {t('matches.toTeams')}
    </button>
  )
  const say = (text: string) => setNote({ kind: 'said', text })

  function finish(result: PageResult) {
    if (!result.ok) return say(t(`league.problem.${result.reason}`))
    setPasted(null)
    if (result.left.length === 0) return onCreated(result.id)
    setDone(result)
  }
  /** What the app knows about the match of a page. One that is in the app already opens with what is new. spec: IMP-002.S4 */
  async function take(match: PageMatch, team: PageOfTeam | null, chosen: 0 | 1 | null) {
    setBusy(true)
    setNote(null)
    setDone(null)
    setProblem(null)
    try {
      const preview = await window.api.previewMatchPage(match, chosen)
      if (preview.fixtureId !== null && preview.ours !== null) finish(await inTurn(() => window.api.followMatchPage(preview.fixtureId!, match, preview.ours)))
      else {
        setPasted({ match, preview, team })
        setDate(match.startsAt === null ? '' : dayOf(match.startsAt))
        setTime(match.startsAt === null ? '' : clockOf(match.startsAt))
      }
    } catch {
      say(t('matches.problem.failed'))
    }
    setBusy(false)
  }
  function read(pages: ReadPages | null) {
    if (pages?.match) return void take(pages.match, pages.team, null)
    const page = pages?.team
    if (!page) return setNote({ kind: 'wrong' })
    if (!foe) return say(t('league.isTeam', { name: page.name }))
    // spec: IMP-002.S7
    const isTheirs = page.key !== null && foe.key !== null ? page.key === foe.key : isNamedLike(page.name, foe.name)
    if (!isTheirs) return say(t('league.otherTeam', { name: page.name, foe: foe.name }))
    setPasted({ ...pasted!, team: page })
    setNote(withRiotId(page) === 0 ? { kind: 'said', text: t('league.noPlayers', { name: page.name }) } : null)
  }
  async function create(event: FormEvent) {
    event.preventDefault()
    if (busy || (pasted && !foe) || isUnknown) return
    if (!isWholeDate(date)) return setProblem('date')
    setBusy(true)
    const startsAt = momentOf(date, time)
    try {
      if (pasted) finish(await inTurn(() => window.api.saveMatchPage({ match: pasted.match, ours: pasted.preview.ours!, team: pasted.team, date, startsAt, withDraft, fearless })))
      else {
        const result = await inTurn(() => window.api.saveFixture({ id: null, teamId: against!.id, date, ...(startsAt !== null && { startsAt }), league, withDraft, fearless }))
        if (result.ok) return onCreated(result.id)
        setProblem(result.reason)
      }
    } catch {
      setProblem('failed')
    }
    setBusy(false)
  }

  /** What the page says beside the fields. */
  function onThePage(): string {
    const { match, preview, team } = pasted!
    const [ours, theirs] = [match.teams[preview.ours!], foe!]
    const handedIn = ours.five && theirs.five ? 'both' : theirs.five ? 'them' : ours.five ? 'us' : 'none'
    const people = Math.max(theirs.riotIds.length, team ? withRiotId(team) : 0)
    return [
      match.bestOf !== null && t('league.bestOf', { n: match.bestOf }),
      t(`league.lineups.${handedIn}`),
      preview.enemy === null && people > 0 && t('league.foe.created', { name: theirs.name, ...count(locale, people) }),
    ]
      .filter(Boolean)
      .join(' · ')
  }

  const hasFields = pasted ? foe !== null : against !== undefined
  return (
    <form className="new" aria-label={t('matches.new')} onSubmit={create} noValidate>
      {!pasted && !against && (
        <p>
          {t('matches.noTeam')} {toTeams}
        </p>
      )}
      {pasted && !foe && <WhichIsOurs match={pasted.match} onChoose={(ours) => void take(pasted.match, pasted.team, ours)} />}
      {hasFields && (
        <>
          {!own && (
            <p className="noOwn">
              {t('matches.noOwn')} {toTeams}
            </p>
          )}
          {foe ? (
            <p className="foe">
              <span>{t('matches.foe')}</span>
              <b>
                {pasted!.preview.enemy?.name ?? foe.name} {pasted!.preview.enemy === null && <span className="freshTag">{t('league.foe.new')}</span>}
              </b>
            </p>
          ) : (
            <label>
              {t('matches.foe')}
              <select value={against!.id} onChange={({ target }) => setTeam(target.value)}>
                {teams.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {t('matches.date')}
            <input
              type="date"
              value={date}
              required
              aria-invalid={problem === 'date'}
              aria-describedby={`${id}-problem`}
              onChange={({ target }) => {
                setDate(target.value)
                setProblem(null)
              }}
            />
          </label>
          {/* spec: IMP-003.S2 */}
          <label title={t('matches.time.meaning')}>
            {t('matches.time')}
            <input type="time" value={time} onChange={({ target }) => setTime(target.value)} />
          </label>
          {foe ? (
            <p className="foe">
              <span>{t('matches.league')}</span>
              <b>{t('match.league.prime')}</b>
            </p>
          ) : (
            <label>
              {t('matches.league')}
              <select value={league} onChange={({ target }) => setLeague(target.value as FixtureLeague)}>
                {FIXTURE_LEAGUES.map((each) => (
                  <option key={each} value={each}>
                    {t(`match.league.${each}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="check">
            <input type="checkbox" checked={withDraft} onChange={({ target }) => setWithDraft(target.checked)} />
            {t('matches.withDraft')}
          </label>
          <label className="check">
            <input type="checkbox" checked={fearless} onChange={({ target }) => setFearless(target.checked)} />
            {t('match.fearless')}
          </label>
          <button ref={submit} type="submit" className="primary" aria-disabled={busy || isUnknown}>
            {t('matches.new')}
          </button>
        </>
      )}
      {pasted && (
        <button
          type="button"
          onClick={() => {
            setPasted(null)
            setNote(null)
            setDate(dayOf(Date.now()))
            setTime('')
          }}
        >
          {t('league.discard')}
        </button>
      )}
      {foe && <p className="onPage">{onThePage()}</p>}
      <p id={`${id}-problem`} className="error" role="alert">
        {problem && t(`matches.problem.${problem}`)}
      </p>
      <div className="paste">
        <label htmlFor={`${id}-page`}>{t(isUnknown ? 'league.field.team' : 'league.field')}</label>
        <PageField id={`${id}-page`} label={t(isUnknown ? 'league.field.team' : 'league.field')} placeholder={t('league.field.example')} describedBy={`${id}-note`} disabled={busy} onRead={read} />
        <div id={`${id}-note`} role="status">
          {isUnknown && !note && <p>{t('league.needsTeam', { name: foe!.name })}</p>}
          {note && <p className="error">{note.kind === 'wrong' ? <HowToCopy page="match" /> : note.text}</p>}
          {done && (
            <p>
              {t('league.done')} {t('league.left', { names: done.left.join(', ') })}{' '}
              <button type="button" onClick={() => onCreated(done.id)}>
                {t('matches.open')}
              </button>
            </p>
          )}
        </div>
      </div>
    </form>
  )
}
