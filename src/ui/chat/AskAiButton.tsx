import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChatAbout, ChatSubject } from '../../core/chat'
import { opensPlayer } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { PageSymbol } from '../PageSymbol'

interface Props {
  about: ChatAbout
  subject: ChatSubject
  /** Only the symbol, where room is short. */
  small?: boolean
}

/** Opens a new chat about what the page shows, in a tab. spec: ASK-011 */
export function AskAiButton({ about, subject, small = false }: Props) {
  const { t } = useTranslation()
  const open = useContext(OpensTabs)
  const name = t('nav.ai')
  return (
    <button type="button" className={small ? 'chat-open toOverview' : 'chat-open'} data-page="ai" title={t('chat.open.meaning')} aria-label={name} {...opensPlayer((behind) => open({ about, subject, from: null }, behind))}>
      <PageSymbol page="ai" />
      {!small && <span>{name}</span>}
    </button>
  )
}
