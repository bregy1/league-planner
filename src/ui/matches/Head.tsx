import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { scoreOf, type Fixture } from '../../core/fixture'
import { PageName } from '../PageName'
import { count, wholeNumber } from '../time'
import { AskOnce } from './AskOnce'
import { When } from './When'
import { matchName } from './words'

interface Props {
  fixture: Fixture
  number: number
  title: Ref<HTMLHeadingElement>
  onList(): void
  onGame(number: number): void
  /** Null: not at the moment. */
  onAdd: (() => void) | null
  onWhen(changed: Pick<Fixture, 'date' | 'league'>): void
  onFearless(on: boolean): void
  onDelete(): void
  locale: string
}

/** spec: MATCH-002, MATCH-003, MATCH-008, DRAFT-011 */
export function Head({ fixture, number, title, onList, onGame, onAdd, onWhen, onFearless, onDelete, locale }: Props) {
  const { t, i18n } = useTranslation()
  const { team, withDraft, fearless, games } = fixture
  const name = matchName(t, i18n.language, fixture)
  const { won, lost } = scoreOf(fixture)
  return (
    <header className="bar">
      <div className="top">
        <PageName page="matches" inside={t('match.title', { name: team.name })} onBack={onList} heading={title} />
        <When fixture={fixture} onSave={onWhen} />
        <b className="mono">{t('match.score', { won: wholeNumber(locale, won), lost: wholeNumber(locale, lost) })}</b>
        <span className="filter" role="group" aria-label={t('match.games')}>
          {games.map((game) => (
            <button key={game.number} type="button" aria-pressed={game.number === number} onClick={() => onGame(game.number)}>
              {t('match.game', { n: wholeNumber(locale, game.number) })}
              {game.result && (
                <span className="word" data-result={game.result}>
                  {' '}
                  {t(`match.game.${game.result}`)}
                </span>
              )}
            </button>
          ))}
          <button type="button" disabled={!onAdd} onClick={() => onAdd?.()}>
            {t('match.game.add')}
          </button>
        </span>
        <span className="end">
          {/* Without the team the app core stores no change of the match itself. */}
          {withDraft && team.id !== null && (
            <label className="check">
              <input type="checkbox" checked={fearless} onChange={({ target }) => onFearless(target.checked)} />
              {t('match.fearless')}
            </label>
          )}
          <AskOnce
            text={t('match.delete')}
            label={t('match.delete.label', { name })}
            question={t('match.delete.ask', { ...count(locale, games.length), name })}
            onYes={onDelete}
          />
        </span>
      </div>
    </header>
  )
}

/** spec: MATCH-002.S2 */
export function RemoveGame({ number, disabled, onRemove }: { number: number; disabled: boolean; onRemove(): void }) {
  const { t } = useTranslation()
  return <AskOnce text={t('match.game.remove')} label={t('match.game.remove.label', { n: number })} question={t('match.game.remove.ask', { n: number })} disabled={disabled} onYes={onRemove} />
}
