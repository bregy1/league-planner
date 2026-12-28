import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FIXTURE_LEAGUES, type FixtureLeague, type FixtureProblem, type FixturesPage } from '../../core/fixture'
import { dayOf } from '../../core/team'
import type { TeamProps } from '../teams'
import { inTurn } from './keeper'
import { isWholeDate } from './words'

interface Props extends Pick<TeamProps, 'view' | 'onPage'> {
  page: FixturesPage
  onCreated(id: string): void
}

/** spec: MATCH-001 */
export function NewMatch({ page: { own, teams, fixtures }, view, onPage, onCreated }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [team, setTeam] = useState(view.team)
  const [date, setDate] = useState(() => dayOf(Date.now()))
  const [chosen, setLeague] = useState<FixtureLeague | null>(null)
  const [withDraft, setWithDraft] = useState(true)
  const [fearless, setFearless] = useState(true)
  const [problem, setProblem] = useState<FixtureProblem | 'failed' | null>(null)
  const [busy, setBusy] = useState(false)
  // The newest one was not always entered last, but it is the nearest to the next match.
  const league = chosen ?? fixtures[0]?.league ?? 'alpine'
  const against = teams.find((each) => each.id === team) ?? teams[0]
  const toTeams = (
    <button type="button" onClick={() => onPage('teams')}>
      {t('matches.toTeams')}
    </button>
  )
  if (!against) {
    return (
      <section className="new" aria-label={t('matches.new')}>
        <p>{t('matches.noTeam')}</p>
        {toTeams}
      </section>
    )
  }
  async function create(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!isWholeDate(date)) return setProblem('date')
    setBusy(true)
    try {
      const result = await inTurn(() => window.api.saveFixture({ id: null, teamId: against!.id, date, league, withDraft, fearless }))
      if (result.ok) return onCreated(result.id)
      setProblem(result.reason)
    } catch {
      setProblem('failed')
    }
    setBusy(false)
  }
  return (
    <form className="new" aria-label={t('matches.new')} onSubmit={create} noValidate>
      {!own && (
        <p className="noOwn">
          {t('matches.noOwn')} {toTeams}
        </p>
      )}
      <label>
        {t('matches.foe')}
        <select value={against.id} onChange={({ target }) => setTeam(target.value)}>
          {teams.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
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
      <label className="check">
        <input type="checkbox" checked={withDraft} onChange={({ target }) => setWithDraft(target.checked)} />
        {t('matches.withDraft')}
      </label>
      <label className="check">
        <input type="checkbox" checked={fearless} onChange={({ target }) => setFearless(target.checked)} />
        {t('match.fearless')}
      </label>
      <button type="submit" className="primary">
        {t('matches.new')}
      </button>
      <p id={`${id}-problem`} className="error" role="alert">
        {problem && t(`matches.problem.${problem}`)}
      </p>
    </form>
  )
}
