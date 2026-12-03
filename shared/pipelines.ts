/**
 * What `/api/pipelines/<repo>` serves: the GitHub Actions workflows that ran
 * on a project repo's default branch's latest commit, each job's status, and
 * the stages its jobs' `needs` put them in. The Worker in `worker/` writes
 * it, and each project card's pipeline reads it.
 */

/** Where the site serves a repo's pipelines, under its base path. */
export const PIPELINES_PATH = 'api/pipelines'

/** How long a repo's pipelines are cached for, in seconds, before GitHub is asked again. */
export const PIPELINES_MAX_AGE = 60 * 60

/** How long pipelines that GitHub failed to give in full are cached for, in seconds, so the next try comes soon. */
export const PIPELINES_ERROR_MAX_AGE = 5 * 60

/** A run's or job's status, as GitHub's status and conclusion read together. */
export const PIPELINE_STATUSES = [
  'success',
  'failure',
  'cancelled',
  'skipped',
  'running',
  'pending',
  'neutral',
] as const

export type PipelineStatus = (typeof PIPELINE_STATUSES)[number]

export type PipelineJob = {
  name: string
  status: PipelineStatus
  /** How long it ran, in seconds, once it has finished. */
  seconds?: number
  /** Its log on GitHub; left out for a private repo, where it would 404. */
  url?: string
}

export type Pipeline = {
  /** The workflow's name. */
  name: string
  status: PipelineStatus
  /** What triggered the run, like `push` or `schedule`. */
  event: string
  /** The workflows whose runs trigger this one, through its `workflow_run` trigger. */
  after: string[]
  /** When the run started, as an ISO timestamp. */
  startedAt: string
  /** Its run on GitHub; left out for a private repo, where it would 404. */
  url?: string
  /** Its jobs, stage by stage: each stage's jobs need only jobs in the stages before it. */
  stages: PipelineJob[][]
}

export type RepoPipelines = {
  /** The repo's default branch. */
  branch: string
  /** The commit the pipelines ran on, the latest on `branch` that ran any; undefined with none. */
  sha?: string
  /** Each workflow that ran on `sha`, its latest run, in the order they started. */
  pipelines: Pipeline[]
  /** When GitHub was asked for them, as an ISO timestamp. */
  fetchedAt: string
}

/** The path, under the site's base path, `repo`'s pipelines are served at. */
export const getPipelinesPath = (repo: string) =>
  `${PIPELINES_PATH}/${encodeURIComponent(repo)}`
