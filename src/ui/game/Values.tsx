import { useTranslation } from 'react-i18next'
import { GAME_GROUPS, GAME_VALUE_NAMES, GAME_VALUES, placeOf, valueOf, type GameDetail, type GamePlayer, type GameValue } from '../../core/game'

interface Props {
  game: GameDetail
  me: GamePlayer
  value: GameValue
  onValue(value: GameValue): void
}

/** Nobody has it in the stored copy. spec: GAME-003.S6 */
export const isMissing = (game: GameDetail, value: GameValue) => game.players.every((player) => valueOf(game, player, value) === null)

/** One of them is shown at a time. The small number is my place among the ten. spec: GAME-003.S1 */
export function Values({ game, me, value, onValue }: Props) {
  const { t } = useTranslation()
  return (
    <form className="gd-values" aria-label={t('game.values')}>
      {GAME_GROUPS.map((group, i) => (
        <fieldset key={group}>
          <legend>{t(`game.group.${group}`)}</legend>
          {i === 0 && (
            <span className="gd-placeHead" aria-hidden="true">
              {t('game.place')}
            </span>
          )}
          {GAME_VALUE_NAMES.filter((each) => GAME_VALUES[each].group === group).map((each) => {
            const place = placeOf(game, me, each)
            return (
              <label key={each}>
                <input type="radio" name="gameValue" checked={each === value} disabled={isMissing(game, each)} onChange={() => onValue(each)} />
                <span>{t(`game.value.${each}`)}</span>
                <span className="gd-place" aria-hidden="true">
                  {place ?? t('source.none')}
                </span>
                {place !== null && <span className="said">{t('game.place.of', { n: place, all: game.players.length })}</span>}
              </label>
            )
          })}
        </fieldset>
      ))}
    </form>
  )
}
