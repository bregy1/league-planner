import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { Account } from '../../core/types'
import { AiSign } from '../ask/AiSign'
import { opensPlayer } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { date } from '../time'
import { useAnswer } from '../useAnswer'

interface Props {
  /** Of the game. */
  id: string
  accounts: Account[]
  locale: string
}

/** The chats with the AI about this game. spec: ASK-012.S6 */
export function GameChats({ id, accounts, locale }: Props) {
  const { t } = useTranslation()
  const open = useContext(OpensTabs)
  const list = useAnswer(() => window.api.getChats(), [id, accounts])
  const chats = list?.chats.filter(({ game }) => game === id) ?? []
  if (chats.length === 0) return null
  return (
    <section className="gd-chats" aria-label={t('game.chats')}>
      <h2>
        <AiSign />
        {t('game.chats')}
      </h2>
      <ul>
        {chats.map(({ id: chat, about, subject, title, at }) => (
          <li key={chat}>
            <button type="button" title={title} {...opensPlayer((behind) => open({ about, subject, from: null, chat }, behind))}>
              <span>{title}</span>
              <small>{date(locale, at)}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
