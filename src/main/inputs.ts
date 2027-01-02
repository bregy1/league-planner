// What the screens may send, checked before it reaches the core.
import { SITES } from '../core/links'
import { z } from 'zod'
import { LIVE_SITES } from '../core/live'
import { QUESTIONS } from '../core/draft'
import { BACK_KINDS, ENTRY_PAGES, type EntryPage } from '../core/entry'
import { FIXTURE_LEAGUES } from '../core/fixture'
import { ANSWER_LENGTH, NOTES_LENGTH, TOGETHER } from '../core/preparation'
import { QUEUES, ROLES } from '../core/match'
import { ASK_LIMITS } from '../core/ask'
import { CHAT_LIMITS } from '../core/chat'
import { FEEDBACK_LIMITS } from '../core/feedback'
import { PROMPT_KINDS, PROMPT_LENGTH } from '../core/prompts'
import { AI_LIMITS } from '../core/ownAi'
import { PAGE_PARTS } from '../core/leagueMatch'
import { REGION_IDS } from '../core/regions'
import { DUO_QUEUES, LANE_IDS, type LaneId } from '../core/synergy'
import { TEAM_KINDS } from '../core/team'
import { TEAM_CHECKS } from '../core/teamCheck'
import { ADDED_STATUSES, GOAL, MARKS, MATCHUP_NOTE_LENGTH, NOTE_LENGTH, PERIODS, POOL_STATUSES, PUBLIC_SOURCES, RESULTS } from '../core/types'
import { startsAtForm, teamPagesForm } from '../data/leagues'

const championId = z.number().int().positive()

/** spec: POOL-004, POOL-005, POOL-007.S5, POOL-011 */
export const poolInputs = {
  rateChampion: z.tuple([championId, z.number().int().min(1).max(5).nullable()]),
  setPoolStatus: z.tuple([championId, z.enum(POOL_STATUSES).nullable()]),
  addToPool: z.tuple([championId, z.enum(ADDED_STATUSES), z.enum(ROLES)]),
  /** spec: POOL-014.S6 */
  getGaps: z.tuple([z.enum(ROLES).nullable()]),
  savePlan: z.tuple([championId, z.number().int().min(GOAL.least).max(GOAL.most), z.string().max(NOTE_LENGTH)]),
}

/** spec: CNTR-005 to CNTR-010, CNTR-013, CNTR-014, CNTR-019 */
export const counterInputs = {
  getCounterPick: z.tuple([z.enum(ROLES).nullable(), championId.nullable(), z.enum(RESULTS)]),

  loadEnemy: z.tuple([championId, z.enum(ROLES)]),
  lane: z.tuple([championId, z.enum(ROLES)]),
  lanePage: z.tuple([championId]),
  /** spec: CNTR-017.S2 — one pick for a lane at most. */
  getBlindPick: z.tuple([
    z.enum(ROLES).nullable(),
    z
      .array(z.strictObject({ role: z.enum(ROLES), champion: championId }))
      .max(ROLES.length)
      .refine((picks) => new Set(picks.map(({ role }) => role)).size === picks.length),
  ]),
  /** spec: CNTR-018, SYN-012.S6, POOL-016 */
  wantOnPage: z.tuple([
    z
      .discriminatedUnion('kind', [z.strictObject({ kind: z.enum(['lane', 'gaps']), role: z.enum(ROLES) }), z.strictObject({ kind: z.literal('pairs'), lane: z.enum(LANE_IDS as [LaneId, ...LaneId[]]) })])
      .nullable(),
  ]),
  loadChampion: z.tuple([championId]),
  setMark: z.tuple([championId, championId, z.enum(MARKS).nullable()]),
  saveMatchupNote: z.tuple([championId, championId, z.string().max(MATCHUP_NOTE_LENGTH)]),
  openSource: z.tuple([z.enum(PUBLIC_SOURCES)]),
  guide: z.tuple([championId, z.enum(ROLES)]),
}

/** spec: SCOUT-039, SCOUT-041 — a name may be too long here, so that the core can say what is wrong with it. */
const labelId = z.string().min(1).max(100)
export const labelInputs = {
  setLabel: z.tuple([championId, labelId, z.boolean()]),
  saveOwnLabel: z.tuple([labelId.nullable(), z.string().max(1_000), z.string().max(1_000)]),
  deleteOwnLabel: z.tuple([labelId]),
}

