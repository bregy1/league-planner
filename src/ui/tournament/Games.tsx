import { useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { opensPlayer, opensRow } from '../comparison/openPlayers'
import { OpensTabs } from '../comparison/PlayerName'
import { Scroll } from '../Scroll'
import { day, decimal, wholeNumber } from '../time'
import { useNow } from '../useNow'
import type { ChampionProps } from './Champions'
import { gameOpened } from './opensGame'
import type { Column } from './words'

/** So many are there at first. spec: SCOUT-063.S2 */
const FIRST = 5

/** The games one by one, for each team that has any. spec: SCOUT-063 */
export function Games({ teams, ...rest }: ChampionProps) {
  const some = teams.filter(({ games }) => games.length > 0)
  return (
    <div className="tn-pair tn-last">
      {some.map((team) => (
        <TeamGames key={team.id} team={team} {...rest} />
      ))}
    </div>
  )
}

function TeamGames({ team: { name, look, games }, champions, attempt, locale }: Omit<ChampionProps, 'teams'> & { team: Column }) {
  const { t } = useTranslation()
  const now = useNow()
  const open = useContext(OpensTabs)
  const [all, setAll] = useState(false)
  const shown = all ? games : games.slice(0, FIRST)
  const label = t('tn.list', { name })
  const entries = games.map(({ from }) => from)
  const five = (ids: number[]) => (
    <ul className="tn-five">
      {ids.map((id) => {
        const champion: Champion = champions.get(id)!
        return (
          <li key={id} title={champion.name}>
            <Portrait champion={champion} attempt={attempt} />
            <span className="said">{champion.name}</span>
          </li>
        )
      })}
    </ul>
  )
  return (
    <section className={`tn-box tn-${look} tn-champions`} aria-label={label}>
      <header>
        <h2>{name}</h2>
        <small>{t('tn.list.about')}</small>
      </header>
      <Scroll rows={shown.length} label={label}>
        <table className="games tn-games" aria-label={label}>
          <thead>
            <tr>
              <th scope="col">{t('stat.recent.result')}</th>
              <th scope="col">{t('tn.list.us')}</th>
              <th scope="col">{t('tn.list.them')}</th>
              <th scope="col" className="number">
                {t('tn.fights.kills')}
              </th>
              <th scope="col" className="number">
                {t('tn.list.lead')}
              </th>
              <th scope="col" className="number">
                {t('tn.list.length')}
              </th>
              <th scope="col" className="number">
                {t('stat.recent.when')}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ from, win, us, them, kills, lead, seconds, startedAt }) => {
              const opens = opensPlayer((behind) => open(gameOpened(entries, from.id, champions), behind))
              return (
                <tr key={from.id} className={win ? 'won' : 'lost'} {...opensRow(opens)}>
                  <td>
                    <button type="button" className="gd-open" title={t('game.open.hint')} aria-label={`${t(win ? 'stat.win' : 'stat.loss')}: ${t('game.open')}`} {...opens}>
                      <abbr className="tn-result" title={t(win ? 'stat.win' : 'stat.loss')}>
                        {t(win ? 'stat.win.short' : 'stat.loss.short')}
                      </abbr>
                    </button>
                  </td>
                  <td>{five(us)}</td>
                  <td>{five(them)}</td>
                  <td className="number">{t('tn.fights.kills.value', { n: wholeNumber(locale, kills.us), other: wholeNumber(locale, kills.them) })}</td>
                  <td className="number">{lead === null ? t('source.none') : decimal(locale, lead, 0, true)}</td>
                  <td className="number">{t('game.minutes', { n: Math.floor(seconds / 60) })}</td>
                  <td className="number">{day(t, locale, startedAt, now)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Scroll>
      {games.length > FIRST && (
        <button type="button" className="tn-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('tn.list.less', { n: FIRST }) : t('tn.list.all', { n: wholeNumber(locale, games.length) })}
        </button>
      )}
    </section>
  )
}
