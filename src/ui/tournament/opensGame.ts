// Opens a tournament game as SCR-game. spec: SCOUT-063, MATCH-014
import type { GameEntry } from '../../core/tournament'
import type { Champion } from '../../core/types'
import type { ListedGame, OpenGame } from '../teams'

/** `games`: of one list, the newest first. Each says itself whose game it is, because not everybody plays in every one. */
export function gameOpened(games: readonly GameEntry[], id: string, champions: ReadonlyMap<number, Champion>): OpenGame {
  const nameOf = (champion: number) => champions.get(champion)!.name
  const list = games.map(({ id, championId, enemyId, score, player }): ListedGame & { of: OpenGame['of'] } => ({
    ...{ id, champion: nameOf(championId), enemy: enemyId === null ? null : nameOf(enemyId), score },
    of: player && { player: player.id, off: [], name: player.name },
  }))
  return { id, list, of: list.find((each) => each.id === id)!.of, from: null, nr: 0 }
}