/** spec: SYN-002, SYN-004, SYN-005, SYN-007, SYN-008, SYN-012, SYN-013 */
const lane = z.enum(LANE_IDS as [LaneId, ...LaneId[]])
const shownRows = z.number().int().min(1).max(10_000)
const ruleSide = z
  .array(labelId)
  .min(1)
  .max(2)
  .refine((labels) => new Set(labels).size === labels.length)
export const synergyInputs = {
  getSynergyPairs: z.tuple([
    z.strictObject({ lane, champion: championId.nullable(), ours: z.boolean(), worst: z.boolean(), count: shownRows, chosen: z.tuple([championId, championId]).nullable() }),
  ]),
  getStrong: z.tuple([z.strictObject({ lane, patch: z.string().max(20).nullable(), ours: z.boolean() })]),
  getSynergyAnswers: z.tuple([z.strictObject({ lane, theirs: z.tuple([championId, championId]).nullable(), ours: z.boolean(), count: shownRows })]),
  saveRule: z.tuple([labelId.nullable(), ruleSide, ruleSide]),
  removeRule: z.tuple([labelId]),
  setCheck: z.tuple([z.enum(TEAM_CHECKS), z.boolean()]),
  getDuos: z.tuple([z.enum(DUO_QUEUES)]),
}

const id = z.string().max(100)

/** spec: TEAM-001, TEAM-012 */
export const sharingInputs = {
  /** Longer than any code or login, so that the core can say what is wrong with it. */
  code: z.tuple([z.string().max(4_000), z.boolean().optional()]),
  secret: z.tuple([z.string().max(4_000)]),
  whom: z.tuple([z.union([z.strictObject({ player: id }), z.strictObject({ name: z.string().max(1_000) })])]),
  login: z.tuple([z.string().max(64)]),
  /** spec: TEAM-006 */
  forOthers: z.tuple([z.union([z.strictObject({ do: z.literal('load'), ids: z.array(id).max(500) }), z.strictObject({ do: z.enum(['later', 'ask', 'stop']) })])]),
}
/** Longer than anything allowed, so that the core can say what is wrong with it. */
const text = z.string().max(1_000)

const lineup = z.array(id).max(500)
/** spec: ASK-002, ASK-003 — a pasted text may be far too long here, so that the core can say so. */
export const askInputs = {
  getAsk: z.tuple([id, lineup]),
  setAsk: z.tuple([
    z.strictObject({ bans: z.boolean(), firstPicks: z.boolean(), winConditions: z.boolean(), practise: z.boolean() }),
    z.string().max(1_000),
  ]),
  prompt: z.tuple([id, lineup, z.boolean()]),
  readAnswer: z.tuple([id, lineup, z.string().max(20_000_000)]),
  analysis: z.tuple([id]),
  askOwnAi: z.tuple([z.string().max(ASK_LIMITS.pasted)]),
  cancelOwnAi: z.tuple([id]),
}

/** spec: ASK-007 */
export const ownAiInputs = {
  saveOwnAi: z.tuple([
    z.strictObject({ address: z.string().max(AI_LIMITS.address), key: z.string().max(AI_LIMITS.key), model: z.string().max(AI_LIMITS.model).nullable() }),
  ]),
  chooseModel: z.tuple([z.string().max(AI_LIMITS.model)]),
}

/** spec: ACC-016 */
export const linkInputs = {
  account: z.tuple([id]),
  openLink: z.tuple([id, z.enum(SITES)]),
}

/** spec: LIVE-003, LIVE-006 */
const ofGame = z.number().int().nonnegative().max(100)
export const liveInputs = {
  watch: z.tuple([z.boolean()]),
  swap: z.tuple([z.string().max(40), ofGame, ofGame]),
  page: z.tuple([z.enum(LIVE_SITES), z.union([z.strictObject({ player: ofGame }), z.strictObject({ account: id }), z.null()])]),
}

