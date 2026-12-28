import { useTranslation } from 'react-i18next'
import { ROLES } from '../../core/match'
import type { Team, TeamPlayer, TeamsPage } from '../../core/team'
import { Tip } from '../Tip'
import { useNow } from '../useNow'
import { CorrectRiotId } from './CorrectRiotId'
import { FewGames } from './FewGames'
import { LoadAll } from './LoadAll'
import { gamesOf, isBusy, loadedPlayers, whatNow } from './progress'

interface Props {
  page: TeamsPage
  onChange(): void
  onRenew(own: Team): void
  onAll(own: Team): void
  onCorrected(riotId: string): void
  locale: string
}

/** The first line-up from top to support, then the substitutes. */
function inOrder(players: TeamPlayer[]): TeamPlayer[] {
  const place = ({ role, substitute }: TeamPlayer) => (role ? ROLES.indexOf(role) : ROLES.length) + (substitute ? 10 : 0)
  return players.toSorted((a, b) => place(a) - place(b))
}

/** spec: SCOUT-003, SCOUT-007, SCOUT-008.S3, SCOUT-024 */
export function OwnTeam({ page, onChange, onRenew, onAll, onCorrected, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { own } = page
  return (
    <section className="panel flush champs teams-box" aria-label={t('teams.own')} data-team="own">
      <header>
        <h2 tabIndex={-1}>{t('teams.own')}</h2>
        <span className="hint">
          {own && isBusy(own) ? [loadedPlayers(t, locale, own), ...whatNow(t, own, page, now)].join(' · ') : t('teams.own.hint')}
        </span>
        {own && (
          <div className="teams-buttons">
            <Tip text={t('teams.box.renew.meaning')} label={t('teams.own.renew')} onClick={() => onRenew(own)}>
              {t('teams.box.renew')}
            </Tip>
            <LoadAll team={own} label={t('teams.own.all')} onAll={() => onAll(own)} />
            <button type="button" onClick={onChange}>
              {t('teams.own.change')}
            </button>
          </div>
        )}
      </header>
      {own ? (
        <ul className="teams-own">
          {inOrder(own.players).map((player) => (
            <Mate key={player.id} {...{ player, onCorrected, locale }} />
          ))}
        </ul>
      ) : (
        <p className="note teams-none">
          {t('teams.own.none')}
          <button className="primary" type="button" onClick={onChange}>
            {t('teams.own.enter')}
          </button>
        </p>
      )}
    </section>
  )
}

function Mate({ player, onCorrected, locale }: { player: TeamPlayer; onCorrected(riotId: string): void; locale: string }) {
  const { t } = useTranslation()
  const { name, me, role, substitute, captain, chosen, accounts, state, games } = player
  const missing = accounts.filter(({ notFound }) => notFound)
  const named = role && t(`role.${role}`)
  const shown = !named ? t('teams.role.later') : chosen.role ? named : t('teams.role.suggestion', { role: named })
  return (
    <li>
      <span className="dim">
        {shown}
        {substitute && `, ${t('teams.substitute')}`}
      </span>
      <b>
        {name} {captain && <small className="captain">{t('teams.captain')}</small>}
      </b>
      {me ? (
        <span>{t('teams.me.accounts')}</span>
      ) : (
        accounts
          .filter(({ notFound }) => !notFound)
          .map(({ id, name, tag }) => (
            <span key={id} className="mono mine">
              {name}#{tag}
            </span>
          ))
      )}
      {!me && missing.map((account) => <CorrectRiotId key={account.id} account={account} onCorrected={onCorrected} />)}
      {(me || state !== 'notFound' || games > 0) && <span className="dim">{gamesOf(t, locale, player)}</span>}
      <FewGames {...{ player, locale }} />
    </li>
  )
}
