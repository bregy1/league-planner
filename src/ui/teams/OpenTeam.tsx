import { lineupAccounts, ofOneRegion } from '../../core/links'
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { BACK_DAYS } from '../../core/entry'
import { ROLES } from '../../core/match'
import type { Team, TeamPlayer, TeamsPage } from '../../core/team'
import { AskAiButton } from '../chat/AskAiButton'
import { Dialog } from '../Dialog'
import { matchDay } from '../matches/words'
import { Menu } from '../Menu'
import { ChangedBy, Overtaken, useNews } from '../shared/News'
import { OfTeam } from '../strengths/OfTeam'
import { count, wholeNumber } from '../time'
import { useNow } from '../useNow'
import { ownName } from './ownName'
import { EmptyCard, PlayerCard, Substitutes, type CardProps } from './PlayerCard'
import { gamesOfAll, inDays, isOpen, whatNow } from './progress'

interface Props extends Omit<CardProps, 'player' | 'onOpen'> {
  team: Team
  page: TeamsPage
  opensAs(player: TeamPlayer): CardProps['onOpen']
  /** To the overview, against this team or against the next one. */
  onCompare(): void
  onChange(): void
  onRenew(): void
  onAll(): void
  onDelete(): void
  onMatch(): void
  /** The table of the strengths is open. */
  strengths: boolean
  onStrengths(open: boolean): void
  onStrengthsOf: ComponentProps<typeof OfTeam>['onPlayer']
}

/** From top to support. Somebody whose role is not known yet stands in a place that is free. spec: SCOUT-011.S5, SCOUT-032.S6 */
function places(players: TeamPlayer[]) {
  const first = players.filter(({ substitute }) => !substitute)
  const waiting = first.filter(({ role }) => role === null)
  const unknown = waiting.length > 0
  const five = ROLES.map((role) => ({ role: unknown ? null : role, player: first.find((player) => player.role === role) ?? waiting.shift() }))
  return [...five, ...waiting.map((player) => ({ role: null, player }))]
}

/** The team that was chosen in the list. spec: SCOUT-031, SCOUT-032, SCOUT-007, SCOUT-008.S3, SCOUT-022, SCOUT-024 */
export function OpenTeam({ team, page, opensAs, onCompare, onChange, onRenew, onAll, onDelete, onMatch, strengths, onStrengths, onStrengthsOf, ...props }: Props) {
  const { t, i18n } = useTranslation()
  const now = useNow()
  const [deleting, setDeleting] = useState(false)
  const { id, kind, players, match, wholeSeason, hasNotes } = team
  const { locale } = props
  const { news, read } = useNews('team', id, [page])
  const own = kind === 'own'
  const name = own ? ownName(t, team.name) : team.name
  const captain = players.find((player) => player.captain)
  const substitutes = players.filter(({ substitute }) => substitute)
  const next = match && match.daysLeft >= 0 ? match : null
  const about = [
    captain && t('teams.captain.is', { name: captain.name }),
    !own && (match ? t(`match.league.${match.league}`) : t('teams.noMatch')),
    match && !next && t('over.last', { day: matchDay(i18n.language, match.date) }),
    ...whatNow(t, locale, team, page, now),
  ].filter(Boolean)
  const { games, all: expected } = gamesOfAll(team)
  const all = ofOneRegion(lineupAccounts(players)).length
  return (
    <section className="teams-open" data-side={own ? 'us' : 'them'} data-team={id} aria-label={own ? name : t('teams.box', { name })}>
      <header>
        <div>
          <h2 tabIndex={-1}>{name}</h2>
          <p>{about.join(' · ')}</p>
        </div>
        <div className="end">
          <button className="main" type="button" onClick={onCompare}>
            {t('nav.facts')}
          </button>
          {/* spec: SCOUT-050.S1 */}
          <button type="button" aria-expanded={strengths} onClick={() => onStrengths(!strengths)}>
            {t('nav.strengths')}
          </button>
          <AskAiButton about={{ kind: 'team', team: id, lineup: [] }} subject={{ kind: 'team', name: team.name, own }} />
          <button type="button" onClick={onChange}>
            {t('teams.change')}
          </button>
          {/* spec: ACC-016.S6 */}
          {all > 0 && (
            <button type="button" title={t('links.all.meaning')} onClick={() => void window.api.openTeamLinks(id)}>
              {t('links.all', { n: wholeNumber(locale, all) })}
            </button>
          )}
          <Menu
            label={t('teams.menu', { name })}
            items={[
              { text: t('teams.box.renew'), hint: t('teams.box.renew.meaning'), onClick: onRenew },
              wholeSeason
                ? { text: t('teams.season'), hint: t('teams.season.meaning'), onClick: () => {}, disabled: true }
                : { text: t('teams.all'), hint: t('teams.all.meaning'), onClick: onAll },
              ...(own ? [] : [{ text: t('teams.delete'), onClick: () => setDeleting(true) }]),
            ]}
          />
        </div>
      </header>
      {/* Always there, so that nothing below it moves when loading begins or ends. */}
      <div className="teams-progress">
        {players.some(isOpen) && (
          <div
            role="progressbar"
            aria-label={t('teams.box.progress')}
            aria-valuemin={0}
            aria-valuemax={expected}
            aria-valuenow={games}
            aria-valuetext={t('sync.progress', { n: wholeNumber(locale, games), all: wholeNumber(locale, expected) })}
          >
            <i style={{ width: `${expected > 0 ? (100 * games) / expected : 0}%` }} />
          </div>
        )}
      </div>
      <Overtaken by={news?.overtakenBy} onRead={read} />
      {strengths && <OfTeam {...{ team, locale }} onPlayer={onStrengthsOf} />}
      <ul className="teams-cards">
        {places(players).map(({ role, player }, i) =>
          player ? (
            <PlayerCard key={player.id} player={player} onOpen={opensAs(player)} {...props} />
          ) : (
            <EmptyCard key={i} role={role} onChange={onChange} />
          ),
        )}
      </ul>
      {substitutes.length > 0 && <Substitutes players={substitutes} opensAs={opensAs} {...props} />}
      {next && (
        <div className="teams-next">
          <b>{t('teams.match')}</b>
          <span>
            {[matchDay(i18n.language, next.date), t(`match.league.${next.league}`), inDays(t, locale, next.daysLeft)].join(', ')}
          </span>
          <button type="button" onClick={onMatch}>
            {t('teams.match.open')}
          </button>
        </div>
      )}
      <ChangedBy news={news} locale={locale} />
      {deleting && (
        <Dialog title={t('teams.delete.title', { name })} onClose={() => setDeleting(false)}>
          {(close) => (
            <>
              <p>{t('teams.delete.text', count(locale, players.length))}</p>
              {/* spec: DRAFT-024.S5 */}
              {hasNotes && <p>{t('teams.delete.notes')}</p>}
              {/* spec: TEAM-007.S4 */}
              <p>{news?.isShared ? t('entries.delete', { n: BACK_DAYS }) : t('teams.delete.final')}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    close()
                    onDelete()
                  }}
                >
                  {t('teams.delete.yes')}
                </button>
                <button type="button" onClick={close}>
                  {t('account.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </section>
  )
}
