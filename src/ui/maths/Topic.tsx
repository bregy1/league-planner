import type { TFunction } from 'i18next'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { AHEAD, INTO_NUMBERS, STRONG, WORTH_A_BAN } from '../../core/advice'
import { LUCK, POOL } from '../../core/blind'
import { PULL_PUBLIC } from '../../core/counters'
import { PULL as LANE_PULL } from '../../core/laning'
import { ANSWER, DAMAGE_WORTH, TYPICAL } from '../../core/gaps'
import { BY_MATHS, EXAMPLES, FIXED, type Num, type Sure, type Topic as Id } from '../../core/maths'
import { USUAL as GAME_USUAL } from '../../core/game'
import { PULL } from '../../core/pool'
import { OWN_WEIGHT } from '../../core/laneCounters'
import { AGAINST, gamesFor, MOST_POINTS, STRENGTH_RULE } from '../../core/strengths'
import { SYNERGY_HALF } from '../../core/synergy'
import { CHANCE, MOMENT } from '../../core/moments'
import { POINTS_A_GAME } from '../../core/reality'
import { CARRY, ENOUGH as GAMES_ENOUGH, SPLIT } from '../../core/tournament'
import { Portrait } from '../Champion'
import { decimal, wholeNumber } from '../time'

/** One formula per line: the names of the terms, and between them the operators. */
const FORMULAS: Record<Id, string[][]> = {
  pool: [
    ['average', '+', 'strength', '−', 'new', '=', 'start'],
    ['top', '÷', 'bottom', '=', 'result'],
  ],
  counters: [
    ['average', '+', 'champion', '+', 'opponent', '+', 'matchup', '+', 'own', '=', 'result'],
    ['laneTop', '÷', 'laneBottom', '=', 'lane'],
  ],
  blind: [
    ['seen', '−', 'luck', '=', 'true'],
    ['pool', '=', 'chance'],
    ['picked', '+', 'you', '+', 'into', '=', 'total'],
  ],
  gaps: [
    ['matchup', '+', 'own', '=', 'answer'],
    ['played', '+', 'damage', '+', 'labels', '=', 'points'],
    ['among', '÷', 'lane', '=', 'typical'],
  ],
  bans: [
    ['share', '×', 'better', '+', 'harder', '=', 'value'],
    ['chance', '×', 'ahead', '=', 'draft'],
    ['opRate', '=', 'op'],
    ['guard', '=', 'protect'],
    ['sum', '=', 'comp'],
  ],
  pick: [
    ['you', '+', 'strength', '+', 'five', '+', 'pairs', '=', 'value'],
    ['value', '−', 'others', '=', 'ahead'],
  ],
  lanes: [
    ['top', '÷', 'bottom', '=', 'value'],
    ['ours', '−', 'theirs', '=', 'difference'],
    ['split', '=', 'chances'],
    ['you', '+', 'strength', '+', 'five', '=', 'through'],
  ],
  synergies: [
    ['won', '−', 'expected', '=', 'seen'],
    ['games', '÷', 'more', '=', 'share'],
    ['labels', '+', 'moved', '=', 'together'],
    ['four', '+', 'together', '=', 'total'],
  ],
  strengths: [
    ['difference', '÷', 'swing', '=', 'distance'],
    ['rule', '=', 'verdict'],
    ['distance', '×', 'points', '=', 'worth'],
    ['met', '=', 'against'],
  ],
  game: [
    ['value', '÷', 'minutes', '=', 'minute'],
    ['value', '÷', 'team', '=', 'share'],
    ['part', '÷', 'kills', '=', 'kp'],
    ['games', '=', 'usual'],
    ['fives', '−', 'theirs', '=', 'lead'],
  ],
  moments: [
    ['lead', '×', 'steep', '÷', 'root', '=', 'weight'],
    ['weight', '=', 'chance'],
    ['after', '−', 'before', '=', 'moved'],
  ],
  live: [
    ['plays', '×', 'spell', '=', 'weight'],
    ['with', '÷', 'ways', '=', 'sure'],
    ['points', '+', 'gold', '=', 'call'],
    ['rank', '−', 'middle', '=', 'lobby'],
  ],
  tournament: [
    ['ahead', '÷', 'known', '=', 'lane'],
    ['taken', '÷', 'all', '=', 'objective'],
    ['won', '÷', 'such', '=', 'record'],
    ['alone', '+', 'turrets', '=', 'split'],
    ['damage', '=', 'carry'],
  ],
  modes: [
    ['lengths', '=', 'time'],
    ['time', '÷', 'all', '=', 'share'],
    ['upper', '÷', 'games', '=', 'result'],
    ['places', '÷', 'games', '=', 'place'],
  ],
  reality: [
    ['lengths', '=', 'time'],
    ['time', '÷', 'games', '=', 'average'],
    ['points', '÷', 'each', '=', 'guessed'],
    ['guessed', '×', 'average', '=', 'life'],
  ],
}
/** How many things each topic does not know. */
export const UNKNOWNS: Record<Id, number> = { pool: 3, counters: 5, blind: 4, gaps: 4, bans: 4, pick: 4, lanes: 4, synergies: 4, strengths: 5, game: 6, moments: 5, live: 4, tournament: 5, modes: 4, reality: 5 }
/** The mark stands beside the word, so that the colour is never alone. spec: SET-019.S3 */
const MARKS: Record<Sure, string> = { measured: '●', study: '◐', judgement: '◇' }

