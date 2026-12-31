// The advice for picks, and the points of the advice for bans, must not change with what is said beside them (CR-0026).
import { expect, it } from 'vitest'
import { adviseDraft, type AdviceInput } from '../../src/core/advice'
import { ROLES, type Role } from '../../src/core/match'
import type { Entry, Side } from '../../src/core/fixture'
import { champions, named, NOW, person, record, strengthOf, value } from './sides'

const entry = (kind: Entry['kind'], side: Side, name: string): Entry => ({ kind, side, champion: named(name).id })

function input(): AdviceInput {
  const five = (side: string, pools: Record<Role, string[]>) =>
    Object.fromEntries(ROLES.map((role) => [role, person(`${side} ${role}`, pools[role].flatMap((name, i) => record(name, 30 - 8 * i, 20 - 7 * i, role)))]))
  const us = five('us', { TOP: ['Gnar', 'Ornn', 'Jax'], JUNGLE: ['Vi', 'Sejuani'], MIDDLE: ['Ahri', 'Syndra', 'Orianna'], BOTTOM: ['Jinx', 'Kaisa'], UTILITY: ['Leona', 'Lulu'] })
  const them = five('them', { TOP: ['Darius', 'Fiora'], JUNGLE: ['Lee', 'Elise'], MIDDLE: ['Zed', 'Yone'], BOTTOM: ['Draven', 'Ashe'], UTILITY: ['Thresh', 'Nami'] })
  const matchups: [string, Role, string, Role, number][] = [
    ['Gnar', 'TOP', 'Darius', 'TOP', 3],
    ['Ahri', 'MIDDLE', 'Zed', 'MIDDLE', -4],
    ['Ahri', 'MIDDLE', 'Yone', 'MIDDLE', 6],
    ['Vi', 'JUNGLE', 'Lee', 'JUNGLE', 2],
    ['Jinx', 'BOTTOM', 'Draven', 'BOTTOM', -3],
    ['Zed', 'MIDDLE', 'Gnar', 'TOP', 2],
    ['Zed', 'MIDDLE', 'Vi', 'JUNGLE', 2],
  ]
  const log = [entry('ban', 'us', 'Orianna'), entry('pick', 'us', 'Gnar'), entry('pick', 'them', 'Fiora'), entry('pick', 'them', 'Elise')]
  return {
    fixture: { id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [{ number: 1, first: 'us', result: null, log, roles: {}, notes: {} }] },
    number: 1,
    lanes: ROLES.map((role) => ({ role, us: us[role]!, them: them[role]! })),
    values: matchups.map(([own, role, enemy, opponentRole, points]) => ({ ...value(own, enemy, points, 0, role), opponentRole })),
    strength: strengthOf({ Gnar: 1, Zed: 2 }),
    champions,
    damage: new Map(),
    now: NOW,
    ownResults: true,
  }
}

it('@spec DRAFT-012.S3 DRAFT-014.S1 DRAFT-018.S4 the numbers of the advice are those from before the draft knew its phases', () => {
  const { picks, early, ban, risk } = adviseDraft(input())
  const n = (value: number) => Math.round(value * 1000) / 1000
  expect({
    picks: picks.map(({ role, best, close, options }) => `${role} ${best?.champion.name ?? '-'} [${close.map(({ champion }) => champion.name)}] ${options.map((o) => `${o.champion.name} ${n(o.value)}/${n(o.ahead)}`).join(', ')}`),
    early: early.map(({ role, when, champion, chance }) => `${role} ${when} ${champion.name} ${chance === null ? '-' : n(chance)}`),
    ban: ban.map((row) => `${row.role} ${row.champion.name} ${n(row.value)}`),
    risk: risk.map((row) => `${row.role} ${row.champion.name} ${n(row.value)}`),
  }).toMatchInlineSnapshot(`
    {
      "ban": [
        "MIDDLE Zed 5.981",
        "BOTTOM Draven 1.52",
      ],
      "early": [
        "JUNGLE answer Elise -",
        "MIDDLE wait Ahri 1",
        "BOTTOM wait Jinx 1",
      ],
      "picks": [
        "JUNGLE - [Sejuani,Vi] Sejuani -0.646/0.056, Vi -0.703/-0.056",
        "MIDDLE - [Ahri,Syndra] Ahri 1.131/1.344, Syndra -0.213/-1.344",
        "BOTTOM - [Kaisa,Jinx] Kaisa -0.646/0.582, Jinx -1.229/-0.582",
        "UTILITY - [Leona,Lulu] Leona 0.35/0.997, Lulu -0.646/-0.997",
      ],
      "risk": [
        "MIDDLE Ahri 0.707",
        "UTILITY Leona 0.525",
      ],
    }
  `)
})
