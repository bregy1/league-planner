// A stand-in on this PC for the own AI of the player. spec: ASK-007
import { expect } from '@playwright/test'
import type { ServerResponse } from 'node:http'
import { listen } from './helpers'

export const KEY = 'invented-key-of-the-tests-7f3a'

interface Asked {
  path: string
  method: string
  authorization: string | undefined
  origin: string | undefined
  body: string
}

/** Speaks as OpenAI and Ollama do. An answer waits until the test gives it. */
export async function startFakeAi() {
  const asked: Asked[] = []
  const waiting: ServerResponse[] = []
  const { server, url } = await listen((request, response) => {
    const parts: Buffer[] = []
    request.on('data', (part: Buffer) => parts.push(part))
    request.on('end', () => {
      const { url: path = '', method = '', headers } = request
      asked.push({ path, method, authorization: headers.authorization, origin: headers.origin, body: Buffer.concat(parts).toString() })
      if (path.startsWith('/bare/') && method === 'GET') return response.writeHead(404).end('not here')
      if (path.startsWith('/v1/') && headers.authorization !== `Bearer ${KEY}`) return response.writeHead(401).end(JSON.stringify({ error: { message: `Wrong key ${KEY}` } }))
      if (method === 'GET') return response.writeHead(200).end(JSON.stringify({ data: [{ id: 'small-model' }, { id: 'big-model' }] }))
      waiting.push(response)
    })
  })
  /** Gives the request that has waited longest its answer. */
  async function answer(status: number, body: object, headers: Record<string, string> = {}) {
    await expect.poll(() => waiting.length).toBeGreaterThan(0)
    waiting.shift()!.writeHead(status, headers).end(JSON.stringify(body))
  }
  return {
    asked,
    url,
    answer,
    /** `usage`: how many tokens the maker counted. */
    write: (content: string, finish = 'stop', usage?: { prompt_tokens: number; completion_tokens: number }) => answer(200, { choices: [{ message: { content }, finish_reason: finish }], usage }),
    /** Requests for an answer, not for the list of models. */
    prompts: () => asked.filter(({ method }) => method === 'POST'),
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
