import { useTranslation } from 'react-i18next'
import type { BlindRow } from '../core/blind'
import { heldLast } from '../core/pool'
import { Champion } from './Champion'
import { HeldMark } from './HeldMark'
import { counteredShare } from './matches/words'
import { RoleSymbol } from './RoleSymbol'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { count } from './time'
import { show } from './values'

const RATES = ['usual', 'blind', 'answer', 'foe'] as const
type Column = 'name' | 'player' | 'chance' | 'games' | (typeof RATES)[number]

interface Props {
  title: string
  rows: BlindRow[]
  /** The enemy team, if there is one. */
  against?: string
  attempt: string
  locale: string
}

/** How often champions win when they are picked before the opponent, and after it. spec: SCOUT-035, CNTR-015 */
export function BlindTable({ title, rows, against, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { sorted, by } = useSorting<BlindRow, Column>(
    {
      name: ({ champion }) => champion.name,
      player: ({ player }) => player,
      usual: ({ rates }) => rates.usual,
      blind: ({ rates }) => rates.blind,
      answer: ({ rates }) => rates.answer,
      foe: ({ rates }) => rates.foe,
      chance: ({ chance }) => chance,
      games: ({ games }) => games,
    },
    { column: 'blind', descending: true },
  )
  const ofTeam = rows.some(({ player }) => player !== null)
  const rates = RATES.filter((rate) => rate !== 'foe' || against !== undefined)
  const heading = (column: Exclude<Column, 'name' | 'player'>) => (
    <SortHeading key={column} {...by} column={column} text={t(`blind.${column}`, { name: against })} meaning={t(`blind.${column}.meaning`, { name: against })} className="number" />
  )
  return (
    <section className="panel flush blindRates" aria-label={title}>
      <header>
        <h2>{title}</h2>
      </header>
      <p className="about">{t('blind.about')}</p>
      {rows.length === 0 ? (
        <p className="note">{t('blind.none')}</p>
      ) : (
        <Scroll rows={rows.length} label={title}>
          <table className="games">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('blind.name')} rising />
                {ofTeam && <SortHeading {...by} column="player" text={t('blind.player')} rising />}
                {rates.map(heading)}
                {heading('chance')}
                {heading('games')}
              </tr>
            </thead>
            <tbody>
              {/* spec: POOL-012.S2 */}
              {heldLast(sorted(rows)).map(({ champion, role, player, games, chance, rates: found, held }) => (
                <tr key={`${role} ${champion.id}`}>
                  <th scope="row">
                    <Champion champion={champion} attempt={attempt} />
                    <HeldMark held={held} />
                  </th>
                  {ofTeam && (
                    <td>
                      <span className="blindWho">
                        <RoleSymbol role={role} /> {player}
                      </span>
                    </td>
                  )}
                  {rates.map((rate) => (
                    <td key={rate} className={`number ${rate}`}>
                      {show(t, locale, 'winRate', found[rate])}
                    </td>
                  ))}
                  <td className="number">{chance === null ? '–' : counteredShare(t, locale, chance)}</td>
                  <td className="number">{count(locale, games).n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      )}
    </section>
  )
}