function written(t: TFunction, locale: string, { v, as }: Num): string {
  if (as === 'source') return t(`source.${v}`)
  if (as === 'blindWord') return t(`blindPick.verdict.${v}`)
  if (as === 'verdict') return t(`comparison.${v}`)
  if (as === 'lane') return t(`laneMap.${v}`)
  if (as === 'label') return t(`label.${v}`)
  if (as === 'sureness') return t(`syn.sure.${v}`)
  if (as === 'measure') return t(`strengths.${v}`)
  if (as === 'laneLead') return t(`game.lanes.${v}`)
  if (as === 'role') return t(`role.${v}`)
  if (as === 'call') return t(`liveGame.call.${v}`)
  if (as === 'liveLabel') return t(`liveGame.label.${v}`)
  if (as === 'strength') return t(`strengths.verdict.${v}`)
  if (typeof v === 'string') return v
  if (as === 'factor') return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v)
  if (as === 'int') return wholeNumber(locale, v)
  if (as === 'one') return decimal(locale, v, Number.isInteger(v) ? 0 : 1)
  if (as === 'two') return decimal(locale, v, 2)
  if (as === 'points') return decimal(locale, v, 1, true)
  if (as === 'fine') return decimal(locale, v, 2, true)
  if (as === 'gold') return decimal(locale, v, 0, true)
  return t('maths.percent', { v: as === 'wr' ? decimal(locale, v, 1) : wholeNumber(locale, Math.round(100 * v)) })
}

const values = (t: TFunction, locale: string, all: Record<string, Num>) => Object.fromEntries(Object.entries(all).map(([key, num]) => [key, written(t, locale, num)]))

