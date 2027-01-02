// The chats with the own AI, SCR-ai. Nothing is sent but a whole chat to the own AI, on a click. spec: ASK-009 to ASK-015
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { chatText, firstMessage, inGame, type ChatData, type GameData, type ProfileData, type Whose } from '../core/aiData'
import { hideNames } from '../core/ask'
import { CHAT_LIMITS, type ChatAbout, type ChatChoices, type ChatList, type ChatMessage, type ChatNow, type ChatPage, type ChatRow, type ChatSubject, type ChatText, type Tokens } from '../core/chat'
import { opponentOf, type GameDetail } from '../core/game'
import { LOOK_UP_RULE, lookedUp, splitAnswer, wantedIn } from '../core/lookUps'
import { FEEDBACK_LIMITS, type Feedback } from '../core/feedback'
import type { PromptVersion } from '../core/prompts'
import { rankValue } from '../core/rank'
import type { ProfileChoice, Rank } from '../core/types'
import type { StoredChat, StoredMessage, WholeChat } from '../data/chats'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { Turn } from '../sources/ownAi'
import { failureOf, type AiStore } from './aiStore'
import { PATIENCE } from './ask'
import { isPair, type AskData, type Sides, type Somebody } from './askData'
import { chatAbout } from './inputs'
import { logError, logStep } from './log'
import { createLookUps } from './lookUps'
import type { RatedAnswer } from './feedback'
import { promptOf } from './prompts'
import type { Service } from './service'
import type { StrengthService } from './strengths'

interface Parts {
  store: Store
  data: AskData
  service: Pick<Service, 'getOverview' | 'getChampion' | 'getChampions' | 'getGame' | 'getMinutes' | 'getProfile' | 'getState'>
  strengths: Pick<StrengthService, 'getStrengths'>
  /** The own AI of the player. */
  ai: Pick<AiStore, 'connected'>
  clock: Clock
  /** The screens have something new to show. */
  changed(): void
  /** So long an answer is waited for, in milliseconds. */
  patience?: number
}

/** So many champions of each player are in the text about a team or a match. */
const MOST_PLAYED = 5
/** So many games of a profile are listed. */
const LAST_GAMES = 10
/** So many texts that were shown are known. Only one of them is sent. */
const KNOWN_TEXTS = 20

const name = z.string().nullable()
const storedSubject = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('nothing') }),
  z.object({ kind: z.literal('profile'), name }),
  z.object({ kind: z.literal('game'), name, champion: z.string(), enemy: name, score: z.string(), win: z.boolean().nullable().optional(), startedAt: z.number().optional() }),
  z.object({ kind: z.literal('team'), name: z.string(), own: z.boolean() }),
  z.object({ kind: z.literal('match'), name: z.string(), date: name }),
])
/** What cannot be read is about nothing, and the chat can still be read. */
function readAs<T>(form: z.ZodType<T>, text: string, otherwise: T): T {
  try {
    return form.safeParse(JSON.parse(text)).data ?? otherwise
  } catch {
    return otherwise
  }
}
const subjectOf = ({ subject }: Pick<StoredChat, 'subject'>): ChatSubject => readAs<ChatSubject>(storedSubject, subject, { kind: 'nothing' })
const aboutOf = ({ about }: Pick<StoredChat, 'about'>): ChatAbout => readAs<ChatAbout>(chatAbout, about, { kind: 'nothing' })

function toMessage({ id, whose, text, createdAt, model, isCut }: StoredMessage, i: number, all: StoredMessage[], rated: Map<string, Feedback>): ChatMessage {
  const given = { id, whose, text, at: createdAt, model, isCut, next: [], lookUps: [], feedback: rated.get(id) ?? null }
  if (whose === 'ai') return { ...given, text: splitAnswer(text).text, next: splitAnswer(text).next }
  return whose === 'app' ? { ...given, lookUps: splitAnswer(all[i - 1]?.text ?? '').lookUps } : given
}
function tokensOf(messages: StoredMessage[]): Tokens | null {
  const known = messages.filter(({ sent, received }) => sent !== null && received !== null)
  const sum = (key: 'sent' | 'received') => known.reduce((total, message) => total + message[key]!, 0)
  return known.length > 0 ? { sent: sum('sent'), received: sum('received') } : null
}

