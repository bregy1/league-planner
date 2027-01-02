import type { TFunction } from 'i18next'
import type { ChatSubject } from '../../core/chat'
import { matchDay } from '../matches/words'
import { ownName } from '../teams/ownName'

/** What a chat is about, in a few words. spec: ASK-012.S1 */
export function subjectName(t: TFunction, language: string, subject: ChatSubject): string {
  switch (subject.kind) {
    case 'nothing':
      return t('chat.about.nothing')
    case 'profile':
      return subject.name ?? t('chat.about.profile')
    case 'game': {
      const { champion, enemy, score, name } = subject
      const game = `${enemy === null ? champion : t('game.tab', { name: champion, enemy })} ${score}`
      return name === null ? game : `${game} · ${name}`
    }
    case 'team':
      return subject.own ? ownName(t, subject.name) : subject.name
    case 'match':
      return subject.date === null ? t('chat.match', { name: subject.name }) : t('match.named', { name: subject.name, date: matchDay(language, subject.date) })
  }
}

type Ideas = 'nothing' | 'me' | 'player' | 'game' | 'theirGame' | 'own' | 'enemy' | 'match'
const ideasFor = (subject: ChatSubject): Ideas => {
  if (subject.kind === 'profile') return subject.name === null ? 'me' : 'player'
  if (subject.kind === 'game') return subject.name === null ? 'game' : 'theirGame'
  if (subject.kind === 'team') return subject.own ? 'own' : 'enemy'
  return subject.kind
}
/** Questions that fit it, the first one for who just wants to press "Send". spec: ASK-011.S2 */
export const ideasOf = (t: TFunction, subject: ChatSubject): string[] => ([1, 2, 3] as const).map((n) => t(`chat.idea.${ideasFor(subject)}.${n}`))