/** One topic of SCR-maths. spec: SET-018, SET-019 */
export function Topic({ topic, locale, attempt }: { topic: Id; locale: string; attempt: string }) {
  const { t } = useTranslation()
  const { champion, steps } = EXAMPLES[topic]()
  const inFormula = { pull: wholeNumber(locale, PULL), luck: wholeNumber(locale, LUCK), pool: POOL, needed: decimal(locale, AHEAD, 1), strong: STRONG.winRate, public: wholeNumber(locale, PULL_PUBLIC), worth: WORTH_A_BAN, numbers: INTO_NUMBERS, lane: LANE_PULL.won, ownLanes: OWN_WEIGHT, half: wholeNumber(locale, SYNERGY_HALF), enough: STRENGTH_RULE.games, solo: gamesFor('soloKills'), distance: decimal(locale, STRENGTH_RULE.distance, 2), most: MOST_POINTS, met: AGAINST.pull, answer: decimal(locale, ANSWER, 1, true), damage: DAMAGE_WORTH, label: decimal(locale, TYPICAL.worth, 1), times: decimal(locale, TYPICAL.times, 1), games: GAME_USUAL.games, from: GAME_USUAL.from, usualAlone: SPLIT.alone, usualTurrets: SPLIT.turrets, carry: CARRY.above, few: GAMES_ENOUGH, perGame: wholeNumber(locale, POINTS_A_GAME), steep: decimal(locale, CHANCE.steep, 1), early: CHANCE.early, longest: MOMENT.longest }
  const unknown = Array.from({ length: UNKNOWNS[topic] }, (_, i) => i + 1)
  const byMaths = { points: BY_MATHS.points, luck: wholeNumber(locale, BY_MATHS.luck), highest: decimal(locale, BY_MATHS.highest, 2) }
  const follow = topic === 'counters' ? ['points'] : topic === 'blind' ? ['points', 'luck', 'highest'] : []
  return (
    <section className="topic" aria-labelledby="maths-question">
      <h2 id="maths-question">{t(`maths.question.${topic}`)}</h2>
      <div className="formulas" role="group" aria-label={t('maths.formula')}>
        {FORMULAS[topic].map((line, i) => (
          <p key={i} className="formula">
            {line.map((part, at) =>
              /\p{L}/u.test(part) ? (
                <span key={at} className={line[at - 1] === '=' ? 'term outcome' : 'term'}>
                  {t(`maths.${topic}.f.${part}`, inFormula)}
                </span>
              ) : (
                <span key={at} className="operator">
                  {part}
                </span>
              ),
            )}
          </p>
        ))}
      </div>
      <div className="worked">
        <div className="panel flush">
          <header>
            <h3>{t('maths.example')}</h3>
            <Portrait champion={champion} attempt={attempt} />
            <p className="hint">{t('maths.invented', { champion: champion.name })}</p>
          </header>
          <table className="games steps">
            <thead>
              <tr>
                <th scope="col">{t('maths.step')}</th>
                <th scope="col">{t('maths.in')}</th>
                <th scope="col" className="number">
                  {t('maths.out')}
                </th>
              </tr>
            </thead>
            <tbody>
              {steps.map((step, i) => {
                const [a, b] = step.out.map((num) => written(t, locale, num))
                const key = `maths.${topic}.s.${step.id}`
                return (
                  <tr key={i}>
                    <th scope="row">{t(key)}</th>
                    <td>{t(`${key}.in`, values(t, locale, step.in))}</td>
                    <td className="number">{b === undefined ? a : t(`${key}.out`, { a, b })}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="panel unknowns">
          <h3>{t('maths.unknown')}</h3>
          <ul>
            {unknown.map((i) => (
              <li key={i}>{t(`maths.${topic}.not.${i}`, inFormula)}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="panel flush">
        <header>
          <h3 id="maths-fixed">{t('maths.fixed')}</h3>
        </header>
        <table className="games numbersFixed" aria-labelledby="maths-fixed">
          <thead>
            <tr>
              <th scope="col">{t('maths.number.value')}</th>
              <th scope="col">{t('maths.number.does')}</th>
              <th scope="col">{t('maths.number.sure')}</th>
            </tr>
          </thead>
          <tbody>
            {FIXED[topic].map((fixed) => {
              const key = `maths.n.${fixed.id}`
              const given = values(t, locale, fixed.values)
              return (
                <tr key={fixed.id} data-number={fixed.id}>
                  <th scope="row">{t(`${key}.value`, given)}</th>
                  <td>{t(key, given)}</td>
                  <td>
                    <span className={`sure ${fixed.sure}`}>
                      <span aria-hidden="true">{MARKS[fixed.sure]} </span>
                      {t(`maths.sure.${fixed.sure}`)}
                    </span>
                    <small>{t(`${key}.note`, { defaultValue: '' })}</small>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {follow.length > 0 && (
        <p className="hint">
          {t('maths.byMaths')}{' '}
          {follow.map((id) => (
            <Fragment key={id}>{t(`maths.byMaths.${id}`, byMaths)} </Fragment>
          ))}
        </p>
      )}
    </section>
  )
}
