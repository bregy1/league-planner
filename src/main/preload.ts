import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../core/types'

const api: Api = {
  getState: () => ipcRenderer.invoke('getState'),
  submitKey: (input) => ipcRenderer.invoke('submitKey', input),
  openRiotPage: () => ipcRenderer.invoke('openRiotPage'),
  getOverview: (filters, recentGames) => ipcRenderer.invoke('getOverview', filters, recentGames),
  getStatistics: (...input) => ipcRenderer.invoke('getStatistics', ...input),
  getChampion: (filters, championId, opponents, recentGames) =>
    ipcRenderer.invoke('getChampion', filters, championId, opponents, recentGames),
  getPool: () => ipcRenderer.invoke('getPool'),
  getChampions: () => ipcRenderer.invoke('getChampions'),
  getPlayedIn: () => ipcRenderer.invoke('getPlayedIn'),
  rateChampion: (championId, rating) => ipcRenderer.invoke('rateChampion', championId, rating),
  setPoolStatus: (championId, status) => ipcRenderer.invoke('setPoolStatus', championId, status),
  savePlan: (championId, goal, note) => ipcRenderer.invoke('savePlan', championId, goal, note),
  getCounterPick: (...input) => ipcRenderer.invoke('getCounterPick', ...input),
  getMatchups: (...input) => ipcRenderer.invoke('getMatchups', ...input),
  setMark: (...input) => ipcRenderer.invoke('setMark', ...input),
  saveMatchupNote: (...input) => ipcRenderer.invoke('saveMatchupNote', ...input),
  getTeams: (archived) => ipcRenderer.invoke('getTeams', archived),
  saveTeam: (team) => ipcRenderer.invoke('saveTeam', team),
  removeTeam: (id) => ipcRenderer.invoke('removeTeam', id),
  renewTeam: (id) => ipcRenderer.invoke('renewTeam', id),
  loadSeason: (teamId) => ipcRenderer.invoke('loadSeason', teamId),
  setPlayerRole: (playerId, role) => ipcRenderer.invoke('setPlayerRole', playerId, role),
  correctRiotId: (accountId, riotId) => ipcRenderer.invoke('correctRiotId', accountId, riotId),
  getComparison: (...input) => ipcRenderer.invoke('getComparison', ...input),
  getFacts: (...input) => ipcRenderer.invoke('getFacts', ...input),
  openSource: (...input) => ipcRenderer.invoke('openSource', ...input),
  addAccount: (riotId, region) => ipcRenderer.invoke('addAccount', riotId, region),
  reconnectAccount: (id, riotId) => ipcRenderer.invoke('reconnectAccount', id, riotId),
  removeAccount: (id) => ipcRenderer.invoke('removeAccount', id),
  moveAccount: (id, position) => ipcRenderer.invoke('moveAccount', id, position),
  selectAccounts: (ids) => ipcRenderer.invoke('selectAccounts', ids),
  update: () => ipcRenderer.invoke('update'),
  chooseFolder: (standard) => ipcRenderer.invoke('chooseFolder', standard),
  changeFolder: (action) => ipcRenderer.invoke('changeFolder', action),
  tryAgain: () => ipcRenderer.invoke('tryAgain'),
  onChange(listener) {
    const handler = () => listener()
    ipcRenderer.on('changed', handler)
    return () => ipcRenderer.off('changed', handler)
  },
}

contextBridge.exposeInMainWorld('api', api)
