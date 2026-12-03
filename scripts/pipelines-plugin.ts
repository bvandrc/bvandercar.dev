import type { Connect, Plugin } from 'vite'

import { PIPELINES_PATH } from '../shared/pipelines.ts'
import { BASE_PATH } from '../site.config.ts'

type Reply = Awaited<
  ReturnType<
    typeof import('../worker/pipelines/reply.ts').replyToPipelinesRequest
  >
>

/**
 * Serves `/api/pipelines/<repo>` from `pnpm dev` and `vite preview`, as the
 * Worker does in production, so the page shows each card's pipeline locally.
 *
 * Reads GitHub with `PIPELINES_TOKEN`, or else `GITHUB_TOKEN`
 * (`GITHUB_TOKEN=$(gh auth token) pnpm dev`), keeping each reply for as long
 * as the Worker would. With neither set, it serves no pipelines, as CI's
 * browser suites, which mock the ones they test, need.
 */
export const pipelinesPlugin = (): Plugin => {
  const token = process.env.PIPELINES_TOKEN || process.env.GITHUB_TOKEN
  const prefix = `${BASE_PATH}${PIPELINES_PATH}/`
  const replies = new Map<string, { reply: Promise<Reply>; expires: number }>()
  /** A reply for `pathname`, kept from an earlier request until it expires. */
  const getReply = async (pathname: string) => {
    const kept = replies.get(pathname)
    if (kept && kept.expires > Date.now()) {
      return kept.reply
    }
    // Loaded only once asked, so the config loads before `pnpm fetch:profile`
    // has written the content the Worker's code reads.
    const { replyToPipelinesRequest, replyWithNoPipelines } = await import(
      '../worker/pipelines/reply.ts'
    )
    const reply = token
      ? replyToPipelinesRequest(pathname, { PIPELINES_TOKEN: token })
      : Promise.resolve(replyWithNoPipelines())
    // Kept for a minute while it's pending, then for as long as it allows.
    replies.set(pathname, { reply, expires: Date.now() + 60_000 })
    const settled = await reply
    if (settled) {
      replies.set(pathname, {
        reply,
        expires: Date.now() + settled.maxAge * 1000,
      })
    }
    return settled
  }
  const middleware: Connect.NextHandleFunction = (request, response, next) => {
    const pathname = request.url?.split('?')[0]
    if (!pathname?.startsWith(prefix)) {
      next()
      return
    }
    getReply(pathname).then((reply) => {
      if (!reply) {
        next()
        return
      }
      response.statusCode = reply.status
      response.setHeader('Content-Type', 'application/json; charset=utf-8')
      response.end(JSON.stringify(reply.body))
    }, next)
  }
  return {
    name: 'pipelines',
    configureServer: (server) => {
      server.middlewares.use(middleware)
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(middleware)
    },
  }
}
