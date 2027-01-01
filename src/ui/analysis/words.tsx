import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage, Who } from '../../core/analysis'
import { opensPlayer } from '../comparison/openPlayers'
import { PlayerInText } from '../lanes/PlayerInText'
import { ownName } from '../teams/ownName'

type Teams = Pick<AnalysisPage, 'teams'>['teams']

/** How a team is called in a sentence: the own one is always "we". spec: SCOUT-025.S3 */
export interface TeamWords {
  /** Begins a sentence: "We", "Alpenfalken" */
  start: string
  /** After a preposition: "of us", "of Alpenfalken" */
  object: string
  /** In a heading: the name of the own team, or "Our team", "Alpenfalken" */
  name: string
}
export function useTeamWords(teams: Teams): TeamWords[] {
  const { t } = useTranslation()
  return teams.map(({ own, name }) => (own ? { start: t('ana.we'), object: t('ana.us'), name: ownName(t, name) } : { start: name, object: name, name }))
}

/** The colour of a team. Of two enemies the first one is neither ours nor the orange one. spec: SCOUT-023.S5 */
export type Look = 'us' | 'them' | 'other'
export const lookOf = (teams: Teams, i: number): Look => (teams[i]!.own ? 'us' : teams.length === 2 && i === 0 ? 'other' : 'them')

/** A text whose parts such as {who} are parts of the page, for example a name that is a link. */
export function Filled({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  return text.split(/(\{\w+\})/).map((piece, i) => <Fragment key={i}>{parts[/^\{(\w+)\}$/.exec(piece)?.[1] ?? ''] ?? piece}</Fragment>)
}

/** Opens the page of somebody. `team`: the place in the teams of the page. `id`: of the button, to find back to it. */
export type OpenWho = (who: Who, team: 0 | 1, champion: number | null, id: string, tab: boolean) => void

/** Every name is a way to the player. spec: SCOUT-023 */
export function Name({ who, team, at, onOpen, look }: { who: Who; team: 0 | 1; at: string; onOpen: OpenWho; look?: Look }) {
  const id = `${at}-${who.id}`
  // In a sentence: with the colour of the team and the symbol of the lane. spec: SCOUT-047
  if (look) {
    return <PlayerInText id={id} player={who} role={who.role} side={look === 'us' ? 'us' : 'them'} look={look} open={(tab) => onOpen(who, team, null, id, tab)} />
  }
  return (
    <button id={id} type="button" className="name" {...opensPlayer((tab) => onOpen(who, team, null, id, tab))}>
      {who.name}
    </button>
  )
}

/** "Granitkopf, Lawine and Firn", where each one can be a link. */
export function Listed({ items }: { items: ReactNode[] }) {
  const { i18n } = useTranslation()
  const pieces = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).formatToParts(items.map((_, i) => `${i}`))
  return pieces.map(({ type, value }, i) => <Fragment key={i}>{type === 'element' ? items[Number(value)] : value}</Fragment>)
}
export const Names = ({ who, ...rest }: { who: Who[]; team: 0 | 1; at: string; onOpen: OpenWho; look?: Look }) => <Listed items={who.map((each) => <Name key={each.id} who={each} {...rest} />)} />