interface Found<Data = ChatData | null> {
  data: Data
  subject: ChatSubject
}
type Missing = Extract<ChatText, { kind: 'missing' }>

export function createChats({ store, data, service, strengths, ai, clock, changed, patience = PATIENCE }: Parts) {
  /** Deleted while the app runs, so that the page can bring one back. */
  const removed = new Map<string, WholeChat>()
  /** By their text. */
  const texts = new Map<string, { about: ChatAbout; subject: ChatSubject; copied: string; prompt: PromptVersion }>()
  /** What the own AI does, by chat. */
  const running = new Map<string, { now: Exclude<ChatNow, { kind: 'open' }>; stop: AbortController; done: Promise<void> }>()
  /** Chats with a question on its way into them. */
  const asking = new Set<string>()

  /** Null for the own accounts, also when they were opened as a player of a team. */
  async function playerOf(of: ProfileChoice | null) {
    if (!of) return null
    const found = await service.getProfile(of.player)
    return found && !found.me ? found : null
  }

  async function profile({ filters, of }: Extract<ChatAbout, { kind: 'profile' }>): Promise<Found<ProfileData> | Missing> {
    const chosen = of && (await service.getProfile(of.player))
    if (of && !chosen) return { kind: 'missing', reason: 'gone' }
    const page = await service.getOverview(filters, LAST_GAMES, of)
    if (page.kind === 'empty') return { kind: 'missing', reason: 'noGames' }
    const accounts = chosen ? chosen.accounts.filter(({ id }) => !of!.off.includes(id)) : (await service.getState()).accounts.filter(({ selected }) => selected)
    // One of another season is none of today.
    const ranks = accounts.flatMap(({ ranks: { solo } }) => (solo && solo.year === undefined ? [solo] : []))
    const rank = ranks.reduce<Rank | null>((best, each) => (best && rankValue(best) >= rankValue(each) ? best : each), null)
    const compared = await strengths.getStrengths(filters, of)
    const other = await playerOf(of)
    return {
      subject: { kind: 'profile', name: other?.name ?? null },
      data: {
        ...{ kind: 'profile', whose: other ? 'player' : 'me', period: filters.period, queue: filters.queue, rank },
        ...{ games: page.wins + page.losses, wins: page.wins, roles: page.roles, champions: page.mostPlayed, recent: page.recent },
        strengths: compared.kind === 'numbers' ? { role: compared.role, games: compared.games, measures: compared.measures } : null,
      },
    }
  }

  const howItEnded = ({ outcome, won, startedAt }: GameDetail, { side }: GameDetail['players'][number]) => ({ win: outcome === 'finished' && won !== null ? won === side : null, startedAt })

  async function game({ id, of }: Extract<ChatAbout, { kind: 'game' }>): Promise<Found<GameData> | Missing> {
    const found = await service.getGame(id, of)
    const me = found?.players.find(({ number }) => number === found.me)
    if (!found || !me) return { kind: 'missing', reason: 'gone' }
    const other = await playerOf(of)
    const enemy = opponentOf(found, me)
    const { kills, deaths, assists } = me.numbers
    return {
      subject: { kind: 'game', name: other?.name ?? null, champion: me.champion.name, enemy: enemy?.champion.name ?? null, score: [kills, deaths, assists].join('/'), ...howItEnded(found, me) },
      data: { kind: 'game', whose: other ? 'player' : 'me', game: found, minutes: await service.getMinutes(id), more: await store.details.more(id, (error) => logError('data', error)) },
    }
  }

  async function team({ team: id, lineup }: Extract<ChatAbout, { kind: 'team' }>): Promise<Found | Missing> {
    const stored = (await store.teams.list()).find((each) => each.id === id)
    if (!stored) return { kind: 'missing', reason: 'gone' }
    const shown = await data.sideOf(stored, lineup)
    const lanes = await data.lanesOf(shown, MOST_PLAYED)
    if (lanes.every((lane) => lane === null)) return { kind: 'missing', reason: 'noGames' }
    const own = stored.kind === 'own'
    const side = own ? 'us' : 'them'
    return {
      subject: { kind: 'team', name: stored.name, own },
      data: { kind: 'team', side, data: { match: null, teams: { us: [], them: [], [side]: lanes }, unwanted: own ? await data.unwantedOf(shown) : null } },
    }
  }

  async function match({ team: id, fixture, lineup }: Extract<ChatAbout, { kind: 'match' }>): Promise<Found | Missing> {
    const sides = await data.sidesOf(id, lineup)
    if (!sides.them) return { kind: 'missing', reason: 'gone' }
    if (!isPair(sides)) return { kind: 'missing', reason: 'noTeam' }
    const all = await data.promptData(sides, MOST_PLAYED, fixture ?? undefined)
    if ([...all.teams.us, ...all.teams.them].every((lane) => lane === null)) return { kind: 'missing', reason: 'noGames' }
    const found = await data.matchAt(sides.them.team, fixture ?? undefined)
    return { subject: { kind: 'match', name: sides.them.team.name, date: found?.fixture.date ?? null }, data: { kind: 'match', data: all } }
  }

  const dataOf = <Data>(found: Found<Data> | Missing) => ('reason' in found ? null : found.data)
  const lookUp = createLookUps({ data, service, strengths, whoseOf: async (of) => ((await playerOf(of)) ? 'player' : 'me'), game: async (about) => dataOf(await game(about)), profile: async (about) => dataOf(await profile(about)) })

  function find(about: ChatAbout): Promise<Found | Missing> {
    switch (about.kind) {
      case 'nothing':
        return Promise.resolve({ data: null, subject: { kind: 'nothing' } })
      case 'profile':
        return profile(about)
      case 'game':
        return game(about)
      case 'team':
        return team(about)
      case 'match':
        return match(about)
    }
  }

  /** What takes every known name out of a text about this. spec: ASK-009.S7, ASK-010.S5 */
  async function cleaner(about: ChatAbout): Promise<(text: string) => string> {
    const ofTeam = about.kind === 'team' || about.kind === 'match'
    const sides: Sides = ofTeam ? await data.sidesOf(about.team, about.lineup) : { teams: await store.teams.list(), us: null, them: null }
    const names = await data.knownNames(sides, ofTeam ? [] : await people(about, sides))
    const keep = await data.keptWords()
    return (text) => hideNames(text, names, keep)
  }

  /** Who is called otherwise here than by their place in a team. */
  async function people(about: ChatAbout, { teams }: Sides): Promise<Somebody[]> {
    const mine = (await store.allAccounts()).filter(({ own }) => own).map(({ name, tag }) => ({ name, tag, instead: 'me' }))
    const entered = teams.flatMap(({ players }) => players.filter(({ me }) => me).map(({ name }) => ({ name, instead: 'me' })))
    const of = 'of' in about ? about.of : null
    const other = await playerOf(of)
    const theirs = other ? [{ name: other.name, instead: 'the player' }, ...other.accounts.map(({ name, tag }) => ({ name, tag, instead: 'the player' }))] : []
    const found = about.kind === 'game' ? await service.getGame(about.id, of) : null
    return [...mine, ...entered, ...theirs, ...(found ? othersIn(found, of ? 'player' : 'me') : [])]
  }
  /** As they were called in that game, the one it is about as well: it may have been another name then. */
  function othersIn({ players, me }: GameDetail, whose: Whose): Somebody[] {
    const side = players.find(({ number }) => number === me)?.side
    return players.flatMap(({ name, number, side: on, role }) => {
      if (!name) return []
      return [{ name, instead: number !== me ? inGame(whose, on === side, role) : whose === 'me' ? 'me' : 'the player' }]
    })
  }

  /** As it is sent: without names, and not longer than allowed. */
  const cleaned = async (about: ChatAbout, question: string) => (await cleaner(about))(question.trim().slice(0, CHAT_LIMITS.question))

  const stored = (chatId: string, number: number, whose: StoredMessage['whose'], text: string): StoredMessage => {
    const at = clock.now()
    return { id: randomUUID(), updatedAt: at, createdAt: at, chatId, number, whose, text, model: null, sent: null, received: null, isCut: false }
  }

  /** Everything so far, unchanged, so that what was sent before costs less. spec: ASK-009.S3 */
  const turnsOf = ({ chat, messages }: WholeChat): Turn[] =>
    messages.map(({ whose, text }, i) => ({ role: whose === 'ai' ? 'assistant' : 'user', content: i === 0 ? firstMessage(chat.text, text) : text }))

  /** The last question, or what was looked up for it, has no answer yet. */
  const isOpen = ({ messages }: WholeChat) => messages.length > 0 && messages.at(-1)!.whose !== 'ai'
  const lastQuestion = ({ messages }: WholeChat) => messages.findLastIndex(({ whose }) => whose === 'player')

  /** spec: ASK-014 */
  async function look(about: ChatAbout, lookUps: ReturnType<typeof splitAnswer>['lookUps'], isLast: boolean): Promise<string> {
    const clear = await cleaner(about)
    const found = []
    for (const each of lookUps) found.push({ lookUp: each, text: each && (await lookUp(about, each, clear)) })
    logStep('ask', 'lookedUp', { found: found.filter(({ text }) => text).length })
    return lookedUp(found, isLast)
  }

  /** Sends the chat up to its last question. How it goes stands in `getChat`, so the page can be left meanwhile. */
  async function send(id: string): Promise<boolean> {
    const own = ai.connected()
    const whole = await store.chats.get(id)
    if (!own || !whole || !isOpen(whole) || running.get(id)?.now.kind === 'writing') return false
    const { chat } = whole
    const about = aboutOf(chat)
    const stop = new AbortController()
    let late = AbortSignal.timeout(patience)
    const answered = async (): Promise<ChatNow | null> => {
      let messages = whole.messages
      // After a fault or a closed app it goes on where it was. spec: ASK-014.S6
      let round = messages.slice(lastQuestion(whole)).filter(({ whose }) => whose === 'app').length
      try {
        for (;;) {
          const turns = turnsOf({ chat, messages })
          logStep('ask', 'sent', { length: turns.reduce((sum, { content }) => sum + content.length, 0) })
          const { text, isCut, tokens } = await own.chat(turns, AbortSignal.any([stop.signal, late]))
          logStep('ask', 'read', { length: text.length })
          const answer: StoredMessage = { ...stored(id, messages.length + 1, 'ai', text), model: own.model, isCut, sent: tokens?.sent ?? null, received: tokens?.received ?? null }
          const { lookUps } = splitAnswer(text)
          const isLast = lookUps.length === 0 || round >= LOOK_UP_RULE.rounds || about.kind === 'nothing'
          const more = isLast ? [] : [stored(id, messages.length + 2, 'app', await look(about, lookUps, ++round === LOOK_UP_RULE.rounds))]
          // Taken back or deleted meanwhile: there is no place for it any more.
          if (stop.signal.aborted) return null
          await store.chats.addMessages([answer, ...more])
          if (isLast) return null
          messages = [...messages, answer, ...more]
          late = AbortSignal.timeout(patience)
          changed()
        }
      } catch (error) {
        return stop.signal.aborted ? null : failureOf(error, own.model, late.aborted)
      }
    }
    const done = answered().then((next) => {
      if (stop.signal.aborted) return
      if (next && next.kind !== 'open') running.set(id, { ...mine, now: next })
      else running.delete(id)
      changed()
    })
    const mine = { now: { kind: 'writing' as const, model: own.model, since: clock.now() }, stop, done }
    running.set(id, mine)
    changed()
    return true
  }

  /** What a chat is about. A chat of before CR-0111 does not know how its game ended. spec: ASK-012.S1 */
  async function ofGame(chat: Pick<StoredChat, 'about' | 'subject'>): Promise<Pick<ChatRow, 'about' | 'subject' | 'game'>> {
    const [about, subject] = [aboutOf(chat), subjectOf(chat)]
    if (about.kind !== 'game' || subject.kind !== 'game') return { about, subject, game: null }
    const found = subject.startedAt === undefined ? await service.getGame(about.id, about.of) : null
    const me = found?.players.find(({ number }) => number === found.me)
    return { about, subject: found && me ? { ...subject, ...howItEnded(found, me) } : subject, game: about.id }
  }

  function forget(id: string) {
    running.get(id)?.stop.abort()
    running.delete(id)
  }

  return {
    /** spec: ASK-012 */
    async getChats(): Promise<ChatList> {
      const chats = await Promise.all((await store.chats.list()).map(async (chat) => ({ id: chat.id, title: chat.title, ...(await ofGame(chat)), at: chat.askedAt, isWriting: running.get(chat.id)?.now.kind === 'writing' })))
      return { model: ai.connected()?.model ?? null, chats }
    },

    /** Null: it is not there any more. */
    async getChat(id: string): Promise<ChatPage | null> {
      const whole = await store.chats.get(id)
      if (!whole) return null
      const { chat, messages } = whole
      const now = running.get(id)?.now ?? null
      const rated = await store.feedback.of(messages.map((message) => message.id))
      return {
        ...{ id, title: messages[0]?.text ?? '', ...(await ofGame(chat)), at: chat.askedAt, isWriting: now?.kind === 'writing' },
        ...{ text: chat.text, messages: messages.map((each, i) => toMessage(each, i, messages, rated)), tokens: tokensOf(messages) },
        now: isOpen(whole) ? (now ?? { kind: 'open' }) : null,
      }
    },

    async getChatChoices(): Promise<ChatChoices> {
      const { recent } = await service.getOverview({ period: 'all', queue: null, role: null }, CHAT_LIMITS.games)
      const teams = (await store.teams.list()).map(({ id, name, kind }) => ({ id, name, own: kind === 'own' }))
      return {
        games: recent.map(({ id, champion, opponent, win, kills, deaths, assists, startedAt }) => ({ id, champion, enemy: opponent, win, score: [kills, deaths, assists].join('/'), startedAt })),
        teams: teams.sort((a, b) => Number(b.own) - Number(a.own)),
      }
    },

    /** What would stand before the first question. spec: ASK-010 */
    async getChatText(about: ChatAbout, german: boolean): Promise<ChatText> {
      const found = await find(about)
      if ('reason' in found) return found
      const clear = await cleaner(about)
      const patch = await data.patchNow([])
      const prompt = await promptOf(store, about.kind)
      const written = (lookUps: boolean) => chatText(found.data, { patch, german, lookUps, prompt: prompt.text }, clear).slice(0, CHAT_LIMITS.text)
      const copied = written(false)
      const text = ai.connected() ? written(true) : copied
      texts.delete(text)
      texts.set(text, { about, subject: found.subject, copied, prompt: prompt.version })
      for (const oldest of [...texts.keys()].slice(0, -KNOWN_TEXTS)) texts.delete(oldest)
      return { kind: 'text', text, subject: found.subject }
    },

    /** What a new chat would send, for the clipboard, without look-ups. Null: this text was not shown. spec: ASK-013.S2 */
    async newChatText(text: string, question: string): Promise<string | null> {
      const shown = texts.get(text)
      return shown ? firstMessage(shown.copied, await cleaned(shown.about, question)) : null
    },

    /** Begins a chat with a text that `getChatText` gave, as it is. Returns its ID. spec: ASK-009, ASK-010.S6 */
    async startChat(text: string, question: string): Promise<string | null> {
      const shown = texts.get(text)
      if (!shown || !ai.connected()) return null
      const first = await cleaned(shown.about, question)
      if (first === '') return null
      const id = randomUUID()
      const at = clock.now()
      const chat = { id, updatedAt: at, createdAt: at, askedAt: at, about: JSON.stringify(shown.about), subject: JSON.stringify(shown.subject), text, prompt: shown.prompt }
      await store.chats.add({ chat, messages: [stored(id, 1, 'player', first)] })
      await send(id)
      return id
    },

    /** The next question. False: it was not sent, because the last one has no answer yet. */
    async askInChat(id: string, question: string): Promise<boolean> {
      if (asking.has(id)) return false
      asking.add(id)
      try {
        const whole = await store.chats.get(id)
        if (!whole || isOpen(whole) || !ai.connected()) return false
        const next = await cleaned(aboutOf(whole.chat), question)
        if (next === '') return false
        await store.chats.addMessages([stored(id, whole.messages.length + 1, 'player', next)])
        return await send(id)
      } finally {
        asking.delete(id)
      }
    },

    /** spec: ASK-009.S4 */
    async tryChatAgain(id: string): Promise<void> {
      await send(id)
    },

    /**
     * Stops waiting and takes the last question out of the chat, for the field. `isGone`: it was the only one, and the chat
     * went with it. spec: ASK-009.S1
     */
    async takeBack(id: string): Promise<{ question: string; isGone: boolean } | null> {
      const whole = await store.chats.get(id)
      if (!whole || !isOpen(whole)) return null
      forget(id)
      const at = lastQuestion(whole)
      const last = whole.messages[at]!
      const isGone = at === 0
      if (isGone) await store.chats.remove(id)
      else await store.chats.removeFrom(id, last.number)
      changed()
      return { question: last.text, isGone }
    },

    /** What a rating keeps of an answer. Null: it is in no chat. spec: ASK-016.S4 */
    async answerInChat(id: string): Promise<RatedAnswer | null> {
      const whole = await store.chats.ofMessage(id)
      const at = whole?.messages.findIndex((message) => message.id === id && message.whose === 'ai') ?? -1
      if (!whole || at < 0) return null
      const { chat, messages } = whole
      const about = aboutOf(chat)
      // From its question on.
      const since = messages.slice(0, at).findLastIndex(({ whose }) => whose === 'player')
      const lookUps = messages.slice(since + 1, at + 1).flatMap(({ whose, text }) => (whose === 'ai' ? wantedIn(text) : []))
      return { kind: about.kind, version: chat.prompt ?? 'old', model: messages[at]!.model, lookUps: [...new Set(lookUps)].slice(0, FEEDBACK_LIMITS.lookUps), clear: await cleaner(about) }
    },

    /** spec: ASK-012.S3 */
    async removeChat(id: string): Promise<void> {
      forget(id)
      const whole = await store.chats.remove(id)
      if (whole) removed.set(id, whole)
    },

    async restoreChat(id: string): Promise<void> {
      const whole = removed.get(id)
      if (!whole) return
      removed.delete(id)
      await store.chats.add(whole)
    },

    /** Whether an answer would be lost if the data was closed now. spec: ASK-009.S6 */
    isChatWriting: (): boolean => [...running.values()].some(({ now }) => now.kind === 'writing'),

    /** Before the data file is closed. The questions stay. */
    async stopChats(): Promise<void> {
      const all = [...running.values()]
      running.clear()
      for (const { stop } of all) stop.abort()
      await Promise.allSettled(all.map(({ done }) => done))
    },
  }
}

export type ChatService = Omit<ReturnType<typeof createChats>, 'isChatWriting' | 'stopChats' | 'answerInChat'>
