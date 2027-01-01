import { useTranslation } from 'react-i18next'
import { OWN_TEAM, type TeamChoice, type TeamChoices } from '../../core/analysis'
import { Questions } from '../matches/Questions'
import { DataAge } from '../matches/DataAge'
import { matchDay } from '../matches/words'
import type { TeamProps } from '../teams'
import { useAnswer } from '../useAnswer'
import { NotesBox } from './NotesBox'
import { useNotes } from './useNotes'

interface Props extends Pick<TeamProps, 'view' | 'onView' | 'status' | 'sync' | 'locale'> {
  choices: TeamChoices
  onTeams(): void
  attempt: string
}

/** Why there are no questions, and with `toTeams` where that is put right. */
interface Lack {
  text: string
  toTeams?: boolean
}

/** Of the teams that are chosen on the page: can the questions be asked, and about whom the notes are. spec: DRAFT-023.S3 */
export function preparedFor({ teams }: TeamChoices, analysed: string[], hidden: string | null) {
  const idOf = ({ id, own }: TeamChoice) => (own ? OWN_TEAM : id)
  const chosen = analysed.flatMap((id) => teams.find((team) => idOf(team) === id) ?? [])
  const enemies = chosen.filter(({ own }) => !own)
  let lack: Lack | null = null
  if (!teams.some(({ own }) => own)) lack = { text: 'draft.missing.noOwn.text', toTeams: true }
  else if (enemies.length === 0) lack = teams.length === 1 ? { text: 'prep.need.noEnemy', toTeams: true } : { text: 'prep.need.enemy' }
  else if (enemies.length === 2) lack = { text: 'prep.need.two' }
  else if (enemies.length === chosen.length) lack = { text: 'prep.need.us' }
  else if (chosen.some((team) => idOf(team) === hidden)) lack = { text: 'prep.need.hidden' }
  return { enemies, lack }
}

/** The part "Draft preparation" of SCR-facts. spec: DRAFT-023, DRAFT-024 */
export function Preparation(props: Props) {
  const { choices, view, onTeams, locale } = props
  const { t } = useTranslation()
  const { enemies, lack } = preparedFor(choices, view.analysed, view.hidden)
  if (!lack) return <Against key={enemies[0]!.id} {...props} enemy={enemies[0]!} />
  return (
    <div className="prep">
      <p className="an-none">
        {t(lack.text)}{' '}
        {lack.toTeams && (
          <button type="button" className="link" onClick={onTeams}>
            {t('comparison.toTeams')}
          </button>
        )}
      </p>
      {enemies.length > 0 && (
        <div className="prep-alone">
          {enemies.map((enemy) => (
            <Alone key={enemy.id} enemy={enemy} locale={locale} />
          ))}
        </div>
      )}
    </div>
  )
}

function Alone({ enemy, locale }: { enemy: TeamChoice; locale: string }) {
  const team = useNotes(enemy.id)
  return <NotesBox name={enemy.name} team={team} locale={locale} />
}

/** With both teams: the questions, and the notes beside them. */
function Against({ enemy, view, onView, status, sync, locale, attempt }: Props & { enemy: TeamChoice }) {
  const { t, i18n } = useTranslation()
  const team = useNotes(enemy.id)
  const { lineups, ownResults } = view
  const found = useAnswer(() => window.api.getPreparation(enemy.id, Object.values(lineups).flat(), ownResults), [lineups, ownResults, sync, status])
  const gone = found?.advice.gone.map(({ name }) => name) ?? []
  return (
    <div className="prep">
      <div className="prep-grid">
        <div className="prep-questions">
          {found && team.notes && (
            <>
              {/* spec: DRAFT-023.S2 */}
              {gone.length > 0 && <p className="prep-gone">{t('prep.gone', { day: matchDay(i18n.language, found.fixture.date), names: gone.join(', ') })}</p>}
              <Questions
                {...{ view, onView, attempt, locale }}
                page={found}
                answers={team.notes.answers}
                onAnswer={(ask, answer) => team.type({ answers: { [ask]: answer } })}
                onLeave={team.store}
              />
              <DataAge page={found.comparison} status={status} locale={locale} />
            </>
          )}
        </div>
        <div className="prep-notes">
          <NotesBox name={enemy.name} team={team} locale={locale} />
        </div>
      </div>
    </div>
  )
}
