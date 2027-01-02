// What the own AI asks for inside a chat, from stored games alone. Nothing here has a name of a player. spec: ASK-014
import { championLines, gameLines, LISTED_GAME, listedGame, matchupLines, profileLines, strengthLines, timeOfGame, type GameData, type ProfileData, type Whose } from '../core/aiData'
import { laneLines } from '../core/ask'
import type { ChatAbout } from '../core/chat'
import { LOOK_UP_RULE, type LookUp } from '../core/lookUps'
import { ROLES } from '../core/match'
import type { Champion, Filters, ProfileChoice, RecentGame } from '../core/types'
import { isPair, type AskData } from './askData'
import type { Service } from './service'
import type { StrengthService } from './strengths'

interface Parts {
  data: AskData
  service: Pick<Service, 'getOverview' | 'getChampion' | 'getChampions'>
  strengths: Pick<StrengthService, 'getStrengths'>
  /** Whether it is me, also when I was opened as a player of a team. */
  whoseOf(of: ProfileChoice | null): Promise<Whose>
  /** What the first text about them is made of. Null: there is nothing. */
  game(about: Extract<ChatAbout, { kind: 'game' }>): Promise<GameData | null>
  profile(about: Extract<ChatAbout, { kind: 'profile' }>): Promise<ProfileData | null>
}

const EVERY = Number.MAX_SAFE_INTEGER
const ALL_GAMES: Filters = { period: 'all', queue: null, role: null }
/** An AI writes "Kai'Sa" and "Kaisa". */
const bare = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

export function createLookUps({ data, service, strengths, whoseOf, game, profile }: Parts) {
  async function championOf(name: string): Promise<Champion | null> {
    return (await service.getChampions()).find((champion) => bare(champion.name) === bare(name)) ?? null
  }

  /** About a player: in a chat about a game all stored games count, in one about a profile those of its filters. */
  async function ofPlayer(about: Extract<ChatAbout, { kind: 'game' | 'profile' }>, lookUp: LookUp): Promise<string[] | null> {
    const { of } = about
    const filters = about.kind === 'profile' ? about.filters : ALL_GAMES
    const allGames = async (): Promise<RecentGame[]> => {
      const page = await service.getOverview(filters, EVERY, of)
      return page.kind === 'empty' ? [] : page.recent
    }
    const into = (games: RecentGame[], enemy: string) => games.filter(({ opponent }) => opponent && bare(opponent.name) === bare(enemy))
    const listed = (games: RecentGame[]) => games.slice(0, LOOK_UP_RULE.games).map(listedGame)
    switch (lookUp.what) {
      case 'champion': {
        const champion = await championOf(lookUp.champion)
        const page = champion && (await service.getChampion(filters, champion.id, 'lane', LOOK_UP_RULE.games, of))
        return page?.kind === 'numbers' ? championLines(champion!.name, page) : null
      }
      case 'matchup': {
        const games = into(await allGames(), lookUp.enemy).filter(({ champion }) => bare(champion.name) === bare(lookUp.champion))
        return games.length > 0 ? [...matchupLines(games), ...listed(games)] : null
      }
      case 'games': {
        const all = (await allGames()).filter(({ champion }) => !lookUp.champion || bare(champion.name) === bare(lookUp.champion))
        const games = lookUp.enemy ? into(all, lookUp.enemy) : all
        return games.length > 0 ? [`${Math.min(games.length, LOOK_UP_RULE.games)} of ${games.length} games, newest first: ${LISTED_GAME}`, ...listed(games)] : null
      }
      case 'game': {
        const found = (await allGames()).find(({ startedAt }) => timeOfGame(startedAt) === lookUp.played)
        const whole = found && (await game({ kind: 'game', id: found.id, of }))
        return whole ? gameLines(whole) : null
      }
      case 'strengths': {
        const page = await strengths.getStrengths({ ...filters, role: lookUp.role }, of)
        // Without games in this role the page shows another one.
        return page.kind === 'numbers' && page.role === lookUp.role ? strengthLines(await whoseOf(of), page) : null
      }
      case 'profile': {
        const found = await profile({ kind: 'profile', filters, of })
        return found && profileLines(found)
      }
      case 'pool':
        return null
    }
  }

  async function ofTeam(about: Extract<ChatAbout, { kind: 'team' | 'match' }>, lookUp: LookUp, clear: (text: string) => string): Promise<string[] | null> {
    if (lookUp.what !== 'pool') return null
    const at = ROLES.indexOf(lookUp.role)
    const ours = lookUp.team === 'our'
    const sides = await data.sidesOf(about.team, about.lineup)
    if (about.kind === 'match' && isPair(sides)) {
      const { teams, match, unwanted } = await data.promptData(sides, EVERY, about.fixture ?? undefined)
      const lane = teams[ours ? 'us' : 'them'][at] ?? null
      return lane && laneLines(ours ? 'us' : 'them', lookUp.role, lane, { match, unwanted }, clear)
    }
    const team = sides.teams.find(({ id }) => id === about.team)
    if (!team || (team.kind === 'own') !== ours) return null
    const side = await data.sideOf(team, about.lineup)
    const lane = (await data.lanesOf(side, EVERY))[at] ?? null
    return lane && laneLines(ours ? 'us' : 'them', lookUp.role, lane, { match: null, unwanted: ours ? await data.unwantedOf(side) : null }, clear)
  }

  /** Null: nothing is stored about it. `clear` takes known names out of own labels. */
  return async (about: ChatAbout, lookUp: LookUp, clear: (text: string) => string): Promise<string | null> => {
    if (about.kind === 'nothing') return null
    const lines = about.kind === 'game' || about.kind === 'profile' ? await ofPlayer(about, lookUp) : await ofTeam(about, lookUp, clear)
    return lines && lines.join('\n')
  }
}
