/**
 * The site's Worker, which `wrangler.jsonc` runs only for `/api/*`: every
 * other path is a static asset Cloudflare serves without it.
 *
 * Serves each project repo's pipelines at `/api/pipelines/<repo>`, read from
 * GitHub with the `PIPELINES_TOKEN` secret, and cached at each Cloudflare
 * data center for an hour.
 */

import { SECURITY_HEADERS } from '../site.config'
import {
  type PipelinesEnv,
  type PipelinesReply,
  replyToPipelinesRequest,
} from './pipelines/reply'

/** The part of a Worker's execution context it uses. */
type WorkerContext = {
  waitUntil: (promise: Promise<unknown>) => void
}

// The longest a browser keeps a reply, in seconds, so a visitor coming back
// within the hour still gets the data center's latest.
const BROWSER_MAX_AGE = 5 * 60

/** `reply` as a JSON response, which may be cached for `maxAge` seconds. */
const toResponse = ({ status, body }: PipelinesReply, maxAge: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      // `_headers` covers only static assets, so a Worker's response sends
      // its own.
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${maxAge}`,
    },
  })

/** Answers `request` from this data center's cache, or else from GitHub, caching the reply for as long as it allows. */
const respond = async (
  request: Request,
  env: PipelinesEnv,
  context: WorkerContext
) => {
  if (request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET' } })
  }
  const url = new URL(request.url)
  // Cached by path alone, so a query can't skip the cache.
  const cacheKey = `${url.origin}${url.pathname}`
  const cache = await caches.open('pipelines')
  const cached = await cache.match(cacheKey)
  if (cached) {
    // Kept here for the hour, but by the browser for no longer than a fresh
    // reply would be.
    const response = new Response(cached.body, cached)
    response.headers.set('Cache-Control', `public, max-age=${BROWSER_MAX_AGE}`)
    return response
  }
  const reply = await replyToPipelinesRequest(url.pathname, env)
  if (!reply) {
    return new Response(null, { status: 404 })
  }
  context.waitUntil(cache.put(cacheKey, toResponse(reply, reply.maxAge)))
  return toResponse(reply, Math.min(reply.maxAge, BROWSER_MAX_AGE))
}

// Cloudflare requires its entry point's handlers as the default export.
export default {
  fetch: respond,
}
