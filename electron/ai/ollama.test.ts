import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { AiProviderError } from './AiProvider.ts'
import { OllamaProvider } from './OllamaProvider.ts'

type Handler = (req: IncomingMessage, res: ServerResponse, body: string) => void

async function withServer(handler: Handler, run: (url: string, state: { closed: number; requests: number }) => Promise<void>): Promise<void> {
  const state = { closed: 0, requests: 0 }
  const server: Server = createServer((req, res) => {
    state.requests++
    res.on('close', () => { if (!res.writableEnded) state.closed++ })
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => handler(req, res, body))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  try {
    await run(url, state)
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
}

const REQUEST = (signal: AbortSignal) => ({ model: 'm', messages: [{ role: 'user' as const, content: 'hi' }], contextSize: 4096, signal })
const nd = (...objs: unknown[]): string => objs.map((o) => JSON.stringify(o)).join('\n') + '\n'
const chunk = (content: string, done = false) => ({ message: { role: 'assistant', content }, done })

async function collect(gen: AsyncGenerator<string>): Promise<string> {
  let out = ''
  for await (const piece of gen) out += piece
  return out
}
async function failure(promise: Promise<unknown>): Promise<AiProviderError> {
  try {
    await promise
  } catch (error) {
    assert.ok(error instanceof AiProviderError, `expected AiProviderError, got ${String(error)}`)
    return error
  }
  throw new assert.AssertionError({ message: 'expected a failure' })
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('status lists installed models, sorted and without duplicates', async () => {
  await withServer((_req, res) => res.end(JSON.stringify({ models: [{ name: 'b:latest' }, { name: 'a' }, { name: 'a' }, { nope: 1 }, null] })), async (url) => {
    assert.deepEqual(await new OllamaProvider(url).status(), { reachable: true, models: ['a', 'b:latest'] })
  })
})

test('status: a server that is not running, or answers badly, is "not reachable" and never throws', async () => {
  assert.deepEqual(await new OllamaProvider('http://127.0.0.1:1', { statusMs: 500 }).status(), { reachable: false, models: [] })
  await withServer((_req, res) => { res.statusCode = 500; res.end('boom') }, async (url) => {
    assert.equal((await new OllamaProvider(url).status()).reachable, false)
  })
  await withServer((_req, res) => res.end('not json'), async (url) => {
    assert.equal((await new OllamaProvider(url).status()).reachable, false)
  })
})

test('chat streams pieces, even when a JSON line is split across network chunks', async () => {
  let received: Record<string, unknown> = {}
  await withServer(async (_req, res, body) => {
    received = JSON.parse(body)
    const text = nd(chunk('Hel'), chunk('lo '), chunk('wörld'), chunk('', true))
    res.write(text.slice(0, 20))
    await sleep(15)
    res.write(text.slice(20, 55))
    await sleep(15)
    res.end(text.slice(55))
  }, async (url) => {
    const out = await collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal)))
    assert.equal(out, 'Hello wörld')
  })
  assert.equal(received.model, 'm')
  assert.equal(received.stream, true)
  assert.deepEqual(received.options, { num_ctx: 4096 })
  assert.ok(!('tools' in received), 'the assistant must never be given tools')
})

test('chat copes with a last line that has no newline', async () => {
  await withServer((_req, res) => res.end(JSON.stringify(chunk('one')) + '\n' + JSON.stringify(chunk(' two'))), async (url) => {
    assert.equal(await collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))), 'one two')
  })
})

test('errors: unknown model (HTTP 404 and in-stream), server error, garbage, unreachable', async () => {
  await withServer((_req, res) => { res.statusCode = 404; res.end(JSON.stringify({ error: 'model "m" not found, try pulling it first' })) }, async (url) => {
    const e = await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))
    assert.equal(e.code, 'model-missing')
    assert.match(e.message, /not found/)
  })
  await withServer((_req, res) => res.end(nd(chunk('partial'), { error: 'model "m" not found' })), async (url) => {
    assert.equal((await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))).code, 'model-missing')
  })
  await withServer((_req, res) => res.end(nd({ error: 'out of memory' })), async (url) => {
    const e = await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))
    assert.equal(e.code, 'http')
    assert.match(e.message, /out of memory/)
  })
  await withServer((_req, res) => { res.statusCode = 500; res.end('oops') }, async (url) => {
    assert.equal((await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))).code, 'http')
  })
  await withServer((_req, res) => res.end('this is not json\n'), async (url) => {
    assert.equal((await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))).code, 'bad-response')
  })
  assert.equal((await failure(collect(new OllamaProvider('http://127.0.0.1:1').chat(REQUEST(new AbortController().signal))))).code, 'unreachable')
})

test('Stop: aborting mid-answer ends quietly and closes the connection to the server', async () => {
  await withServer(async (_req, res) => {
    res.write(nd(chunk('first ')))
    for (let i = 0; i < 200 && !res.destroyed; i++) { res.write(nd(chunk('more '))); await sleep(10) }
    res.end()
  }, async (url, state) => {
    const controller = new AbortController()
    const got: string[] = []
    for await (const piece of new OllamaProvider(url).chat(REQUEST(controller.signal))) {
      got.push(piece)
      if (got.length === 3) controller.abort()
    }
    assert.ok(got.length >= 3 && got.length < 50, `got ${got.length} pieces`)
    await sleep(150)
    assert.equal(state.closed, 1, 'the server should see the client disconnect')
  })
})

test('an already-cancelled request never contacts the server', async () => {
  await withServer((_req, res) => res.end(nd(chunk('x', true))), async (url, state) => {
    const controller = new AbortController()
    controller.abort()
    assert.equal(await collect(new OllamaProvider(url).chat(REQUEST(controller.signal))), '')
    assert.equal(state.requests, 0)
  })
})

test('timeouts: no first reply, and silence in the middle of an answer', async () => {
  await withServer(() => { /* never answers */ }, async (url) => {
    const e = await failure(collect(new OllamaProvider(url, { firstTokenMs: 120 }).chat(REQUEST(new AbortController().signal))))
    assert.equal(e.code, 'timeout')
  })
  await withServer((_req, res) => { res.write(nd(chunk('start'))) /* then silence */ }, async (url) => {
    const seen: string[] = []
    const e = await failure((async () => {
      for await (const p of new OllamaProvider(url, { firstTokenMs: 1000, idleMs: 120 }).chat(REQUEST(new AbortController().signal))) seen.push(p)
    })())
    assert.deepEqual(seen, ['start'])
    assert.equal(e.code, 'timeout')
  })
})

test('a runaway answer is cut off', async () => {
  await withServer(async (_req, res) => {
    const big = 'x'.repeat(50_000)
    for (let i = 0; i < 10 && !res.destroyed; i++) { res.write(nd(chunk(big))); await sleep(5) }
    res.end()
  }, async (url) => {
    assert.equal((await failure(collect(new OllamaProvider(url).chat(REQUEST(new AbortController().signal))))).code, 'too-long')
  })
})
