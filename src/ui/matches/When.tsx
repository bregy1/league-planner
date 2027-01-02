import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FIXTURE_LEAGUES, type Fixture, type FixtureLeague } from '../../core/fixture'
import { clockOf, momentOf } from '../../core/leagueMatch'
import { isWholeDate, matchTime } from './words'
import { useCanEnter } from './writer'

export type WhenChange = Pick<Fixture, 'date' | 'league' | 'startsAt'>
interface Entered extends Pick<Fixture, 'date' | 'league'> {
  /** "20:00", or empty. */
  time: string
}

interface Props {
  fixture: Fixture
  onSave(changed: WhenChange): void
}

/** The league, the date and the time in the head. Without the enemy team they can only be read. spec: MATCH-008, IMP-003 */
export function When({ fixture: { team, date, league, startsAt }, onSave }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const [open, setOpen] = useState<Entered | null>(null)
  const [problem, setProblem] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const first = useRef<HTMLSelectElement>(null)
  const byClick = useRef(false)
  const canEnter = useCanEnter()
  const isOpen = open !== null && canEnter
  const time = startsAt === undefined ? '' : clockOf(startsAt)
  useEffect(() => {
    if (byClick.current) (isOpen ? first : button).current?.focus({ preventScroll: true })
  }, [isOpen])
  function turn(on: boolean) {
    byClick.current = true
    setProblem(false)
    setOpen(on ? { date, league, time } : null)
  }
  if (!open || !canEnter) {
    return (
      <span className="when">
        <span className="dim">
          {t(`match.league.${league}`)} · {matchTime(i18n.language, date, startsAt)}
        </span>
        {team.id !== null && canEnter && (
          <button ref={button} type="button" className="quiet" aria-label={t('match.when')} title={t('match.when')} onClick={() => turn(true)}>
            <span aria-hidden="true">✎</span>
          </button>
        )}
      </span>
    )
  }
  function save(event: FormEvent) {
    event.preventDefault()
    if (!isWholeDate(open!.date)) return setProblem(true)
    const { date: day, league: where, time: at } = open!
    // The time of day stays with another date. spec: IMP-003.S4
    if (day !== date || where !== league || at !== time) onSave({ date: day, league: where, startsAt: momentOf(day, at) ?? undefined })
    turn(false)
  }
  return (
    <form className="when" aria-label={t('match.when')} noValidate onSubmit={save} onKeyDown={({ key }) => key === 'Escape' && turn(false)}>
      <select ref={first} aria-label={t('matches.league')} value={open.league} onChange={({ target }) => setOpen({ ...open, league: target.value as FixtureLeague })}>
        {FIXTURE_LEAGUES.map((each) => (
          <option key={each} value={each}>
            {t(`match.league.${each}`)}
          </option>
        ))}
      </select>
      <input
        type="date"
        aria-label={t('matches.date')}
        value={open.date}
        aria-invalid={problem}
        aria-describedby={`${id}-problem`}
        onChange={({ target }) => {
          setOpen({ ...open, date: target.value })
          setProblem(false)
        }}
      />
      <input type="time" aria-label={t('matches.time')} title={t('matches.time.meaning')} value={open.time} onChange={({ target }) => setOpen({ ...open, time: target.value })} />
      <button type="submit" className="primary">
        {t('match.when.save')}
      </button>
      <button type="button" onClick={() => turn(false)}>
        {t('match.when.cancel')}
      </button>
      <span id={`${id}-problem`} className="error" role="alert">
        {problem && t('matches.problem.date')}
      </span>
    </form>
  )
}
