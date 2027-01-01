import { describe, expect, it } from 'vitest'
import { makeCode, readCode, readOwnerLogin, type Access } from '../../src/core/activation'

/** Invented, as everything in here. */
const HOST = 'ep-quiet-meadow-00000000.eu-central-1.aws.neon.tech'
const ACCESS: Access = { host: HOST, database: 'planner', login: 'friend_abcdefgh', password: 'not-a-real-password-0123456789' }

describe('the activation code', () => {
  it('@spec TEAM-001.S1 TEAM-012.S3 gives back what was put in, also with spaces and line breaks from a chat', () => {
    const code = makeCode(ACCESS)
    expect(code).toMatch(/^LTP1-[A-Za-z0-9]+$/)
    expect(readCode(code)).toEqual({ ok: true, access: ACCESS })
    expect(readCode(`  ${code.slice(0, 40)}\r\n${code.slice(40, 90)} ${code.slice(90)}\n`)).toEqual({ ok: true, access: ACCESS })
  })

  it('@spec TEAM-001.S2 says when a part is missing, wherever it was cut off or mistyped', () => {
    const code = makeCode(ACCESS)
    for (let length = 'LTP1-'.length; length < code.length; length++) expect(readCode(code.slice(0, length)), `${length}`).toEqual({ ok: false, reason: 'incomplete' })
    for (let at = 'LTP1-'.length; at < code.length; at++) {
      const other = code[at] === 'a' ? 'b' : 'a'
      expect(readCode(code.slice(0, at) + other + code.slice(at + 1)).ok, `${at}`).toBe(false)
    }
    expect(readCode(`${code}x`)).toEqual({ ok: false, reason: 'incomplete' })
    expect(readCode(`${code}!`)).toEqual({ ok: false, reason: 'incomplete' })
  })

  it('@spec TEAM-001.S2 says when it is no code at all', () => {
    for (const text of ['', 'hello', 'RGAPI-not-a-code', 'ltp1-abc', `postgresql://a:b@${HOST}/planner`]) expect(readCode(text), text).toEqual({ ok: false, reason: 'notACode' })
  })

  it('@spec TEAM-012.S7 leads nowhere but to Neon', () => {
    for (const host of ['evil.example.com', 'neon.tech', 'ep-a.neon.tech.example.com', 'ep-a.example.com/.neon.tech', 'localhost', 'ep-a@example.com#.neon.tech', 'ep-aneon.tech']) {
      expect(readCode(makeCode({ ...ACCESS, host })), host).toEqual({ ok: false, reason: 'notACode' })
      expect(readOwnerLogin(`postgresql://owner:secret@${host}/planner`), host).toBeNull()
    }
  })
})

describe('the login of the owner', () => {
  const owner = { host: HOST, database: 'planner', login: 'planner_owner', password: 'p@ss word'.replace(' ', '_') }
  const address = `postgresql://planner_owner:p%40ss_word@${HOST}/planner?sslmode=require&channel_binding=require`

  it('@spec TEAM-012.S1 is read as Neon shows it, with the command around it and with the pooled address', () => {
    expect(readOwnerLogin(address)).toEqual(owner)
    expect(readOwnerLogin(`psql '${address}'`)).toEqual(owner)
    expect(readOwnerLogin(` DATABASE_URL="${address.replace('00000000.', '00000000-pooler.')}"\n`)).toEqual(owner)
    expect(readOwnerLogin(address.replace('postgresql:', 'postgres:'))).toEqual(owner)
  })

  it('@spec TEAM-012.S7 is nothing without a password, or when it is something else', () => {
    for (const text of ['', 'psql', `https://a:b@${HOST}/planner`, `postgresql://planner_owner@${HOST}/planner`, `postgresql://planner_owner:x@${HOST}/`, 'postgresql://', `postgresql://a:%zz@${HOST}/planner`, makeCode(ACCESS)]) {
      expect(readOwnerLogin(text), text).toBeNull()
    }
  })
})
