import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../core/types'

const api: Api = {
  getState: () => ipcRenderer.invoke('getState'),
  submitKey: (input) => ipcRenderer.invoke('submitKey', input),
  openRiotPage: () => ipcRenderer.invoke('openRiotPage'),
  getOverview: (filters, recentGames, of) => ipcRenderer.invoke('getOverview', filters, recentGames, of ?? null),
  getStatistics: (...input) => ipcRenderer.invoke('getStatistics', ...input),
  getChampion: (filters, championId, opponents, recentGames, of) =>
    ipcRenderer.invoke('getChampion', filters, championId, opponents, recentGames, of ?? null),
  getProfile: (playerId) => ipcRenderer.invoke('getProfile', playerId),
  getPool: () => ipcRenderer.invoke('getPool'),
  getChampions: () => ipcRenderer.invoke('getChampions'),
  getPlayedIn: () => ipcRenderer.invoke('getPlayedIn'),
  rateChampion: (championId, rating) => ipcRenderer.invoke('rateChampion', championId, rating),
  setPoolStatus: (championId, status) => ipcRenderer.invoke('setPoolStatus', championId, status),
  savePlan: (championId, goal, note) => ipcRenderer.invoke('savePlan', championId, goal, note),
  getCounterPick: (...input) => ipcRenderer.invoke('getCounterPick', ...input),
  loadEnemy: (...input) => ipcRenderer.invoke('loadEnemy', ...input),

  setMark: (...input) => ipcRenderer.invoke('setMark', ...input),
  saveMatchupNote: (...input) => ipcRenderer.invoke('saveMatchupNote', ...input),
  getTeams: (archived) => ipcRenderer.invoke('getTeams', archived),
  saveTeam: (team) => ipcRenderer.invoke('saveTeam', team),
  removeTeam: (id) => ipcRenderer.invoke('removeTeam', id),
  renewTeam: (id) => ipcRenderer.invoke('renewTeam', id),
  loadSeason: (teamId) => ipcRenderer.invoke('loadSeason', teamId),
  setPlayerRole: (playerId, role) => ipcRenderer.invoke('setPlayerRole', playerId, role),
  correctRiotId: (accountId, riotId) => ipcRenderer.invoke('correctRiotId', accountId, riotId),
  getTeamChoices: () => ipcRenderer.invoke('getTeamChoices'),
  getAnalysis: (...input) => ipcRenderer.invoke('getAnalysis', ...input),
  getFixtures: () => ipcRenderer.invoke('getFixtures'),
  saveFixture: (input) => ipcRenderer.invoke('saveFixture', input),
  removeFixture: (id) => ipcRenderer.invoke('removeFixture', id),
  setFixtureLineup: (id, playerIds) => ipcRenderer.invoke('setFixtureLineup', id, playerIds),
  addGame: (fixtureId) => ipcRenderer.invoke('addGame', fixtureId),
  removeGame: (fixtureId, number) => ipcRenderer.invoke('removeGame', fixtureId, number),
  saveGame: (fixtureId, game) => ipcRenderer.invoke('saveGame', fixtureId, game),
  getResults: (fixtureId) => ipcRenderer.invoke('getResults', fixtureId),
  lookNow: (fixtureId) => ipcRenderer.invoke('lookNow', fixtureId),
  getDraft: (...input) => ipcRenderer.invoke('getDraft', ...input),
  getReality: () => ipcRenderer.invoke('getReality'),
  workOutReality: () => ipcRenderer.invoke('workOutReality'),
  openSource: (...input) => ipcRenderer.invoke('openSource', ...input),
  openGuide: (...input) => ipcRenderer.invoke('openGuide', ...input),
  copyGuide: (...input) => ipcRenderer.invoke('copyGuide', ...input),
  addAccount: (riotId, region) => ipcRenderer.invoke('addAccount', riotId, region),
  reconnectAccount: (id, riotId) => ipcRenderer.invoke('reconnectAccount', id, riotId),
  removeAccount: (id) => ipcRenderer.invoke('removeAccount', id),
  moveAccount: (id, position) => ipcRenderer.invoke('moveAccount', id, position),
  selectAccounts: (ids) => ipcRenderer.invoke('selectAccounts', ids),
  update: () => ipcRenderer.invoke('update'),
  chooseFolder: (standard) => ipcRenderer.invoke('chooseFolder', standard),
  changeFolder: (action) => ipcRenderer.invoke('changeFolder', action),
  tryAgain: () => ipcRenderer.invoke('tryAgain'),
  openLog: () => ipcRenderer.invoke('openLog'),
  copyLog: () => ipcRenderer.invoke('copyLog'),
  dismissCrash: () => ipcRenderer.invoke('dismissCrash'),
  openedScreen: (screen) => ipcRenderer.invoke('openedScreen', screen),
  reportError: (name, stack, fatal) => ipcRenderer.invoke('reportError', name, stack, fatal ?? false),
  onChange(listener) {
    const handler = () => listener()
    ipcRenderer.on('changed', handler)
    return () => ipcRenderer.off('changed', handler)
  },
}

contextBridge.exposeInMainWorld('api', api)
