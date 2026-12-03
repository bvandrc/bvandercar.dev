import worker from '../index'
import { replyToPipelinesRequest } from '../pipelines/reply'

vi.mock('../pipelines/reply', () => ({ replyToPipelinesRequest: vi.fn() }))

const URL_PATH = 'https://bvandercar.dev/api/pipelines/example'
const ENV = { PIPELINES_TOKEN: 'token' }

/** A stand-in for a data center's cache, keeping what's put in a map, and the context whose `waitUntil` the put goes through. */
const mockCache = () => {
  const stored = new Map<string, Response>()
  const cache = {
    match: vi.fn(async (key: string) => stored.get(key)?.clone()),
    put: vi.fn((key: string, response: Response) => {
      stored.set(key, response)
      return Promise.resolve()
    }),
  }
  vi.stubGlobal('caches', { open: async () => cache })
  return { cache, context: { waitUntil: vi.fn() } }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('worker', () => {
  it('caches a reply for as long as it allows, but lets the browser keep it for 5 minutes at most', async () => {
    const { cache, context } = mockCache()
    vi.mocked(replyToPipelinesRequest).mockResolvedValue({
      status: 200,
      body: { branch: 'main', pipelines: [], fetchedAt: '' },
      maxAge: 3600,
    })

    // A query doesn't skip the cache.
    const fresh = await worker.fetch(
      new Request(`${URL_PATH}?nocache=1`),
      ENV,
      context
    )
    expect(fresh.status).toBe(200)
    expect(fresh.headers.get('Cache-Control')).toBe('public, max-age=300')
    expect(cache.put).toHaveBeenCalledWith(URL_PATH, expect.any(Response))
    expect(cache.put.mock.calls[0][1].headers.get('Cache-Control')).toBe(
      'public, max-age=3600'
    )

    const cached = await worker.fetch(new Request(URL_PATH), ENV, context)
    expect(await cached.json()).toMatchObject({ branch: 'main' })
    expect(cached.headers.get('Cache-Control')).toBe('public, max-age=300')
    expect(replyToPipelinesRequest).toHaveBeenCalledTimes(1)
  })

  it('answers 404 for a path that is no route, and 405 for anything but GET', async () => {
    const { context } = mockCache()
    vi.mocked(replyToPipelinesRequest).mockResolvedValue(undefined)

    for (const [request, status] of [
      [new Request('https://bvandercar.dev/api/other'), 404],
      [new Request(URL_PATH, { method: 'POST' }), 405],
    ] as const) {
      expect(
        (await worker.fetch(request, ENV, context)).status,
        `${request.method} ${request.url}`
      ).toBe(status)
    }
  })
})
