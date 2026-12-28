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
  rateChampion: (championId, rating) => ipcRenderer.invoke('rateChampion', championId, rating),
  setPoolStatus: (championId, status) => ipcRenderer.invoke('setPoolStatus', championId, status),
  savePlan: (championId, goal, note) => ipcRenderer.invoke('savePlan', championId, goal, note),
  getCounterPick: (...input) => ipcRenderer.invoke('getCounterPick', ...input),
  getMatchups: (...input) => ipcRenderer.invoke('getMatchups', ...input),
  getBans: (...input) => ipcRenderer.invoke('getBans', ...input),
  setMark: (...input) => ipcRenderer.invoke('setMark', ...input),
  saveMatchupNote: (...input) => ipcRenderer.invoke('saveMatchupNote', ...input),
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