const teamInput = z.object({
  id: id.nullable(),
  kind: z.enum(TEAM_KINDS),
  name: text,
  region: z.enum(REGION_IDS),
  /** spec: IMP-001, IMP-008 */
  pages: teamPagesForm.optional(),
  players: z
    .array(
      z.object({
        id: id.nullable(),
        name: text,
        me: z.boolean(),
        role: z.enum(ROLES).nullable(),
        substitute: z.boolean(),
        captain: z.boolean().optional(),
        riotIds: z.array(text).max(100),
      }),
    )
    .max(100),
})
/** spec: SCOUT-001 to SCOUT-020 */
export const teamInputs = {
  saveTeam: z.tuple([teamInput, teamInput.optional()]),
  getTeams: z.tuple([id.nullable()]),
  team: z.tuple([id]),
  /** spec: SCOUT-008, TEAM-011.S3 — the teams and players whose pages are open, and what several can work on. */
  showing: z.tuple([
    z.array(id).max(100),
    z.array(id).max(100),
    z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('match'), id }), z.strictObject({ kind: z.literal('notes'), team: id })]).nullable(),
  ]),
  setPlayerRole: z.tuple([id, z.enum(ROLES).nullable()]),
  getSquad: z.tuple([id, lineup]),
  correctRiotId: z.tuple([id, text]),
  getTeamChoices: z.tuple([]),
  getAnalysis: z.tuple([z.array(id).min(1).max(2), z.array(id).max(500), z.boolean()]),
}

/** spec: STAT-007, STAT-032 — the period: a single choice, or the seasons ticked by hand. */
export const filters = z.object({
  period: z.union([z.enum(PERIODS), z.array(z.number().int().positive()).min(1).max(20)]),
  queue: z.enum(QUEUES).nullable(),
  role: z.enum(ROLES).nullable(),
})

/** spec: SCOUT-037 */
export const profileInputs = {
  /** Null: the own accounts, as ticked in the sidebar. */
  of: z.strictObject({ player: id, off: z.array(id).max(500) }).nullable(),
  getProfile: z.tuple([id]),
}

/** spec: LOOK */
export const guestInputs = {
  lookUp: z.tuple([text, z.enum(REGION_IDS), z.boolean()]),
  guest: z.tuple([id]),
  addAccount: z.tuple([id, text, z.enum(REGION_IDS)]),
  removeAccount: z.tuple([id, id]),
  /** Kept or not, and the gold at 15 minutes wanted or not. */
  choice: z.tuple([id, z.boolean()]),
}

/** spec: STAT-039 to STAT-044, SCOUT-050 */
export const strengthInputs = {
  ofPage: z.tuple([filters, profileInputs.of]),
  getTeamStrengths: z.tuple([id, lineup]),
}

/** spec: SCOUT-054 — the teams of SCR-facts, one or two. */
export const tournamentInputs = { ofTeams: z.tuple([z.array(id).max(2)]), ofMatch: z.tuple([id]) }

/** spec: ASK-009 to ASK-013 */
export const chatAbout = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('nothing') }),
  z.strictObject({ kind: z.literal('profile'), filters, of: profileInputs.of }),
  z.strictObject({ kind: z.literal('game'), id, of: profileInputs.of }),
  z.strictObject({ kind: z.literal('team'), team: id, lineup }),
  z.strictObject({ kind: z.literal('match'), team: id, fixture: id.nullable(), lineup }),
])
const shownText = z.string().max(CHAT_LIMITS.text)
/** A longer one is cut by the core. */
const question = z.string().max(5 * CHAT_LIMITS.question)
export const chatInputs = {
  chat: z.tuple([id]),
  getChatText: z.tuple([chatAbout, z.boolean()]),
  newChat: z.tuple([shownText, question]),
  askInChat: z.tuple([id, question]),
}

/** Longer ones are cut, or refused, by the core. spec: ASK-016, SET-035 */
const ratedText = z.string().max(5 * FEEDBACK_LIMITS.text)
const promptText = z.string().max(5 * PROMPT_LENGTH)
export const feedbackInputs = {
  rateAnswer: z.tuple([id, z.strictObject({ rating: z.enum(['good', 'bad']).nullable(), missing: ratedText, wanted: ratedText }), z.boolean()]),
  savePromptDraft: z.tuple([z.enum(PROMPT_KINDS), promptText.nullable()]),
  publishPrompt: z.tuple([z.enum(PROMPT_KINDS), promptText, z.string().max(4_000)]),
}

