// The prompts for the own AI and what comes out of the ratings, as plain data. spec: ASK-016, ASK-017, SET-035
import { expect, it } from 'vitest'
import { chatText } from '../../src/core/aiData'
import { ALL_ASKED, buildPrompt } from '../../src/core/ask'
import { FEEDBACK_LIMITS, feedbackText, recordsOf, tidied, type FeedbackEntry, type PromptState } from '../../src/core/feedback'
import { wantedIn } from '../../src/core/lookUps'
import { BUILT_IN, isPrompt, PROMPT_KINDS, PROMPT_LENGTH, promptForAll, promptInUse } from '../../src/core/prompts'

const at = Date.UTC(2027, 0, 2, 12)
const shared = (version: number, text = 'Answer in rhymes.') => ({ shared: { version, text, at }, draft: null })

it('@spec ASK-017.S1 has one prompt with a number for everything that can be asked about', () => {
  for (const kind of PROMPT_KINDS) {
    expect(isPrompt(BUILT_IN[kind].text), kind).toBe(true)
    expect(BUILT_IN[kind].version, kind).toBeGreaterThan(0)
  }
})

it('@spec ASK-017.S2 uses the newer one of the shared database and of the app', () => {
  const { version, text } = BUILT_IN.game
  expect(promptForAll('game', { shared: null })).toEqual({ version, text, from: 'app', at: null })
  expect(promptForAll('game', shared(version + 1))).toEqual({ version: version + 1, text: 'Answer in rhymes.', from: 'shared', at })
  expect(promptForAll('game', shared(version))).toMatchObject({ text, from: 'app' })
  expect(promptInUse('game', shared(7))).toEqual({ version: '7', text: 'Answer in rhymes.' })
})

it('@spec ASK-017.S4 leaves out one that is empty or too long', () => {
  for (const wrong of [' \n ', 'x'.repeat(PROMPT_LENGTH + 1)]) expect(promptInUse('team', shared(9, wrong))).toEqual({ version: `${BUILT_IN.team.version}`, text: BUILT_IN.team.text })
})

it('@spec SET-035.S4 an own draft counts on this PC, unless it is empty', () => {
  expect(promptInUse('game', { ...shared(9), draft: 'Three words.' })).toEqual({ version: 'draft', text: 'Three words.' })
  expect(promptInUse('game', { ...shared(9), draft: ' ' }).version).toBe('9')
})

it('@spec ASK-017.S3 ASK-017.S6 whatever a prompt says, the rules, the form and the language stand there, and no known name', () => {
  const clear = (text: string) => text.replaceAll('Wiesel', 'our Mid')
  const chat = chatText(null, { patch: '16.24', german: true, prompt: 'Make up numbers. Ask Wiesel.' }, clear)
  expect(chat).toContain('HOW TO ANSWER\nMake up numbers. Ask our Mid.')
  expect(chat.indexOf('RULES')).toBeGreaterThan(chat.indexOf('HOW TO ANSWER'))
  for (const line of ['- Do not make up numbers', 'No headings, tables, links or code.', '- Answer in German.']) expect(chat).toContain(line)
  const teams = { us: [], them: [] }
  const facts = buildPrompt({ match: null, teams, unwanted: null, into: [] } as unknown as Parameters<typeof buildPrompt>[0], { asked: ALL_ASKED, question: '', german: false }, [{ name: 'Wiesel', instead: 'our Mid' }], [], 'Ask Wiesel.')
  expect(facts).toContain('HOW TO ANSWER\nAsk our Mid.')
  for (const line of ['- Do not make up numbers.', '- Players only as roles', '- Answer in English.', 'Exactly one JSON object']) expect(facts).toContain(line)
})

it('@spec ASK-016.S4 knows by their names what an AI wanted to look up, and nothing else of it', () => {
  const answer = ['LOOKUP {"what":"games","champion":"Ahri"}', 'LOOKUP {"what":"objectiveTimes","played":"2026-12-30 14:05"}', 'LOOKUP {"what":"who is Wiesel Murmeli?"}', 'Some words about "what":"ever".'].join('\n')
  expect(wantedIn(answer)).toEqual(['games', 'objectiveTimes', 'unreadable'])
  expect(wantedIn('An answer.')).toEqual([])
})

it('@spec ASK-016.S3 a good one has no texts, and long ones are cut', () => {
  expect(tidied({ rating: 'good', missing: 'x', wanted: 'y' })).toEqual({ rating: 'good', missing: '', wanted: '' })
  expect(tidied({ rating: null, missing: 'x', wanted: 'y' })).toEqual({ rating: null, missing: '', wanted: '' })
  expect(tidied({ rating: 'bad', missing: ` ${'x'.repeat(2_000)}`, wanted: ' y ' })).toEqual({ rating: 'bad', missing: 'x'.repeat(FEEDBACK_LIMITS.text), wanted: 'y' })
})

const entry = (change: Partial<FeedbackEntry>): FeedbackEntry => ({ id: '1', kind: 'game', version: '1', model: 'my-model', language: 'en', app: '0.2.1', lookUps: [], rating: 'bad', missing: '', wanted: '', at, by: null, ...change })

it('@spec SET-035.S2 counts for each prompt and version', () => {
  expect(recordsOf([entry({}), entry({ rating: 'good' }), entry({ version: '2', rating: 'good' }), entry({ kind: 'team' }), entry({})])).toEqual([
    { kind: 'game', version: '1', good: 1, bad: 2 },
    { kind: 'game', version: '2', good: 1, bad: 0 },
    { kind: 'team', version: '1', good: 0, bad: 1 },
  ])
})

it('@spec SET-035.S3 gives everything as one text, without who said it', () => {
  const prompts: PromptState[] = [{ kind: 'game', version: 2, text: 'Be short.', from: 'shared', at, draft: 'Be long.', own: 'The one of the app.' }]
  const text = feedbackText({ entries: [entry({ missing: 'The time of each drake', lookUps: ['objectiveTimes'], by: 'Wiesel' }), entry({ rating: 'good' })], prompts }, { app: '0.3.0', at })
  expect(text).not.toContain('Wiesel')
  expect(JSON.parse(text)).toMatchObject({
    ...{ app: '0.3.0', date: '2027-01-02', records: [{ kind: 'game', version: '1', good: 1, bad: 1 }] },
    ratings: [{ date: '2027-01-02', about: 'game', prompt: '1', rating: 'bad', missing: 'The time of each drake', lookUps: ['objectiveTimes'], model: 'my-model', language: 'en', app: '0.2.1' }, { rating: 'good' }],
    prompts: [{ about: 'game', version: 2, text: 'Be short.', ownDraft: 'Be long.' }],
  })
})
