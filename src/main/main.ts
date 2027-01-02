import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, net, powerMonitor, protocol, safeStorage, session, shell } from 'electron'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { release } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { readCode } from '../core/activation'
import { KITS } from '../core/kits'
import { QUEUES, ROLES, type Role } from '../core/match'
import { REGION_IDS } from '../core/regions'
import type { Sharing } from '../core/sharing'
import { FOLDER_ACTIONS, LANGUAGES, OPPONENTS, SCREENS, type Api, type AppState, type DataProblem, type FolderChoice, type Fetching, type FolderResult, type RestoreResult, type SavedFile, type SaveResult } from '../core/types'
import { openStore } from '../data/store'
import { COMMUNITY_DRAGON_URL, createCommunityDragon } from '../sources/communityDragon'
import { createDataDragon, DATA_DRAGON_URL } from '../sources/dataDragon'
import { onlyKnownSources } from '../sources/http'
import { createTurn, type Clock } from '../sources/limiter'
import { createRiot, riotAddress, RIOT_ORIGINS } from '../sources/riot'
import { ALPINE_PAUSE, ALPINE_URL, createAlpineLeague } from '../sources/alpineLeague'
import { createLolalytics, LOLALYTICS_URL } from '../sources/lolalytics'
import { createMetabot, METABOT_URL } from '../sources/metabot'
import { connectNeon } from '../sources/neon'
import { createOpgg, OPGG_URL } from '../sources/opgg'
import { createOwnAi } from '../sources/ownAi'
import DE from '../ui/i18n/de.entries.json'
import EN from '../ui/i18n/en.entries.json'
import { createAiStore } from './aiStore'
import { createLooks, numbersOf, openTidied, restoreData, saveData, savedName, usePrevious } from './backup'
import { createAsk, type AskService } from './ask'
import { createAskData } from './askData'
import { createChats, type ChatService } from './chats'
import { createFeedback, type FeedbackService } from './feedback'
import { createShareAi } from './shareAi'
import { createComparison, type ComparisonService } from './comparison'
import { createCounterLoad, PAUSE } from './counterLoad'
import { createRankLook } from './rankLook'
import { createRefresh, type Refresh } from './refresh'
import { createResultLoad, type ResultLoad } from './resultLoad'
import { createExchange } from './exchange'
import { AWAY, createShortLook, type ShortLook } from './shortLook'
import { createWriters } from './writers'
import { createFetching, watchGameData } from './fetching'
import { createFixtures, type FixtureService } from './fixtures'
import { createPreparation, type PreparationService } from './preparation'
import { askInputs, chatInputs, counterInputs, entryInputs, feedbackInputs, filters, fixtureInputs, guestInputs, labelInputs, leagueInputs, linkInputs, liveInputs, ownAiInputs, poolInputs, preparationInputs, sharingInputs, strengthInputs, synergyInputs, teamInputs, profileInputs, tournamentInputs } from './inputs'
import { createCodeStore } from './codeStore'
import { createKeyStore, type Cipher } from './keyStore'
import { createKitLoad } from './kitLoad'
import { createLaneLoad } from './laneLoad'
import { createKeyPrompt } from './keyPrompt'
import { createLeagueLook, type LeagueLooker } from './leagueLook'
import { createLeagues, type Leagues } from './leagues'
import { createLanguageNote } from './language'
import { createGaps, wantedGaps, type GapService } from './gaps'
import { createLabels, type LabelService } from './labels'
import {
  closeLog, crashToTell, dismissCrash, forgetCrash, logCall, logCrash, logError, logFile, logGone, logPageError, logScreen, logStep,
  logWord, openLog, reportText, withLog, type Stored,
} from './log'
import { createPastLoad } from './pastLoad'
import { createKillLoad } from './killLoad'
import { createMinuteLoad } from './minuteLoad'
import { createTournament, type TournamentService } from './tournament'
import { createPictures, type PictureKind } from './pictures'
import { createModes, type ModesService } from './modes'
import { createReality, type RealityService } from './reality'
import { createLiveGame, type LiveGameService } from './liveGame'
import { createGuests, type GuestService } from './guests'
import { createShareEntries, type EntryService } from './shareEntries'
import { createShareMatches } from './shareMatches'
import { createShareRequests, type ShareRequests } from './shareRequests'
import { createSharing, type SharingService } from './sharing'
import { connectTest } from './testShared'
import { createStrengths, type StrengthService } from './strengths'
import { createSynergies, keepPairs, type SynergyService } from './synergies'
import { allPartners, createService, wantedCounters, wantedLanes, type Service } from './service'
import { changedAtOf, changeFolder, createLocation, dataFile, heldFiles, lookAt, picturesFolder, sameFolder } from './storage'
import { createNormalLoad } from './normalLoad'
import { createSync } from './sync'
import { createTeamLoad } from './teamLoad'
import { allLinks, linkOf } from '../core/links'
import { createTeamService, type TeamService } from './teamService'
import { checkedFile, createUpdates, githubUpdater, testUpdater } from './update'

const RIOT_PAGE = 'https://developer.riotgames.com/'
const SOURCE_PAGES = { opgg: 'https://op.gg/', lolalytics: 'https://lolalytics.com/' }
const APP_ORIGIN = 'app://planner'
const HOUR = 60 * 60 * 1000
/** So long a copied activation code stays in the clipboard, if nothing else was copied. */
const CODE_COPIED = 10 * 60 * 1000
/**
 * So many stored matches are read at once for what is counted from them, with a pause after each step. Few, because the app
 * answers nothing in the meantime, and now and then a step also has to move what was written into the data file. spec: NFR-PERF-001
 */
const DAMAGE_STEP = 5
const DAMAGE_PAUSE = 50
const UI_FOLDER = join(app.getAppPath(), 'out', 'ui')

// Tests put a stand-in for Riot here. Only this PC is allowed, so the key can never be led elsewhere.
function testUrl(name: string): string | undefined {
  const url = process.env[name]
  return !app.isPackaged && url && /^http:\/\/127\.0\.0\.1:\d+$/.test(url) ? url : undefined
}

// Tests run while the player uses the PC, so their windows stay invisible.
const hidden = !app.isPackaged && process.env.LTP_HIDDEN === '1'
// Tests have invented friends.
const testFriends = app.isPackaged ? undefined : process.env.LTP_FRIENDS?.split(',')

let window: BrowserWindow | undefined
/** What is done when the window comes to the front. */
let inFront = () => {}

/** How long ago somebody used mouse or keyboard. Null: the app is not in front, where a hidden window never is. spec: TEAM-011.S1 */
const idle = () => (hidden ? 0 : window?.isFocused() ? powerMonitor.getSystemIdleTime() * 1_000 : null)
/** When another program came to the front. */
let leftAt: number | null = null
/** How long ago that was, as long as the window still stands there, such as on a second screen. spec: TEAM-011.S3 */
const beside = () => (leftAt !== null && window?.isVisible() && !window.isMinimized() && !window.isFocused() ? Date.now() - leftAt : null)

const clock: Clock = {
  now: Date.now,
  wait: (ms, signal) => wait(ms, undefined, { signal }),
}
const changed = () => window?.webContents.send('changed')

/** While matches are loading, the screens are renewed at most twice a second. */
let renewal: NodeJS.Timeout | undefined
const changedOften = () => {
  renewal ??= setTimeout(() => {
    renewal = undefined
    changed()
  }, 500)
}

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }])

/** So soon after it was brought back a page is not brought back again. */
const CIRCLE = 60_000
let broughtBack = -Infinity

