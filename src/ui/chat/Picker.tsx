import { useTranslation } from 'react-i18next'
import { CHAT_KINDS, type ChatAbout, type ChatChoices, type ChatKind } from '../../core/chat'
import { Choice } from '../Choice'
import { ownName } from '../teams/ownName'
import { day } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { MY_PROFILE } from './view'

interface Props {
  about: ChatAbout
  onAbout(about: ChatAbout): void
  /** Ask again when this changes. */
  changes: unknown[]
  locale: string
}

/** The first one of a kind. Null: there is none yet. */
function firstOf(kind: ChatKind, { games, teams }: ChatChoices): ChatAbout | null {
  const enemy = teams.find(({ own }) => !own)
  switch (kind) {
    case 'nothing':
      return { kind }
    case 'profile':
      return MY_PROFILE
    case 'game':
      return games[0] ? { kind, id: games[0].id, of: null } : null
    case 'team':
      return teams[0] ? { kind, team: teams[0].id, lineup: [] } : null
    case 'match':
      return enemy ? { kind, team: enemy.id, fixture: null, lineup: [] } : null
  }
}

/** What a new chat is about. spec: ASK-010 */
export function Picker({ about, onAbout, changes, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const choices = useAnswer(() => window.api.getChatChoices(), changes)
  if (!choices) return null
  const { games, teams } = choices
  const enemies = teams.filter(({ own }) => !own)
  const named = (list: ChatChoices['teams']) => list.map(({ id, name, own }) => [id, own ? ownName(t, name) : name] as const)
  return (
    <div className="chat-picker">
      <div className="chat-kinds" role="group" aria-label={t('chat.about')}>
        {CHAT_KINDS.map((kind) => {
          const first = firstOf(kind, choices)
          return (
            <button key={kind} type="button" aria-pressed={about.kind === kind} disabled={first === null} title={first === null && kind !== 'nothing' && kind !== 'profile' ? t(`chat.none.${kind}`) : undefined} onClick={() => about.kind !== kind && onAbout(first!)}>
              {t(`chat.about.${kind}`)}
            </button>
          )
        })}
      </div>
      {about.kind === 'game' && (
        <Choice
          label={t('chat.about.game')}
          value={about.id}
          options={games.map(({ id, champion, enemy, win, score, startedAt }) => [
            id,
            [enemy ? t('game.tab', { name: champion.name, enemy: enemy.name }) : champion.name, score, t(win ? 'stat.win' : 'stat.loss'), day(t, locale, startedAt, now)].join(' · '),
          ])}
          onChange={(id) => onAbout({ ...about, id })}
        />
      )}
      {about.kind === 'team' && <Choice label={t('chat.about.team')} value={about.team} options={named(teams)} onChange={(team) => onAbout({ ...about, team })} />}
      {about.kind === 'match' && <Choice label={t('chat.against')} value={about.team} options={named(enemies)} onChange={(team) => onAbout({ ...about, team, fixture: null })} />}
    </div>
  )
}
