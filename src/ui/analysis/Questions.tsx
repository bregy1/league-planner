import { useTranslation } from 'react-i18next'
import type { AnalysedFact, AnalysisPage } from '../../core/analysis'
import { Note } from '../comparison/Notes'
import { PlayerInText } from '../lanes/PlayerInText'
import { lookOf, type OpenWho } from './words'

interface Props {
  page: AnalysisPage
  onOpen: OpenWho
  onTeams(): void
  attempt: string
  locale: string
}

/** What stands out, under the question of the draft it helps with. spec: DRAFT-008 */
export function Questions({ page: { teams, facts, lanes }, onOpen, onTeams, attempt, locale }: Props) {
  const { t } = useTranslation()
  const isLoading = teams.some(({ loading }) => loading)
  const silent = teams.filter(({ known, loading }) => !known && !loading)
  /** Whose it is, in a word. Of two enemies the word is the name. */
  function whose({ team, about }: AnalysedFact) {
    if (team === null) return { look: 'both', word: t('facts.side.both') }
    const bothEnemies = teams.length === 2 && !teams[0]!.own
    return { look: lookOf(teams, team), word: bothEnemies ? teams[team]!.name : t(`facts.side.${teams[team]!.own ? 'us' : about}`) }
  }
  /** spec: SCOUT-047 — a player of a fact, whose side the sentence does not name. */
  function named({ players, who, about }: AnalysedFact, place: number, id: string) {
    const { name, role } = players[place]!
    if (!role) return undefined
    const choice = lanes.find((lane) => lane.role === role)?.choice
    const sides = about === 'us' ? (['us', 'them'] as const) : (['them', 'us'] as const)
    const side = sides.find((each) => choice?.[each].some((player) => player.name === name))
    if (!side) return undefined
    const player = choice![side].find((each) => each.name === name)!
    const team = teams.findIndex((each) => each.side === side) as 0 | 1
    const champion = who?.player === player.id ? who.champion : null
    return (
      <PlayerInText id={id} player={player} role={role} side={side} look={lookOf(teams, team)} open={(tab) => onOpen({ id: player.id, name, role }, team, champion, id, tab)} />
    )
  }
  return (
    <>
      {facts.length > 0 && (
        <div className="an-facts">
          {facts.map(({ question, facts }) => (
            <section key={question} className="an-box" aria-label={t(`ask.${question}`)}>
              <header>
                <h2>{t(`ask.${question}`)}</h2>
              </header>
              <ul>
                {facts.map((fact) => (
                  <Note
                    key={JSON.stringify([fact.kind, fact.players, fact.champions])}
                    {...{ fact, attempt, locale }}
                    {...whose(fact)}
                    named={(place, id) => named(fact, place, id)}
                    onOpen={(id, tab) => {
                      const { side, role, player, champion } = fact.who!
                      const team = teams.findIndex((each) => each.side === side) as 0 | 1
                      const name = fact.players.find((each) => each.role === role)?.name ?? ''
                      onOpen({ id: player, name, role }, team, champion, id, tab)
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {/* spec: DRAFT-008.S4 */}
      {silent.map(({ id, own, name }) => (
        <p key={id} className="an-none">
          {own ? t('ana.facts.unknown.own') : t('ana.facts.unknown', { name })}{' '}
          <button className="link" type="button" onClick={onTeams}>
            {t('comparison.toTeams')}
          </button>
        </p>
      ))}
      {isLoading ? (
        <p className="an-none">{t(facts.length > 0 ? 'over.facts.more' : 'over.facts.wait')}</p>
      ) : (
        facts.length === 0 && silent.length < teams.length && <p className="an-none">{t(teams.length === 1 ? 'ana.facts.none' : 'over.facts.none')}</p>
      )}
    </>
  )
}
