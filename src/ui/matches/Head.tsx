import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { scoreOf, type Fixture } from '../../core/fixture'
import { AskAiButton } from '../chat/AskAiButton'
import { PageName } from '../PageName'
import { PageSymbol } from '../PageSymbol'
import { stays } from '../stays'
import { Tip } from '../Tip'
import { count, wholeNumber } from '../time'
import { AskOnce } from './AskOnce'
import { RemoveGame } from './RemoveGame'
import { When } from './When'
import { useCanEnter } from './writer'
import { ownName } from '../teams/ownName'
import { matchName } from './words'

interface Props {
  fixture: Fixture
  number: number
  title: Ref<HTMLHeadingElement>
  onList(): void
  onGame(number: number): void
  /** Games can be added and removed at the moment. */
  canMove: boolean
  onAdd(): void
  onRemove(number: number): void
  onWhen(changed: Pick<Fixture, 'date' | 'league'>): void
  onFearless(on: boolean): void
  onDelete(): void
  isLive: boolean
  /** Sets it live, or closes it when it is. */
  onLive(): void
  /** The name of the own team, if it has one. */
  own: string | undefined
  /** To both teams before the draft. */
  onOverview(): void
  locale: string
}

/** spec: MATCH-002, MATCH-003, MATCH-008, DRAFT-011 */
export function Head({ fixture, own, number, title, onList, onGame, canMove, onAdd, onRemove, onWhen, onFearless, onDelete, isLive, onLive, onOverview, locale }: Props) {
  const { t, i18n } = useTranslation()
  const { team, withDraft, fearless, games } = fixture
  const name = matchName(t, i18n.language, fixture)
  const { won, lost } = scoreOf(fixture)
  const canEnter = useCanEnter()
  return (
    <header ref={stays} className="bar">
      <div className="top">
        <PageName
          page="matches"
          inside={t('match.title', { us: ownName(t, own), name: team.name })}
          onBack={onList}
          heading={title}
          // spec: DRAFT-025
          mark={
            withDraft && (
              <Tip className="experimental" text={t('match.experimental.meaning')}>
                {t('match.experimental')}
              </Tip>
            )
          }
        />
        {isLive && <span className="liveTag">{t('live.mark')}</span>}
        <When fixture={fixture} onSave={onWhen} />
        <b className="mono">{t('match.score', { won: wholeNumber(locale, won), lost: wholeNumber(locale, lost) })}</b>
        <span className="filter" role="group" aria-label={t('match.games')}>
          {games.map((game) => (
            <span key={game.number} className="tab">
              <button type="button" aria-pressed={game.number === number} onClick={() => onGame(game.number)}>
                {t('match.game', { n: wholeNumber(locale, game.number) })}
                {game.result && (
                  <span className="word" data-result={game.result}>
                    {' '}
                    {t(`match.game.${game.result}`)}
                  </span>
                )}
              </button>
              {games.length > 1 && <RemoveGame game={game} small disabled={!canMove} onRemove={() => onRemove(game.number)} />}
            </span>
          ))}
          <button type="button" disabled={!canMove} onClick={onAdd}>
            {t('match.game.add')}
          </button>
        </span>
        <span className="end">
          {/* Without the team the app core stores no change of the match itself. */}
          {withDraft && team.id !== null && (
            <label className="check">
              <input type="checkbox" checked={fearless} disabled={!canEnter} onChange={({ target }) => onFearless(target.checked)} />
              {t('match.fearless')}
            </label>
          )}
          {/* spec: MATCH-013.S1, MATCH-013.S4 — one button, so that the keyboard stays on it. */}
          <button type="button" className={isLive ? undefined : 'toOverview toLive'} aria-label={t(isLive ? 'live.close' : 'live.set')} title={t(isLive ? 'live.close' : 'live.set')} onClick={onLive}>
            {/* Not live, it is a picture where room is short, so that the head stays one line high. */}
            {!isLive && <i aria-hidden="true" />}
            <span>{t(isLive ? 'live.close' : 'live.set')}</span>
          </button>
          {/* spec: SCOUT-025.S4, MATCH-013.S5 */}
          {team.id !== null && (
            <button type="button" className="toOverview" aria-label={t('nav.facts')} title={t('nav.facts')} onClick={onOverview}>
              <PageSymbol page="facts" />
              {isLive && <span>{t('nav.facts')}</span>}
            </button>
          )}
          {team.id !== null && <AskAiButton small about={{ kind: 'match', team: team.id, fixture: fixture.id, lineup: fixture.lineup }} subject={{ kind: 'match', name: team.name, date: fixture.date }} />}
          <AskOnce
            text={t('match.delete')}
            label={t('match.delete.label', { name })}
            question={t('match.delete.ask', { ...count(locale, games.length), name })}
            disabled={!canEnter}
            onYes={onDelete}
          />
        </span>
      </div>
    </header>
  )
}