/** After a crash of the page. One that crashes at once again stays away until the next start. spec: SET-020 */
function bringBack() {
  if (performance.now() - broughtBack < CIRCLE) return
  broughtBack = performance.now()
  // Not while the event of the crash is still being told.
  setImmediate(() => window?.webContents.reload())
}

function createWindow() {
  window = new BrowserWindow({
    width: 1280,
    height: 800,
    // Half of a 1920 pixel wide screen; the table of games does not fit into less.
    minWidth: 960,
    minHeight: 600,
    show: !hidden,
    backgroundColor: '#08090d',
    webPreferences: {
      preload: join(app.getAppPath(), 'out', 'preload', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // The spell checker may load dictionaries from the internet (NFR-PRIV-001).
      spellcheck: false,
      backgroundThrottling: !hidden,
      // Without this, an invisible window draws only about once a second.
      offscreen: hidden,
    },
  })
  window.on('closed', () => (window = undefined))
  window.on('focus', () => inFront())
  window.on('blur', () => (leftAt = Date.now()))
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  // Only the own page may load itself anew, which it does after a file was brought back. spec: SET-027.S2
  window.webContents.on('will-navigate', (event) => {
    if (event.url !== `${APP_ORIGIN}/index.html`) event.preventDefault()
  })
  // spec: SET-016
  window.webContents.on('render-process-gone', (_event, { reason, exitCode }) => {
    if (reason === 'clean-exit') return
    logGone(reason, exitCode)
    bringBack()
  })
  // Windows ends the app without `will-quit` when it shuts down, and that is no fault of the app.
  window.on('session-end', closeLog)
  void window.loadURL(`${APP_ORIGIN}/index.html`)
}

/** What changes something that is the same for all. spec: TEAM-007, TEAM-011.S5 */
const ENTERS = new Set<keyof Api>([
  ...(['saveTeam', 'removeTeam', 'setPlayerRole', 'correctRiotId', 'bringBackEntry', 'addAccount', 'reconnectAccount', 'removeAccount'] as const),
  ...(['saveFixture', 'removeFixture', 'setFixtureLineup', 'addGame', 'removeGame', 'saveGame', 'setLive', 'savePreparationNotes'] as const),
  ...(['saveMatchPage', 'followMatchPage', 'answerPage'] as const),
  ...(['rateChampion', 'setPoolStatus', 'addToPool', 'savePlan'] as const),
  ...(['saveRule', 'removeRule', 'restoreRules', 'setCheck', 'setLabel', 'resetLabels', 'saveOwnLabel', 'deleteOwnLabel'] as const),
])

/** What the screens can ask of the core. */
type Core = Service & Omit<SharingService, 'sharing' | 'glance'> & EntryService & StrengthService & GapService & TeamService & ComparisonService & FixtureService & Omit<Leagues, 'take' | 'sideOf'> & { getLeagueStatus: LeagueLooker['getLeagueStatus']; lookAtLeague: LeagueLooker['update'] } & PreparationService & RealityService & ModesService & GuestService & Omit<LiveGameService, 'tickLive' | 'idleLive' | 'stopLive'> & LabelService & SynergyService & AskService & ChatService & FeedbackService & { feedbackText(): Promise<string> } & TournamentService & Pick<ResultLoad, 'getResults' | 'lookNow'> & { answerForOthers: ShareRequests['answer']; exchangeNow(): Promise<void>; entered(): void; comesToFront(): void; showing(...page: Parameters<Api['showing']>): Promise<void>; writeMatch: ShortLook['write']; counts(): Promise<Stored>; sharing(): Sharing | null; fetching(): Promise<Fetching | null> }

/** Everything that works with the data in one folder. */
interface OpenData {
  folder: string
  service: Core
  pictures: ReturnType<typeof createPictures>
  /** spec: ASK-008.S7 */
  isWriting(): boolean
  /** spec: SET-026 — writes everything into a new file, while the app goes on. */
  saveCopy(file: string): Promise<void>
  /** spec: SET-024.S2 — finishes the match that is being loaded and begins no further one, until `resume`. */
  finish(): Promise<unknown>
  resume(): void
  /** Finishes what is running and closes the file. */
  close(): Promise<void>
  /** Closes at once, because the app ends. */
  quit(): void
}

function start() {
  const home = app.getPath('userData')
  // spec: SET-014 — never in the folder that the player chose for the data.
  openLog(join(home, 'planner.log'), app.getVersion(), `${process.platform} ${release()} ${process.arch}`)
  // The app goes on or ends as it would without this.
  process.on('uncaughtExceptionMonitor', (error) => logCrash('app', error))
  process.on('unhandledRejection', (error) => logError('app', error))
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false))
  protocol.handle('app', async (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname)
    const [, kind, id] = /^\/(portrait|artwork|icon)\/(\d{1,6})$/.exec(path) ?? []
    if (kind) {
      await ready
      const picture = await data?.pictures.get(kind as PictureKind, Number(id))
      if (!picture) return new Response(null, { status: 404 })
      return new Response(Buffer.from(picture), { headers: { 'content-type': kind === 'artwork' ? 'image/jpeg' : 'image/png' } })
    }
    const file = resolve(UI_FOLDER, `.${path}`)
    if (!file.startsWith(UI_FOLDER + sep)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(file).href)
  })

  const location = createLocation(home)
  const riotUrl = testUrl('LTP_RIOT_URL')
  const dataDragonUrl = testUrl('LTP_DATA_DRAGON_URL') ?? DATA_DRAGON_URL
  const opggUrl = testUrl('LTP_OPGG_URL') ?? OPGG_URL
  const lolalyticsUrl = testUrl('LTP_LOLALYTICS_URL') ?? LOLALYTICS_URL
  const communityDragonUrl = testUrl('LTP_COMMUNITY_DRAGON_URL') ?? COMMUNITY_DRAGON_URL
  const metabotUrl = testUrl('LTP_METABOT_URL') ?? METABOT_URL
  const alpineUrl = testUrl('LTP_ALPINE_URL') ?? ALPINE_URL
  const origins = [...(riotUrl ? [riotUrl] : RIOT_ORIGINS), dataDragonUrl, opggUrl, lolalyticsUrl, communityDragonUrl, metabotUrl, alpineUrl]
  const fetch = onlyKnownSources(net.fetch, origins)
  // spec: ADR-0003 — the sources are told honestly which program asks.
  const program = `${app.getName().replaceAll(' ', '')}/${app.getVersion()}`
  const opgg = createOpgg(fetch, program, opggUrl, createTurn(clock, PAUSE))
  const lolalytics = createLolalytics(fetch, program, lolalyticsUrl)
  const communityDragon = createCommunityDragon(fetch, program, communityDragonUrl)
  const metabot = createMetabot(fetch, program, metabotUrl)
  const alpine = createAlpineLeague(fetch, program, createTurn(clock, ALPINE_PAUSE), alpineUrl)
  const dataDragon = createDataDragon(fetch, dataDragonUrl)
  // Stays the same when the folder changes, because it counts the requests for Riot's limits.
  const riot = createRiot({
    fetch,
    clock,
    paused: changed,
    address: riotUrl ? (host) => `${riotUrl}/${host}` : riotAddress,
  })
  // spec: A-45
  const cipher: Cipher = {
    isAvailable: () => safeStorage.isEncryptionAvailable(),
    encrypt: (text) => safeStorage.encryptString(text),
    decrypt: (data) => safeStorage.decryptString(data),
  }
  const keys = createKeyStore(join(home, 'riot-key.bin'), cipher)
  // spec: TEAM-001.S4 — beside the key and never in the data folder.
  const codes = createCodeStore(join(home, 'activation.bin'), cipher)
  const sharedUrl = testUrl('LTP_SHARED_URL')
  // spec: ASK-007 — not one of the known sources: it is asked only at the address the player entered, and only on a click.
  const ai = createAiStore(join(home, 'own-ai.bin'), cipher, createOwnAi(net.fetch))

  let data: OpenData | undefined
  /** Why the data could not be opened at the start, and where it was looked for. */
  let failure: { problem: DataProblem; file: string; previous?: { file: string; changedAt: number } } = { problem: 'missing', file: home }
  /** Calls wait for this while the folder changes. */
  let ready: Promise<unknown> = Promise.resolve()
  let changing = false
  /** A file of all data is being written, and what came of the last one. spec: SET-026 */
  let saving: Promise<SaveResult> | undefined
  let saved: SaveResult | null = null
  // spec: SET-010.S7, SET-027.S7
  app.on('before-quit', (event) => {
    if (!changing && !saving) return
    event.preventDefault()
    void Promise.allSettled([ready, saving]).then(() => app.quit())
  })
  /** Calls that use the data at the moment. */
  const running = new Set<Promise<unknown>>()
  function track<T>(call: Promise<T>): Promise<T> {
    running.add(call)
    const forget = () => void running.delete(call)
    call.then(forget, forget)
    return call
  }

  function open(folder: string, mayCreate: boolean): DataProblem | null {
    const opened = openStore(dataFile(folder), join(app.getAppPath(), 'drizzle'), mayCreate)
    if (!opened.ok) return opened.problem
    const store = withLog(opened.store)
    const wanted = (strength: Parameters<typeof wantedCounters>[1]) => wantedCounters(store, strength, clock.now())
    const partners = (strength: Parameters<typeof allPartners>[1]) => allPartners(store, strength, clock.now())
    const gaps = (role: Role, strength: Parameters<typeof wantedCounters>[1]) => wantedGaps(store, KITS, role, strength, clock.now())
    const patchOver = (patch: string) => keepPairs(store, KITS, patch, clock.now())
    const counterLoad = createCounterLoad({ store, opgg, lolalytics, clock, wanted, gaps, partners, patchOver, changed: changedOften })
    // Started after each own update, and it waits while one runs. spec: SCOUT-006
    let counting: NodeJS.Timeout | undefined
    let gaveUpCounting = false
    const finished = () => {
      countDamage()
      counterLoad.start()
      kitLoad.start()
      laneLoad.start()
      daysChanged.start()
      // After the teams, which it waits for. spec: ACC-017.S3
      normalLoad.start()
      // And the last one of all. spec: STAT-044.S6
      killLoad.start()
    }
    // spec: TEAM-011
    const ready = (onlyNew?: boolean) => exchange.ready(onlyNew)
    const readyForTeams = (onlyNew?: boolean) => exchange.ready(onlyNew, true)
    const loaded = () => exchange.hasNews()
    const shares = () => sharing.isOn()
    const sync = createSync({ store, riot, clock, changed: changedOften, finished, ready, loaded })
    const kitLoad = createKitLoad({ store, communityDragon, sync, counterLoad, clock, shipped: KITS, changed: changedOften })
    // spec: CNTR-019.S4
    const laneLoad = createLaneLoad({ store, metabot, sync, counterLoad, clock, wanted: () => wantedLanes(store, clock.now()), changed: changedOften })
    const teamsChanged = () => {
      changedOften()
      // At the end of a load the own team may have other champions than before (CNTR-001).
      if (teamLoad.isRunning()) return
      countDamage()
      counterLoad.start()
      normalLoad.start()
      killLoad.start()
    }
    const teamLoad = createTeamLoad({ store, riot, sync, clock, changed: teamsChanged, ready: readyForTeams, loaded, hasOthers: () => sharing.works(), forOthers: () => requests })
    const normalLoad = createNormalLoad({ store, riot, sync, teamLoad, clock, changed: changedOften })
    const courseParts = { store, riot, sync, teamLoad, normalLoad, clock, changed: changedOften, loaded }
    const killLoad = createKillLoad(courseParts)
    const minuteLoad = createMinuteLoad(courseParts)
    const pictures = createPictures({ folder: picturesFolder(folder), store, dataDragon, clock, changed: changedOften })
    const pastLoad = createPastLoad({ store, opgg, clock, changed })
    const gameData = watchGameData(dataDragon, changedOften)
    // Without a key no own update runs, at whose end the others would start. spec: TEAM-001.S7
    const withoutKey = () => {
      if (!riot.canAsk()) finished()
    }
    // spec: LOOK
    const { infoOf, noteOpened, tidy, ...guests } = createGuests({ store, riot, teamLoad, clock, changed })
    const own = createService({ store, keys, riot, sync, dataDragon: gameData, counterLoad, laneLoad, teamLoad, pastLoad, normalLoad, guestInfo: infoOf, clock, shares, locale: () => app.getSystemLocale(), loaded, changed })
    const reconnect = own.reconnectAccount
    // spec: TEAM-001
    const sharing = createSharing({ store, codes, connect: sharedUrl ? connectTest(sharedUrl, net.fetch) : connectNeon, clock, version: app.getVersion(), adopt: own.adoptAccounts, changed })
    const teams = createTeamService({ store, riot, sync, teamLoad, counterLoad, clock, shares, linked: () => leagueLook.tick(), changed, reconnect })
    // spec: TEAM-008
    const writers = createWriters({ clock, isOn: () => sharing.isOn() })
    const results = createResultLoad({ store, riot, clock, isWrittenElsewhere: (match) => writers.otherOn(match) !== null, changed })
    const daysChanged = {
      start() {
        teamLoad.start()
        results.start()
      },
    }
    const matches = createFixtures({ store, teamLoad: daysChanged, writers, clock, changed })
    // spec: IMP-002, IMP-008
    const { take, sideOf, ...pages } = createLeagues({
      ...{ store, teamLoad, writers, clock, changed },
      arrived() {
        daysChanged.start()
        counterLoad.start()
        changed()
      },
    })
    const leagueLook = createLeagueLook({ store, alpine, leagues: { take, sideOf }, ready: readyForTeams, loaded, clock, changed })
    const { getLeagueStatus, update: lookAtLeague } = leagueLook
    const { getResults, lookNow } = results
    const { stop: stopReality, ...reality } = createReality({ store, clock, more: normalLoad.state, changed, changedOften })
    const { stopLive, tickLive: _tick, idleLive: _idle, ...liveGame } = createLiveGame({ store, riot, counterLoad, laneLoad, clock, changed: changedOften })
    const counts = (): Promise<Stored> => numbersOf(store)
    // spec: TEAM-007
    const entries = createShareEntries({
      ...{ store, clock, teamLoad, adopt: own.adoptAccounts },
      leftover: () => (language.read() === 'de' ? DE : EN)['entries.leftover'],
      arrived() {
        daysChanged.start()
        counterLoad.start()
      },
      isOn: () => sharing.sharing() !== null,
      ...{ writers, changed },
      cutOffAt: () => shortLook.cutOffAt(),
    })
    // spec: TEAM-011
    const shortLook = createShortLook({ sharing, part: entries, writers, clock, idle, beside, isLive: async (match) => (await store.fixtures.live()) === match, isBack: () => exchange.isBack(), changed })
    const isUsed = () => (idle() ?? Infinity) < AWAY
    // spec: TEAM-005, TEAM-006
    const requests = createShareRequests({ store, riot, sync, teamLoad, clock, isOn: () => sharing.isOn(), changed: changedOften, hasNews: loaded })
    // spec: TEAM-004
    const shareMatches = createShareMatches({ store, clock, requests, changed: changedOften })
    // The teams first: they say whose matches are wanted.
    const exchange = createExchange({ sharing, parts: [shareMatches.names, entries, shareMatches, createShareAi({ store, clock })], clock, isUsed, isAnybodyNew: shareMatches.isAnybodyNew, agreed: requests, shortLook, changed })
    const labels = createLabels({ store, clock, shipped: KITS })
    const askData = createAskData({ store, labels, clock })
    const { stop: stopAsking, isWriting, answerOnFacts, ...ask } = createAsk({ store, data: askData, clock, ai, changed })
    const strengths = createStrengths({ store, riot, killLoad, select: own.select, clock })
    const { stopChats, isChatWriting, answerInChat, ...chats } = createChats({ store, data: askData, service: own, strengths, ai, clock, changed })
    const feedback = createFeedback({ store, clock, version: app.getVersion(), sharing, answers: [answerInChat, answerOnFacts], hasNews: () => exchange.hasNews(), changed })
    const rankLook = createRankLook({ store, riot, sync, clock, changed })
    const refresh = createRefresh({ store, sync, teamLoad, guests: { noteOpened, tidy }, exchange, rankLook, leagueLook, clock })
    const showing: Core['showing'] = async (teamIds, playerIds, open) => {
      shortLook.opens(open)
      if (open?.kind === 'match') await matches.noteOpened(open.id)
      return refresh.show(teamIds, playerIds)
    }
    const comesToFront = () => {
      exchange.tick()
      shortLook.comesToFront()
    }
    // spec: SET-028
    const fetching = createFetching({
      ...{ store, sync, teamLoad, resultLoad: results, accountLoads: [normalLoad, killLoad, minuteLoad] },
      shared: { isRunning: exchange.isRunning, progress: shareMatches.progress },
      publicSources: () => [
        ...counterLoad.fetching(),
        ...(pastLoad.isRunning() ? (['opgg'] as const) : []),
        ...(laneLoad.isFetching() ? (['metabot'] as const) : []),
        ...(leagueLook.isFetching() ? (['alpineLeague'] as const) : []),
        ...(kitLoad.isFetching() ? (['communityDragon'] as const) : []),
        ...(gameData.isFetching() ? (['dataDragon'] as const) : []),
      ],
    })
    const update = async () => {
      requests.update()
      // First, so that the update waits for it. spec: TEAM-011, TEAM-001.S5
      void exchange.run(true)
      void lookAtLeague()
      await own.update()
      withoutKey()
    }
    // spec: TEAM-001.S1
    const enterCode: typeof sharing.enterCode = async (...input) => {
      const result = await sharing.enterCode(...input)
      if (result.ok) exchange.begin()
      return result
    }
    const exchangeNow = () => exchange.run(true)
    const howSharing = (): Sharing | null => {
      const now = sharing.sharing()
      return now && { ...now, progress: shareMatches.progress(), waitsSince: requests.ownWaitsSince(), forOthers: requests.page() }
    }
    const service = { fetching, ...own, update, ...sharing, sharing: howSharing, answerForOthers: requests.answer, enterCode, exchangeNow, ...entries, entered: shortLook.entered, comesToFront, showing, writeMatch: shortLook.write, ...strengths, ...createGaps({ store, counterLoad, select: own.select, clock, shipped: KITS }), ...teams, ...matches, ...pages, getLeagueStatus, lookAtLeague, ...createPreparation({ store, clock }), ...reality, ...createModes({ store, clock, loading: normalLoad.state, shipped: KITS }), ...liveGame, ...guests, ...labels, ...ask, ...chats, ...feedback, ...createSynergies({ store, counterLoad, teamLoad, clock, shipped: KITS }), ...createTournament({ store, riot, minuteLoad, clock, shipped: KITS }), getResults, lookNow, counts, ...createComparison({ store, sync, teamLoad, counterLoad, clock, shipped: KITS }) }
    // spec: DRAFT-016 — the damage of the matches that were stored before is counted in small steps, so that nothing waits.
    // And those of a guest who has become an own account or a player of a team. spec: LOOK-003.S3
    function countDamage(failedBefore = false): void {
      clearTimeout(counting)
      if (gaveUpCounting) return
      counting = setTimeout(() => {
        store
          .countDamage(DAMAGE_STEP, clock.now(), (error) => logError('data', error))
          .then((counted) => {
            if (counted === 0 || data?.service !== service) return
            // spec: SCOUT-042 — what is shown about the lanes grows with every step.
            changedOften()
            countDamage()
          })
          .catch((error: unknown) => {
            logError('data', error)
            if (data?.service !== service) return
            // A step is tried once more. spec: SCOUT-042.S6
            if (!failedBefore) return countDamage(true)
            gaveUpCounting = true
            store.lanesGivenUp()
            changed()
          })
      }, DAMAGE_PAUSE)
    }
    countDamage()
    // One match for each account, so nobody has to wait for it. spec: ACC-015.S6
    store
      .fillLevels(clock.now())
      .then((filled) => filled && changed())
      .catch((error: unknown) => logError('data', error))
    // What a fault has left over is tried again, also while the app stays open for long.
    const hourly = setInterval(() => {
      teamLoad.start()
      kitLoad.start()
    }, HOUR)
    data = {
      folder,
      service,
      pictures,
      isWriting: () => isWriting() || isChatWriting(),
      saveCopy: (file) => store.saveCopy(file),
      finish: () => Promise.all([exchange.finish(), shortLook.finish(), sync.finish(), teamLoad.finish(), results.finish(), killLoad.finish(), minuteLoad.finish()]),
      resume() {
        exchange.resume()
        shortLook.resume()
        sync.resume()
        teamLoad.resume()
        results.resume()
        killLoad.resume()
        minuteLoad.resume()
      },
      async close() {
        data = undefined
        clearInterval(hourly)
        clearTimeout(counting)
        shortLook.stop()
        await refresh.stop()
        await rankLook.stop()
        await leagueLook.stop()
        await sharing.stop()
        await Promise.all([sync.stop(), pictures.stop(), counterLoad.stop(), kitLoad.stop(), laneLoad.stop(), teamLoad.stop(), normalLoad.stop(), killLoad.stop(), minuteLoad.stop(), pastLoad.stop(), results.stop(), stopReality(), stopLive(), stopAsking(), stopChats()])
        await Promise.allSettled(running)
        // One of those calls may have started an update or a load.
        await sync.stop()
        await teamLoad.stop()
        await normalLoad.stop()
        await killLoad.stop()
        await minuteLoad.stop()
        await counterLoad.stop()
        await kitLoad.stop()
        await laneLoad.stop()
        await results.stop()
        store.close()
      },
      quit() {
        clearInterval(hourly)
        clearTimeout(counting)
        shortLook.stop()
        void refresh.stop()
        void rankLook.stop()
        void leagueLook.stop()
        void sharing.stop()
        void pictures.stop()
        void sync.stop()
        void teamLoad.stop()
        void normalLoad.stop()
        void killLoad.stop()
        void minuteLoad.stop()
        void pastLoad.stop()
        void counterLoad.stop()
        void kitLoad.stop()
        void laneLoad.stop()
        void results.stop()
        void stopReality()
        void stopLive()
        void stopAsking()
        void stopChats()
        store.close()
      },
    }
    // By now `open` has set the key and started the own update, which the loader of the teams waits for.
    track(service.open())
      // By then the champions of the patch are known. Without an account no own update runs that would start this.
      .then(() => {
        if (data?.service !== service) return
        kitLoad.start()
        withoutKey()
      })
      .catch((error: unknown) => logError('app', error))
    teamLoad.start()
    results.watch()
    refresh.watch()
    shortLook.watch()
    void exchange.run()
    return null
  }
  /** Remembers the problem for the message about it. */
  function tell(folder: string, problem: DataProblem): void {
    logWord('data', problem)
    const { held } = heldFiles(dataFile(folder))
    // Without a data file, the copy that waits is the data, and could not be put in its place.
    const file = existsSync(dataFile(folder)) || !existsSync(held) ? dataFile(folder) : held
    // spec: SET-027.S6 — only damaged data: anything else may well be the current one and only be out of reach.
    const previous = problem === 'unreadable' && existsSync(held) ? { file: held, changedAt: changedAtOf(held) } : undefined
    failure = { problem, file: problem === 'missing' ? folder : file, previous }
  }
  function openOrTell(folder: string, mayCreate: boolean): DataProblem | null {
    const problem = open(folder, mayCreate)
    if (problem !== null) tell(folder, problem)
    return problem
  }
  /** spec: SET-011 — only in the Windows profile may missing data be a first start. */
  function openKnown() {
    const folder = location.read()
    if (folder === null) failure = { problem: 'missing', file: location.file }
    else {
      // spec: SET-027.S6 — with what a power cut or a failure of bringing a file back may have left behind.
      const problem = openTidied(dataFile(folder), () => open(folder, sameFolder(folder, home)))
      if (problem !== null) tell(folder, problem)
    }
  }
  async function holdLoads(): Promise<() => void> {
    let held: OpenData | undefined
    // The player may change the folder meanwhile: a move has to end, and then the loads of the new one are held.
    do {
      await ready
      held = data
      await held?.finish()
    } while (changing || data !== held)
    return () => held?.resume()
  }
  // spec: SET-024.S5 — only the installed app looks. Tests put a stand-in here.
  const updateUrl = testUrl('LTP_UPDATE_URL')
  const updates = createUpdates({
    version: app.getVersion(),
    load: app.isPackaged ? githubUpdater : updateUrl ? async () => testUpdater(() => net.fetch(updateUrl)) : null,
    hold: holdLoads,
    changed,
    arrived: changedOften,
    failed: (error) => logError('updater', error),
    loaded: () => logStep('updater', 'done'),
    now: Date.now,
    checked: checkedFile(join(home, 'update.json'), (error) => logError('updater', error)),
  })
  inFront = () => data?.service.comesToFront()
  app.on('will-quit', () => {
    closeLog()
    data?.quit()
  })

  /** Accepts a call only from the own screens and only with the expected values. */
  function handle<T extends unknown[]>(name: keyof Api, input: z.ZodType<T>, action: (...input: T) => unknown) {
    ipcMain.handle(name, async (event, ...values) => {
      const since = Date.now()
      try {
        if (!event.senderFrame?.url.startsWith(`${APP_ORIGIN}/`)) throw new Error('Unknown caller')
        return await action(...input.parse(values))
      } catch (error) {
        logError(`call ${name}`, error)
        throw error
      } finally {
        // These wait for the player in a window of Windows.
        if (name !== 'chooseFolder' && name !== 'chooseSavedFile' && name !== 'saveData') logCall(name, Date.now() - since)
      }
    })
  }
  const nothing = z.tuple([])
  const id = z.string().max(100)
  const text = z.string().max(1_000)
  const keyPrompt = createKeyPrompt(home)
  handle('getState', nothing, async (): Promise<AppState> => {
    await ready
    if (!data) return { kind: 'dataProblem', ...failure, standard: location.read() === home, locale: app.getSystemLocale() }
    const { folder, service, isWriting } = data
    const backup = { saving: saving !== undefined, saved }
    const sharing = service.sharing()
    const state = await track(service.getState())
    // Without a code nothing is asked there, and nothing is said about it. spec: TEAM-001.S3
    const sources = state.status.sources.filter(({ source }) => source !== 'shared' || sharing !== null)
    return { ...state, status: { ...state.status, sources }, sharing, fetching: await track(service.fetching()), storage: { folder, standard: sameFolder(folder, home) }, crashed: crashToTell(), update: updates.state(), aiWriting: isWriting(), backup, alwaysAskKey: keyPrompt.read() }
  })
  handle('setAlwaysAskKey', z.tuple([z.boolean()]), (always) => {
    keyPrompt.write(always)
    changed()
  })
  // spec: SET-025 — asked before the first picture, so it does not wait for the data.
  const language = createLanguageNote(home)
  handle('getLanguage', nothing, () => language.read())
  handle('setLanguage', z.tuple([z.enum(LANGUAGES)]), (chosen) => language.write(chosen))
  // Not waited for, so that the call does not last as long as the download. spec: SET-024.S4
  handle('checkForUpdate', nothing, () => void updates.check())
  handle('restartForUpdate', nothing, () => void updates.restart())
  handle('openRiotPage', nothing, () => shell.openExternal(RIOT_PAGE))
  // spec: SET-014.S2
  handle('openLog', nothing, () => {
    const file = logFile()
    if (file !== undefined) shell.showItemInFolder(file)
  })
  // spec: SET-022.S1
  handle('openData', nothing, async () => {
    await ready
    if (data) shell.showItemInFolder(dataFile(data.folder))
  })
  /** What the report says about the stored data. Null when it cannot be read. */
  async function counted(): Promise<Stored | null> {
    await ready
    if (!data) return null
    const { service } = data
    return track(service.counts()).catch((error: unknown) => {
      logError('data', error)
      return null
    })
  }
  // spec: SET-017
  handle('copyLog', nothing, async () => {
    clipboard.writeText(reportText(await counted()))
    forgetCrash()
  })
  handle('dismissCrash', nothing, () => {
    dismissCrash()
    changed()
  })
  handle('openedScreen', z.tuple([z.enum(SCREENS)]), logScreen)
  handle('reportError', z.tuple([z.string(), z.string(), z.boolean()]), (name, stack, fatal) => {
    logPageError(name, stack, fatal)
    if (fatal) bringBack()
  })
  // spec: CNTR-008.S3
  handle('openSource', counterInputs.openSource, (source) => shell.openExternal(SOURCE_PAGES[source]))

  /** The folder the player chose last. The screens cannot name one themselves. */
  let chosen: string | null = null
  handle('chooseFolder', z.tuple([z.boolean()]), async (standard): Promise<FolderChoice | null> => {
    await ready
    chosen = null
    let folder = home
    if (!standard) {
      const { canceled, filePaths } = await dialog.showOpenDialog(window!, {
        ...(data && { defaultPath: data.folder }),
        properties: ['openDirectory', 'dontAddToRecent'],
      })
      if (canceled || filePaths[0] === undefined) return null
      folder = filePaths[0]
    }
    // spec: SET-023.S3 — started from the source there is no folder that an uninstaller would delete.
    const choice = lookAt(folder, home, data?.folder ?? null, undefined, app.isPackaged ? dirname(app.getPath('exe')) : null)
    if ('folder' in choice) chosen = choice.folder
    return choice
  })
  handle('changeFolder', z.tuple([z.enum(FOLDER_ACTIONS)]), async (action): Promise<FolderResult> => {
    if (chosen === null) throw new Error('No folder was chosen')
    const to = chosen
    chosen = null
    const from = data?.folder ?? null
    const reopen = () => openOrTell(from!, false)
    const change = changeFolder({ location, from, to, action, close: async () => data?.close(), open, reopen })
    changing = true
    ready = change.catch(() => {}).then(() => (changing = false))
    return change.finally(changed)
  })
  // spec: SET-026, SET-027
  const SAVED = [{ name: 'SQLite', extensions: ['sqlite'] }]
  /** Only one window of Windows for the place of a file at a time. */
  let choosingPlace = false
  handle('saveData', nothing, async (): Promise<SaveResult | null> => {
    await ready
    if (!data) throw new Error('No data')
    // One at a time.
    if (choosingPlace || saving) return null
    choosingPlace = true
    // Whatever goes wrong is shown, and `saving` is never left set: the app could not be closed.
    const failed = (error: unknown): SaveResult => {
      logError('storage', error)
      return { ok: false, reason: 'failed' }
    }
    let target: string | undefined
    try {
      const chosen = await dialog.showSaveDialog(window!, { defaultPath: join(app.getPath('documents'), savedName(Date.now())), filters: SAVED, properties: ['dontAddToRecent'] })
      target = chosen.canceled ? undefined : chosen.filePath
    } catch (error) {
      saved = failed(error)
      changed()
      return saved
    } finally {
      choosingPlace = false
    }
    if (!target) return null
    const write = async (file: string) => {
      await ready
      if (!data) throw new Error('No data')
      // Tracked, so that the data is not closed under it.
      return track(saveData({ target: file, data: dataFile(data.folder), write: data.saveCopy }))
    }
    saved = null
    saving = write(target)
      .catch(failed)
      .then((result) => {
        saving = undefined
        saved = result
        changed()
        return result
      })
    changed()
    return saving
  })
  /** The saved file that was looked at last. The screens cannot name a file themselves. */
  const looks = createLooks()
  app.on('will-quit', looks.end)
  handle('chooseSavedFile', nothing, async (): Promise<SavedFile | null> => {
    await ready
    const token = looks.begin()
    const { canceled, filePaths } = await dialog.showOpenDialog(window!, { filters: SAVED, properties: ['openFile', 'dontAddToRecent'] })
    const file = filePaths[0]
    if (canceled || file === undefined) return null
    await ready
    if (!data) throw new Error('No data')
    const { folder, service } = data
    const present = { ...(await track(service.counts())), changedAt: changedAtOf(dataFile(folder)) }
    const result = await looks.look({ file, data: dataFile(folder), migrations: join(app.getAppPath(), 'drizzle') }, token)
    if (result === null) return null
    if (!result.ok) return { ok: false, file, reason: result.reason }
    return { ok: true, token: result.token, file, saved: result.saved, present }
  })
  handle('discardSavedFile', z.tuple([z.number().int()]), looks.discard)
  handle('bringBack', z.tuple([z.number().int()]), async (token): Promise<RestoreResult> => {
    await ready
    const folder = data?.folder
    const staged = changing || folder === undefined ? null : looks.take(token, folder)
    if (staged === null || folder === undefined) throw new Error('No file was chosen')
    saved = null
    const change = restoreData({
      data: dataFile(folder),
      staged,
      close: async () => data?.close(),
      open: () => open(folder, false),
      reopen: () => openOrTell(folder, false),
    })
    changing = true
    ready = change.catch(() => {}).then(() => (changing = false))
    return change.finally(changed)
  })
  handle('tryAgain', nothing, async () => {
    await ready
    if (!data) openKnown()
    changed()
  })
  // spec: SET-027.S6
  handle('usePreviousData', nothing, async () => {
    await ready
    const folder = location.read()
    if (data || folder === null || !failure.previous) return
    try {
      usePrevious(dataFile(folder))
    } catch (error) {
      logError('storage', error)
    }
    openKnown()
    changed()
  })

  function handleData<T extends unknown[]>(name: keyof Api, input: z.ZodType<T>, action: (service: Core, ...input: T) => Promise<unknown>) {
    handle(name, input, async (...values) => {
      await ready
      if (!data) throw new Error('No data')
      const { service } = data
      const answer = await track(action(service, ...values))
      if (ENTERS.has(name)) service.entered()
      return answer
    })
  }
  const positive = z.number().int().positive()
  const opponents = z.enum(OPPONENTS)
  handleData('submitKey', z.tuple([text]), (service, ...input) => service.submitKey(...input))
  handleData('enterCode', sharingInputs.code, (service, ...input) => service.enterCode(...input))
  handleData('checkCode', nothing, (service) => service.exchangeNow())
  handleData('answerForOthers', sharingInputs.forOthers, (service, ...input) => service.answerForOthers(...input))
  handleData('removeCode', nothing, async (service) => service.removeCode())
  handleData('openOwner', sharingInputs.secret, (service, ...input) => service.openOwner(...input))
  // Without readable data there is no login to forget, and the page is left all the same.
  handle('closeOwner', nothing, () => data?.service.closeOwner())
  // A page that crashed or is loaded anew cannot say that it was left. spec: TEAM-012.S6
  const forgetOwner = () => void data?.service.closeOwner()
  app.on('web-contents-created', (_event, contents) => contents.on('render-process-gone', forgetOwner).on('did-start-loading', forgetOwner))
  handleData('setUpTables', nothing, (service) => service.setUpTables())
  handleData('makeCodeFor', sharingInputs.whom, (service, ...input) => service.makeCodeFor(...input))
  handleData('newCodeFor', sharingInputs.login, (service, ...input) => service.newCodeFor(...input))
  handleData('blockPerson', sharingInputs.login, (service, ...input) => service.blockPerson(...input))
  let clearing: NodeJS.Timeout | undefined
  handle('copyCode', sharingInputs.secret, (code) => {
    if (!readCode(code).ok) return
    clipboard.writeText(code)
    clearTimeout(clearing)
    clearing = setTimeout(async () => {
      if ((await clipboard.readText()) === code) clipboard.clear()
    }, CODE_COPIED)
  })
  handleData('getSeasons', z.tuple([profileInputs.of]), (service, of) => service.getSeasons(of))
  handleData('loadPastRanks', z.tuple([id, z.boolean()]), (service, ...input) => service.loadPastRanks(...input))
  handleData('getOverview', z.tuple([filters, positive, profileInputs.of, z.boolean()]), (service, ...input) => service.getOverview(...input))
  handleData('getModes', z.tuple([filters.shape.period]), (service, period) => service.getModes(period))
  handleData('watchLive', liveInputs.watch, (service, open) => service.watchLive(open))
  handleData('getLiveGame', nothing, (service) => service.getLiveGame())
  handleData('lookForGame', nothing, (service) => service.lookForGame())
  handleData('swapLanes', liveInputs.swap, (service, ...input) => service.swapLanes(...input))
  handleData('openLivePage', liveInputs.page, async (service, ...input) => openPage(await service.livePageOf(...input)))
  handleData('getSideBySide', z.tuple([filters, profileInputs.of]), (service, ...input) => service.getSideBySide(...input))
  handleData('loadNormals', z.tuple([profileInputs.of, z.boolean()]), (service, of, all) => service.loadNormals(of, all))
  handleData('stopNormals', z.tuple([profileInputs.of]), (service, of) => service.stopNormals(of))
  handleData('getStrengths', strengthInputs.ofPage, (service, ...input) => service.getStrengths(...input))
  handleData('loadKills', strengthInputs.ofPage, (service, ...input) => service.loadKills(...input))
  handleData('stopKills', strengthInputs.ofPage, (service, ...input) => service.stopKills(...input))
  handleData('getTeamStrengths', strengthInputs.getTeamStrengths, (service, ...input) => service.getTeamStrengths(...input))
  handleData('getChampion', z.tuple([filters, positive, opponents, positive, profileInputs.of]), (service, ...input) => service.getChampion(...input))
  handleData('getGuests', nothing, (service) => service.getGuests())
  handleData('lookUpGuest', guestInputs.lookUp, (service, ...input) => service.lookUpGuest(...input))
  handleData('addGuestAccount', guestInputs.addAccount, (service, ...input) => service.addGuestAccount(...input))
  handleData('removeGuestAccount', guestInputs.removeAccount, (service, ...input) => service.removeGuestAccount(...input))
  handleData('keepGuest', guestInputs.choice, (service, ...input) => service.keepGuest(...input))
  handleData('removeGuest', guestInputs.guest, (service, guest) => service.removeGuest(guest))
  handleData('updateGuests', nothing, (service) => service.updateGuests())
  handleData('loadGuestGold', guestInputs.choice, (service, ...input) => service.loadGuestGold(...input))
  handleData('closeGone', nothing, (service) => service.closeGone())
  handleData('getProfile', profileInputs.getProfile, (service, ...input) => service.getProfile(...input))
  handleData('getPool', nothing, (service) => service.getPool())
  handleData('getGaps', poolInputs.getGaps, (service, role) => service.getGaps(role))
  handleData('getChampions', nothing, (service) => service.getChampions())
  handleData('getPlayedIn', nothing, (service) => service.getPlayedIn())
  handleData('rateChampion', poolInputs.rateChampion, (service, ...input) => service.rateChampion(...input))
  handleData('setPoolStatus', poolInputs.setPoolStatus, (service, ...input) => service.setPoolStatus(...input))
  handleData('addToPool', poolInputs.addToPool, (service, ...input) => service.addToPool(...input))
  handleData('savePlan', poolInputs.savePlan, (service, ...input) => service.savePlan(...input))
  handleData('getCounterPick', counterInputs.getCounterPick, (service, ...input) => service.getCounterPick(...input))
  handleData('getBlindPick', counterInputs.getBlindPick, (service, ...input) => service.getBlindPick(...input))
  handleData('loadEnemy', counterInputs.loadEnemy, (service, ...input) => service.loadEnemy(...input))
  handleData('wantOnPage', counterInputs.wantOnPage, (service, wish) => service.wantOnPage(wish))
  handleData('loadChampion', counterInputs.loadChampion, (service, championId) => service.loadChampion(championId))
  handleData('loadLane', counterInputs.lane, (service, ...input) => service.loadLane(...input))
  handleData('getLane', counterInputs.lane, (service, ...input) => service.getLane(...input))
  // spec: CNTR-019.S6 — the pages name a champion, never an address.
  handleData('openLanePage', counterInputs.lanePage, async (service, championId) => shell.openExternal(await service.lanePageOf(championId)))

  // spec: CNTR-014 — the pages name a champion and a role, never an address.
  handleData('openGuide', counterInputs.guide, async (service, ...input) => shell.openExternal(await service.guideOf(...input)))
  handleData('copyGuide', counterInputs.guide, async (service, ...input) => clipboard.writeText(await service.guideOf(...input)))
  // spec: ACC-016 — the pages name an account or a team, never an address. The log does not say which.
  const openPage = async (address: string) => {
    await shell.openExternal(address)
    logStep('app', 'opened')
  }
  handleData('openLink', linkInputs.openLink, async (service, id, site) => openPage(linkOf(site, await service.linkAccount(id))))
  handleData('copyLinks', linkInputs.account, async (service, id) => clipboard.writeText(allLinks(await service.linkAccount(id))))
  handleData('openTeamLinks', teamInputs.team, async (service, id) => openPage(await service.teamSearchOf(id)))
  handleData('setMark', counterInputs.setMark, (service, ...input) => service.setMark(...input))
  handleData('saveMatchupNote', counterInputs.saveMatchupNote, (service, ...input) => service.saveMatchupNote(...input))
  handleData('getTeams', teamInputs.getTeams, (service, ...input) => service.getTeams(...input))
  handleData('saveTeam', teamInputs.saveTeam, (service, ...input) => service.saveTeam(...input))
  handleData('removeTeam', teamInputs.team, (service, ...input) => service.removeTeam(...input))
  handleData('showing', teamInputs.showing, (service, ...input) => service.showing(...input))
  handleData('renewTeam', teamInputs.team, (service, ...input) => service.renewTeam(...input))
  handleData('loadSeason', teamInputs.team, (service, ...input) => service.loadSeason(...input))
  handleData('setPlayerRole', teamInputs.setPlayerRole, (service, ...input) => service.setPlayerRole(...input))
  handleData('correctRiotId', teamInputs.correctRiotId, (service, ...input) => service.correctRiotId(...input))
  handleData('getTeamChoices', teamInputs.getTeamChoices, (service) => service.getTeamChoices())
  handleData('getAnalysis', teamInputs.getAnalysis, (service, ...input) => service.getAnalysis(...input))
  handleData('getTournamentStats', tournamentInputs.ofTeams, (service, teamIds) => service.getTournamentStats(teamIds))
  handleData('getMatchGames', tournamentInputs.ofMatch, (service, ...input) => service.getMatchGames(...input))
  handleData('loadTournamentMinutes', tournamentInputs.ofTeams, (service, teamIds) => service.loadTournamentMinutes(teamIds))
  handleData('stopTournamentMinutes', tournamentInputs.ofTeams, (service, teamIds) => service.stopTournamentMinutes(teamIds))
  handleData('getEntryNews', entryInputs.entry, (service, ...input) => service.getEntryNews(...input))
  handleData('readEntryNews', entryInputs.entry, (service, ...input) => service.readEntryNews(...input))
  handleData('getOvertaken', entryInputs.page, (service, ...input) => service.getOvertaken(...input))
  handleData('readOvertaken', entryInputs.page, (service, ...input) => service.readOvertaken(...input))
  handleData('getDeleted', entryInputs.kind, (service, ...input) => service.getDeleted(...input))
  handleData('bringBackEntry', entryInputs.entry, (service, ...input) => service.bringBackEntry(...input))
  handleData('getSharedPool', entryInputs.player, (service, ...input) => service.getSharedPool(...input))
  handleData('getFixtures', fixtureInputs.getFixtures, (service) => service.getFixtures())
  handleData('saveFixture', fixtureInputs.saveFixture, (service, ...input) => service.saveFixture(...input))
  handleData('getWriter', fixtureInputs.fixture, (service, ...input) => service.getWriter(...input))
  handleData('writeMatch', fixtureInputs.fixture, (service, ...input) => service.writeMatch(...input))
  handleData('getLive', fixtureInputs.getLive, (service) => service.getLive())
  handleData('setLive', fixtureInputs.setLive, (service, ...input) => service.setLive(...input))
  handleData('removeFixture', fixtureInputs.fixture, (service, ...input) => service.removeFixture(...input))
  handleData('setFixtureLineup', fixtureInputs.setFixtureLineup, (service, ...input) => service.setFixtureLineup(...input))
  handleData('addGame', fixtureInputs.fixture, (service, ...input) => service.addGame(...input))
  handleData('removeGame', fixtureInputs.game, (service, ...input) => service.removeGame(...input))
  handleData('saveGame', fixtureInputs.saveGame, (service, ...input) => service.saveGame(...input))
  handleData('getTeamOfPage', leagueInputs.getTeamOfPage, (service, page) => service.getTeamOfPage(page))
  handleData('previewMatchPage', leagueInputs.previewMatchPage, (service, ...input) => service.previewMatchPage(...input))
  handleData('saveMatchPage', leagueInputs.saveMatchPage, (service, entry) => service.saveMatchPage(entry))
  handleData('followMatchPage', leagueInputs.followMatchPage, (service, ...input) => service.followMatchPage(...input))
  handleData('getPageNews', fixtureInputs.fixture, (service, ...input) => service.getPageNews(...input))
  handleData('answerPage', leagueInputs.answerPage, (service, ...input) => service.answerPage(...input))
  handleData('getLeagueStatus', nothing, (service) => service.getLeagueStatus())
  handleData('lookAtLeague', nothing, (service) => service.lookAtLeague())
  handleData('getSquad', teamInputs.getSquad, (service, ...input) => service.getSquad(...input))
  handleData('getResults', fixtureInputs.fixture, (service, ...input) => service.getResults(...input))
  handleData('lookNow', fixtureInputs.fixture, (service, ...input) => service.lookNow(...input))
  handleData('getDraft', fixtureInputs.getDraft, (service, ...input) => service.getDraft(...input))
  handleData('getPreparation', preparationInputs.getPreparation, (service, ...input) => service.getPreparation(...input))
  handleData('getPreparationNotes', preparationInputs.getPreparationNotes, (service, ...input) => service.getPreparationNotes(...input))
  handleData('savePreparationNotes', preparationInputs.savePreparationNotes, (service, ...input) => service.savePreparationNotes(...input))
  handleData('getSynergyPairs', synergyInputs.getSynergyPairs, (service, ...input) => service.getSynergyPairs(...input))
  handleData('getStrong', synergyInputs.getStrong, (service, query) => service.getStrong(query))
  handleData('getSynergyAnswers', synergyInputs.getSynergyAnswers, (service, ...input) => service.getSynergyAnswers(...input))
  handleData('getSynergyRules', nothing, (service) => service.getSynergyRules())
  handleData('saveRule', synergyInputs.saveRule, (service, ...input) => service.saveRule(...input))
  handleData('removeRule', synergyInputs.removeRule, (service, ...input) => service.removeRule(...input))
  handleData('restoreRules', nothing, (service) => service.restoreRules())
  handleData('setCheck', synergyInputs.setCheck, (service, ...input) => service.setCheck(...input))
  handleData('getDuos', synergyInputs.getDuos, (service, ...input) => service.getDuos(...input))
  handleData('getLabels', nothing, (service) => service.getLabels())
  handleData('setLabel', labelInputs.setLabel, (service, ...input) => service.setLabel(...input))
  handleData('resetLabels', nothing, (service) => service.resetLabels())
  handleData('saveOwnLabel', labelInputs.saveOwnLabel, (service, ...input) => service.saveOwnLabel(...input))
  handleData('deleteOwnLabel', labelInputs.deleteOwnLabel, (service, ...input) => service.deleteOwnLabel(...input))
  // spec: ASK — the pages name a team; the prompt goes to the clipboard here, and nowhere else.
  handleData('getAsk', askInputs.getAsk, (service, ...input) => service.getAsk(...input))
  handleData('setAsk', askInputs.setAsk, (service, ...input) => service.setAsk(...input))
  handleData('getPrompt', askInputs.prompt, (service, ...input) => service.getPrompt(...input))
  handleData('copyPrompt', askInputs.prompt, async (service, ...input) => {
    const text = await service.getPrompt(...input)
    if (text === null) return null
    clipboard.writeText(text)
    service.promptCopied(text.length)
    return text.length
  })
  handleData('readAnswer', askInputs.readAnswer, (service, ...input) => service.readAnswer(...input))
  handleData('askOwnAi', askInputs.askOwnAi, (service, ...input) => service.askOwnAi(...input))
  handleData('cancelOwnAi', askInputs.cancelOwnAi, (service, ...input) => service.cancelOwnAi(...input))
  handleData('getChats', nothing, (service) => service.getChats())
  handleData('getChat', chatInputs.chat, (service, ...input) => service.getChat(...input))
  handleData('getChatChoices', nothing, (service) => service.getChatChoices())
  handleData('getChatText', chatInputs.getChatText, (service, ...input) => service.getChatText(...input))
  handleData('copyChatText', chatInputs.newChat, async (service, ...input) => {
    const text = await service.newChatText(...input)
    if (text === null) return null
    clipboard.writeText(text)
    service.promptCopied(text.length)
    return text.length
  })
  handleData('startChat', chatInputs.newChat, (service, ...input) => service.startChat(...input))
  handleData('askInChat', chatInputs.askInChat, (service, ...input) => service.askInChat(...input))
  handleData('tryChatAgain', chatInputs.chat, (service, ...input) => service.tryChatAgain(...input))
  handleData('takeBack', chatInputs.chat, (service, ...input) => service.takeBack(...input))
  handleData('removeChat', chatInputs.chat, (service, ...input) => service.removeChat(...input))
  handleData('restoreChat', chatInputs.chat, (service, ...input) => service.restoreChat(...input))

  // spec: ASK-016, SET-035
  handleData('rateAnswer', feedbackInputs.rateAnswer, (service, ...input) => service.rateAnswer(...input))
  handleData('getDeveloper', nothing, (service) => service.getDeveloper())
  handleData('savePromptDraft', feedbackInputs.savePromptDraft, (service, ...input) => service.savePromptDraft(...input))
  handleData('publishPrompt', feedbackInputs.publishPrompt, (service, ...input) => service.publishPrompt(...input))
  handleData('copyFeedback', nothing, async (service) => clipboard.writeText(await service.feedbackText()))
  handleData('saveFeedback', nothing, async (service) => {
    if (choosingPlace) return null
    choosingPlace = true
    try {
      const day = new Date().toISOString().slice(0, 10)
      const { canceled, filePath } = await dialog.showSaveDialog(window!, { defaultPath: join(app.getPath('documents'), `AI feedback ${day}.json`), filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['dontAddToRecent'] })
      if (canceled || !filePath) return null
      await writeFile(filePath, await service.feedbackText(), 'utf8')
      return 'saved'
    } catch (error) {
      logError('storage', error)
      return 'failed'
    } finally {
      choosingPlace = false
    }
  })
  // spec: ASK-007 — the key comes in here and never goes out again.
  handleData('isFriend', nothing, (service) => service.isFriend(testFriends))
  handle('getOwnAi', nothing, () => ai.getOwnAi())
  handle('saveOwnAi', ownAiInputs.saveOwnAi, (...input) => ai.saveOwnAi(...input))
  handle('chooseModel', ownAiInputs.chooseModel, (...input) => ai.chooseModel(...input))
  handle('removeOwnAi', nothing, () => ai.removeOwnAi())
  handleData('removeAnalysis', askInputs.analysis, (service, ...input) => service.removeAnalysis(...input))
  handleData('restoreAnalysis', askInputs.analysis, (service, ...input) => service.restoreAnalysis(...input))
  const game = z.string().min(1).max(60)
  handleData('getGame', z.tuple([game, profileInputs.of]), (service, ...input) => service.getGame(...input))
  handleData('getMinutes', z.tuple([game]), (service, ...input) => service.getMinutes(...input))
  handleData('loadMinutes', z.tuple([game]), (service, ...input) => service.loadMinutes(...input))
  handleData('getReality', nothing, (service) => service.getReality())
  handleData('workOutReality', nothing, (service) => service.workOutReality())
  handleData('addAccount', z.tuple([text, z.enum(REGION_IDS)]), (service, ...input) => service.addAccount(...input))
  handleData('reconnectAccount', z.tuple([id, text]), (service, ...input) => service.reconnectAccount(...input))
  handleData('removeAccount', z.tuple([id]), (service, ...input) => service.removeAccount(...input))
  handleData('moveAccount', z.tuple([id, z.number().int().nonnegative()]), (service, ...input) => service.moveAccount(...input))
  handleData('selectAccounts', z.tuple([z.array(id)]), (service, ...input) => service.selectAccounts(...input))
  handleData('update', nothing, (service) => service.update())

  openKnown()
  createWindow()
  updates.start()
}

// spec: SET-007
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (!window) return
    if (window.isMinimized()) window.restore()
    window.show()
    window.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      logCrash('app', error)
      dialog.showErrorBox(app.getName(), String(error))
      app.exit(1)
    })
} else {
  app.quit()
}
