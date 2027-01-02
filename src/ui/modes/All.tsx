import { useContext, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { SHOWN_MODES, type ModeLine, type Modes, type ShownMode } from '../../core/modes'
import { opensPlayer } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { hours } from '../reality/Chapter'
import { day, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { show } from '../values'
import { WinRate } from '../WinRate'
import { ChampionBox } from './ChampionBox'
import { rateOf, shortColumns, type Words } from './columns'

/** Champions of each mode beside each other. */
const FEW = 5

interface Props {
  modes: Modes
  words: Words
  mark: ReactNode
  attempt: string
  onMode(mode: ShownMode): void
}

/** The three modes side by side, and ranked to compare. spec: MODE-001 */
export function All({ modes, words, mark, attempt, onMode }: Props) {
  const { t, locale } = words
  const { rows, ranked } = modes
  return (
    <>
      <section className="panel flush mo-kinds" aria-label={t('modes.table')}>
        <header>
          <h2>{t('modes.table')}</h2>
          {mark}
        </header>
        <table className="games">
          <thead>
            <tr>
              <th scope="col">{t('modes.tabs')}</th>
              <th scope="col" className="number">{t('stat.games')}</th>
              <th scope="col" className="number">{t('stat.recent.result')}</th>
              <th scope="col" className="number mo-narrow1">{t('stat.kda')}</th>
              <th scope="col" className="number">
                <Tip className="term" text={t('modes.time.meaning')}>{t('modes.time.column')}</Tip>
              </th>
              <th scope="col">
                <Tip className="term" text={t('modes.last.meaning')}>{t('modes.last')}</Tip>
              </th>
              <th scope="col" className="number mo-narrow1">{t('modes.lastAt')}</th>
            </tr>
          </thead>
          <tbody>
            {SHOWN_MODES.map((mode) => (
              <tr key={mode}>
                <th scope="row">
                  <button type="button" className="mo-choose" onClick={() => onMode(mode)}>
                    {t(`modes.${mode}`)}
                  </button>
                </th>
                {rows[mode].games === 0 ? (
                  // spec: MODE-001.S6
                  <td colSpan={6} className="dim">{t('modes.none')}</td>
                ) : (
                  <Line line={rows[mode]} firsts={mode === 'arena' ? rows[mode].firsts : undefined} words={words} />
                )}
              </tr>
            ))}
            {ranked && (
              <tr className="mo-ranked">
                <th scope="row">
                  <Tip className="term" text={t('modes.ranked.meaning')}>{t('modes.ranked')}</Tip>
                </th>
                <Line line={ranked} words={words} />
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <div className="mo-three">
        {SHOWN_MODES.filter((mode) => rows[mode].games > 0).map((mode) => (
          <ChampionBox
            key={mode}
            title={t(`modes.${mode}`)}
            className={`champs mo-${mode}`}
            rows={rows[mode].champions}
            columns={shortColumns(words).map((column) => (mode === 'arena' && column.key === 'winRate' ? { ...column, text: t('modes.upper'), meaning: t('modes.upper.meaning') } : column))}
            first={FEW}
            onAll={() => onMode(mode)}
            {...{ attempt, locale }}
          />
        ))}
      </div>
    </>
  )
}

/** `firsts`: only in Arena, where the result is no win rate. spec: MODE-001.S3 */
function Line({ line, firsts, words }: { line: ModeLine; firsts?: number; words: Words }) {
  const { t, locale, now } = words
  const { games, wins, kda, seconds, share, lastAt } = line
  const n = (value: number) => wholeNumber(locale, value)
  return (
    <>
      <td className="number">{n(games)}</td>
      <td className="number mo-result">
        <WinRate value={rateOf(line)} games={games} locale={locale} />
        <small>{firsts === undefined ? `${n(wins)}–${n(games - wins)}` : t('modes.upper.firsts', { n: n(firsts) })}</small>
      </td>
      <td className="number mo-narrow1">{show(t, locale, 'kda', kda)}</td>
      <td className="number mo-time">
        {hours(words, seconds)} <small>{show(t, locale, 'winRate', share, 0)}</small>
        <i aria-hidden="true" style={{ inlineSize: `${share}%` }} />
      </td>
      <td>
        <Last line={line} words={words} />
      </td>
      <td className="number mo-narrow1">{lastAt !== null && day(t, locale, lastAt, now)}</td>
    </>
  )
}

/** spec: MODE-001.S7 */
function Last({ line: { last }, words: { t } }: { line: ModeLine; words: Words }) {
  const openTab = useContext(OpensTabs)
  const list = last.filter(({ place }) => place === null).map(({ id, champion, opponent, kills, deaths, assists }) => ({ id, champion: champion.name, enemy: opponent?.name ?? null, score: { kills, deaths, assists } }))
  return (
    <span className="mo-last">
      {last.map(({ id, win, place, champion }) => {
        const colour = win ? 'mo-won' : 'mo-lost'
        if (place !== null) return <span key={id} className={colour} title={`${t('stat.place', { n: place })}: ${champion.name}`}>{place}</span>
        const text = `${t(win ? 'stat.win' : 'stat.loss')}: ${champion.name}`
        return (
          <button key={id} type="button" className={colour} title={`${text}. ${t('game.open.hint')}`} aria-label={`${text}. ${t('game.open')}`} {...opensPlayer((behind) => openTab({ id, list, of: null, from: null, nr: 0 }, behind))}>
            {t(win ? 'stat.win.short' : 'stat.loss.short')}
          </button>
        )
      })}
    </span>
  )
}
