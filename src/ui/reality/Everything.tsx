import { isDuration, isTold, type RealityNumber, type RealityResult } from '../../core/reality'
import { count, wholeNumber } from '../time'
import { duration, joke, type Words } from './Chapter'

const show = (words: Words, { name }: RealityNumber, value: number) => (isDuration(name) ? duration(words, value) : wholeNumber(words.locale, value))

/** No table: the numbers are of different kinds, so sorting them would mean nothing. spec: REAL-002, REAL-003 */
export function Everything({ words, result: { numbers, games, at } }: { words: Words; result: RealityResult }) {
  const { t, locale } = words
  return (
    <dl className="rc-everything">
      {numbers.map((number) => {
        const { name, sum, most } = number
        return (
          isTold(name) && (
            <div key={name}>
              <dt>{t(`reality.${name}`)}</dt>
              <dd className="sum">{show(words, number, sum)}</dd>
              <dd className="most">
                {most !== null && <span>{t('reality.most', { n: show(words, number, most) })}</span>}
                {number.games < games && <span>{t('stat.part', { n: wholeNumber(locale, number.games), ...count(locale, games, 'all') })}</span>}
              </dd>
              <dd className="joke">{joke(words, name, sum, at)}</dd>
            </div>
          )
        )
      })}
    </dl>
  )
}