/** What two wrote together may be longer than what one can type. spec: TEAM-007.S10 */
const notes = z.strictObject({
  text: z.string().max(TOGETHER * NOTES_LENGTH).optional(),
  answers: z.partialRecord(z.enum(QUESTIONS), z.string().max(TOGETHER * ANSWER_LENGTH)).optional(),
})

/** spec: DRAFT-023, DRAFT-024 */
export const preparationInputs = {
  getPreparation: z.tuple([id, lineup, z.boolean()]),
  getPreparationNotes: z.tuple([id]),
  savePreparationNotes: z.tuple([id, notes, notes.optional()]),
}

const gameNumber = z.number().int().positive().max(100)
const side = z.enum(['us', 'them'])

/** Only these parts of a pasted page ever leave the window. spec: IMP-006.S5 */
const pageKey = z.string().regex(/^\d{1,12}$/).nullable()
const pageName = z.string().max(200)
const pageTeam = z.strictObject({ key: pageKey, name: pageName, region: z.enum(REGION_IDS).nullable(), riotIds: z.array(text).max(100), five: z.array(text).max(5).nullable() })
const pageMatch = z.strictObject({ key: pageKey, startsAt: startsAtForm.nullable(), bestOf: z.number().int().min(1).max(9).nullable(), teams: z.tuple([pageTeam, pageTeam]) })
const pageOfTeam = z.strictObject({ key: pageKey, name: pageName, region: z.enum(REGION_IDS).nullable(), members: z.array(z.strictObject({ name: pageName, riotId: text.nullable() })).max(100) })
const oursOf = z.union([z.literal(0), z.literal(1)])
export const leagueInputs = {
  getTeamOfPage: z.tuple([pageOfTeam]),
  previewMatchPage: z.tuple([pageMatch, oursOf.nullable()]),
  saveMatchPage: z.tuple([
    z.strictObject({ match: pageMatch, ours: oursOf, team: pageOfTeam.nullable(), date: text, startsAt: startsAtForm.nullable(), withDraft: z.boolean(), fearless: z.boolean() }),
  ]),
  followMatchPage: z.tuple([id, pageMatch, oursOf.nullable()]),
  answerPage: z.tuple([id, z.enum(PAGE_PARTS), z.boolean()]),
}

/** spec: TEAM-007 */
export const entryInputs = {
  entry: z.tuple([z.enum(BACK_KINDS), id]),
  kind: z.tuple([z.enum(BACK_KINDS)]),
  page: z.tuple([z.enum(Object.keys(ENTRY_PAGES) as EntryPage[])]),
  player: z.tuple([id]),
}

/** spec: MATCH-001 to MATCH-005, DRAFT-009 to DRAFT-017 */
export const fixtureInputs = {
  getFixtures: z.tuple([]),
  saveFixture: z.tuple([
    z.strictObject({
      id: id.nullable(),
      teamId: id,
      /** Longer than a day, so that the core can say what is wrong with it. */
      date: text,
      startsAt: startsAtForm.nullable().optional(),
      league: z.enum(FIXTURE_LEAGUES),
      withDraft: z.boolean(),
      fearless: z.boolean(),
    }),
  ]),
  fixture: z.tuple([id]),
  getLive: z.tuple([]),
  setLive: z.tuple([id.nullable()]),
  setFixtureLineup: z.tuple([id, z.array(id).max(20)]),
  game: z.tuple([id, gameNumber]),
  getDraft: z.tuple([id, gameNumber, z.boolean()]),
  saveGame: z.tuple([
    id,
    z.strictObject({
      number: gameNumber,
      first: side,
      result: z.enum(['won', 'lost']).nullable(),
      log: z.array(z.strictObject({ kind: z.enum(['ban', 'pick']), side, champion: championId.nullable() })).max(20),
      roles: z.record(z.string().regex(/^[1-9]\d{0,6}$/), z.enum(ROLES)),
      blind: z.enum(ROLES).optional(),
      riotGame: id.optional(),
    }),
  ]),
}
