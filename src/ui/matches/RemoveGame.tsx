import { useTranslation } from 'react-i18next'
import type { FixtureGame } from '../../core/fixture'
import { AskOnce } from './AskOnce'

interface Props {
  game: FixtureGame
  /** Where several matches are listed: which one it belongs to. */
  match?: string
  /** Only a sign on the button. */
  small?: boolean
  disabled: boolean
  onRemove(): void
}

/** Removes one game, after it has named the game and what is lost with it. spec: MATCH-002.S2 */
export function RemoveGame({ game: { number, log, notes, result }, match, small, disabled, onRemove }: Props) {
  const { t } = useTranslation()
  const lost = log.length > 0 || Object.keys(notes).length > 0 ? 'draft' : result ? 'result' : 'nothing'
  return (
    <AskOnce
      text={t('match.game.remove')}
      label={match ? t('matches.game.remove', { n: number, name: match }) : t('match.game.remove.label', { n: number })}
      sign={small ? '×' : undefined}
      question={t(`match.game.remove.ask.${lost}`, { n: number })}
      disabled={disabled}
      onYes={onRemove}
    />
  )
}
