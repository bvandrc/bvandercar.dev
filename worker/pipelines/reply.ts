import {
  PIPELINES_ERROR_MAX_AGE,
  PIPELINES_MAX_AGE,
  PIPELINES_PATH,
  type RepoPipelines,
} from '../../shared/pipelines'
import { BASE_PATH } from '../../site.config'
import { PROJECTS } from '../../src/generated/profile/content/projects'
import { createGitHubClient } from './github'
import { fetchRepoPipelines } from './repo-pipelines'

/** The Worker's secrets and variables that pipelines read. */
export type PipelinesEnv = {
  /** A GitHub token that reads every project repo's Actions runs, private ones too. */
  PIPELINES_TOKEN?: string
}

/** What a pipelines request answers: its status, its JSON body, and how long, in seconds, it may be cached. */
export type PipelinesReply = {
  status: number
  body: RepoPipelines | { error: string }
  maxAge: number
}

// `<base>api/pipelines/<repo>`, capturing the repo.
const ROUTE = new RegExp(`^${BASE_PATH}${PIPELINES_PATH}/([^/]+)$`)

// Whether each project repo is private, by its name: only these are served,
// so no other repo of the owner's, private or not, can be read through it.
const PROJECT_REPOS = new Map(
  PROJECTS.flatMap(({ projects }) => projects).map(
    ({ repo, privateRepo }) => [repo, privateRepo ?? false] as const
  )
)

/** A reply with no pipelines, which the page shows nothing for, cached briefly so the next try comes soon. */
export const replyWithNoPipelines = (): PipelinesReply => ({
  status: 200,
  body: { branch: '', pipelines: [], fetchedAt: new Date().toISOString() },
  maxAge: PIPELINES_ERROR_MAX_AGE,
})

/**
 * The reply to a request for `pathname`: a project repo's pipelines, or
 * else undefined, for a path that isn't one.
 *
 * Where GitHub can't give them, or no token is set, it replies with none,
 * logging why, and a shorter `maxAge`, so the page shows nothing rather than
 * an error, and the next try comes soon.
 */
export const replyToPipelinesRequest = async (
  pathname: string,
  env: PipelinesEnv
): Promise<PipelinesReply | undefined> => {
  const match = ROUTE.exec(pathname)
  if (!match) {
    return
  }
  const repo = decodeURIComponent(match[1])
  const isPrivate = PROJECT_REPOS.get(repo)
  if (isPrivate === undefined) {
    return {
      status: 404,
      body: { error: `${repo} is no project's repo` },
      maxAge: PIPELINES_MAX_AGE,
    }
  }
  if (!env.PIPELINES_TOKEN) {
    console.warn(`No pipelines for ${repo}: PIPELINES_TOKEN is not set`)
    return replyWithNoPipelines()
  }
  try {
    return {
      status: 200,
      body: await fetchRepoPipelines(
        createGitHubClient(env.PIPELINES_TOKEN),
        repo,
        isPrivate
      ),
      maxAge: PIPELINES_MAX_AGE,
    }
  } catch (error) {
    console.error(`No pipelines for ${repo}:`, error)
    return replyWithNoPipelines()
  }
}
