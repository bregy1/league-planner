import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { Language } from '../../core/types'
import de from './de.json'
import deAnalysis from './de.analysis.json'
import deAsk from './de.ask.json'
import deChat from './de.chat.json'
import deComparison from './de.comparison.json'
import deDocs from './de.docs.json'
import deDraft from './de.draft.json'
import deEntries from './de.entries.json'
import deFeedback from './de.feedback.json'
import deGame from './de.game.json'
import deGuests from './de.guests.json'
import deLanes from './de.lanes.json'
import deLabels from './de.labels.json'
import deLeagues from './de.leagues.json'
import deLive from './de.live.json'
import deLiveGame from './de.liveGame.json'
import deMaths from './de.maths.json'
import deModes from './de.modes.json'
import deMoments from './de.moments.json'
import deProfile from './de.profile.json'
import deReality from './de.reality.json'
import deSharing from './de.sharing.json'
import deStrengths from './de.strengths.json'
import deSynergies from './de.synergies.json'
import deTeams from './de.teams.json'
import deTournament from './de.tournament.json'
import en from './en.json'
import enAnalysis from './en.analysis.json'
import enAsk from './en.ask.json'
import enChat from './en.chat.json'
import enComparison from './en.comparison.json'
import enDocs from './en.docs.json'
import enDraft from './en.draft.json'
import enEntries from './en.entries.json'
import enFeedback from './en.feedback.json'
import enGame from './en.game.json'
import enGuests from './en.guests.json'
import enLanes from './en.lanes.json'
import enLabels from './en.labels.json'
import enLeagues from './en.leagues.json'
import enLive from './en.live.json'
import enLiveGame from './en.liveGame.json'
import enMaths from './en.maths.json'
import enModes from './en.modes.json'
import enMoments from './en.moments.json'
import enProfile from './en.profile.json'
import enReality from './en.reality.json'
import enSharing from './en.sharing.json'
import enStrengths from './en.strengths.json'
import enSynergies from './en.synergies.json'
import enTeams from './en.teams.json'
import enTournament from './en.tournament.json'

/** The texts of one language, in files by area. No key is in two of them. */
export const TEXTS = {
  en: [en, enTeams, enComparison, enAnalysis, enDraft, enReality, enLabels, enLeagues, enLive, enLiveGame, enLanes, enMaths, enAsk, enSynergies, enProfile, enStrengths, enDocs, enSharing, enEntries, enGame, enChat, enFeedback, enTournament, enModes, enGuests, enMoments],
  de: [de, deTeams, deComparison, deAnalysis, deDraft, deReality, deLabels, deLeagues, deLive, deLiveGame, deLanes, deMaths, deAsk, deSynergies, deProfile, deStrengths, deDocs, deSharing, deEntries, deGame, deChat, deFeedback, deTournament, deModes, deGuests, deMoments],
}
const together = (files: Record<string, string>[]): Record<string, string> => Object.assign({}, ...files)

/** spec: NFR-INTL-001, SET-025 — English is the source. */
export async function startI18n(language: Language = 'en') {
  const i18n = i18next.createInstance()
  await i18n.use(initReactI18next).init({
    lng: language,
    fallbackLng: 'en',
    resources: { en: { translation: together(TEXTS.en) }, de: { translation: together(TEXTS.de) } },
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
  })
  return i18n
}
