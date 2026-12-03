import { sortBy, uniqBy } from 'es-toolkit'

import { GITHUB_OWNER } from '../../shared/github'
import type { Pipeline, RepoPipelines } from '../../shared/pipelines'
import type { GitHubClient } from './github'
import { buildStages } from './stages'
import { toPipelineStatus } from './status'
import { parseWorkflowFile } from './workflow-file'

// The fields read from GitHub's responses.
type GitHubRepo = { default_branch: string }

type GitHubRun = {
  id: number
  workflow_id: number
  name: string | null
  path: string
  event: string
  status: string | null
  conclusion: string | null
  head_sha: string
  html_url: string
  run_started_at?: string
  created_at: string
}

type GitHubJob = {
  name: string
  status: string
  conclusion: string | null
  started_at: string | null
  completed_at: string | null
  html_url: string | null
}

// How many of the branch's latest runs to look through for its latest
// commit's, which a commit's few workflows fit in many times over.
const RUNS_PAGE_SIZE = 50

// Workflow files live here; a run's `path` elsewhere, like GitHub's own
// `dynamic/` ones for Pages or Dependabot, has no file to read.
const WORKFLOWS_FOLDER = '.github/workflows/'

/** How long a job ran, in whole seconds; undefined until it has finished. */
const getSeconds = ({ started_at, completed_at, status }: GitHubJob) =>
  status === 'completed' && started_at && completed_at
    ? Math.max(
        0,
        Math.round((Date.parse(completed_at) - Date.parse(started_at)) / 1000)
      )
    : undefined

type RepoContext = {
  github: GitHubClient
  repoPath: string
  /** Leaves out every link, which would 404 for a visitor. */
  isPrivate: boolean
}

/** A run's workflow file, as it was at the run's commit; undefined where it has none, or it can't be read. */
const fetchWorkflowFile = async (
  { github, repoPath }: RepoContext,
  run: GitHubRun
) => {
  // A reusable workflow's path can end in `@` and the ref it was called at.
  const [path] = run.path.split('@')
  if (!path.startsWith(WORKFLOWS_FOLDER)) {
    return
  }
  try {
    return parseWorkflowFile(
      await github.getText(
        `${repoPath}/contents/${path}?ref=${encodeURIComponent(run.head_sha)}`
      )
    )
  } catch {
    // Its jobs show in one stage instead.
    return
  }
}

/** A run as a pipeline: its status, and its jobs in the stages its workflow file gives them. */
const fetchPipeline = async (
  context: RepoContext,
  run: GitHubRun
): Promise<Pipeline> => {
  const { github, repoPath, isPrivate } = context
  const [{ jobs }, workflow] = await Promise.all([
    // Each job's latest attempt.
    github.getJson<{ jobs: GitHubJob[] }>(
      `${repoPath}/actions/runs/${run.id}/jobs?per_page=100`
    ),
    fetchWorkflowFile(context, run),
  ])
  const status = toPipelineStatus(run.status, run.conclusion)
  return {
    name: run.name ?? run.path,
    status,
    event: run.event,
    after: workflow?.after ?? [],
    startedAt: run.run_started_at ?? run.created_at,
    url: isPrivate ? undefined : run.html_url,
    stages: buildStages(
      jobs.map((job) => ({
        name: job.name,
        status: toPipelineStatus(job.status, job.conclusion),
        seconds: getSeconds(job),
        url: isPrivate ? undefined : (job.html_url ?? undefined),
      })),
      workflow,
      run.status === 'completed'
    ),
  }
}

/**
 * The GitHub Actions workflows that ran on `repo`'s default branch's latest
 * commit to run any, each workflow's latest run, with its jobs in stages.
 *
 * Throws a `GitHubError` where GitHub refuses the repo, its runs, or a run's
 * jobs. A workflow file it can't read only leaves that run's jobs in one
 * stage.
 */
export const fetchRepoPipelines = async (
  github: GitHubClient,
  repo: string,
  isPrivate: boolean
): Promise<RepoPipelines> => {
  const fetchedAt = new Date().toISOString()
  const repoPath = `/repos/${GITHUB_OWNER}/${encodeURIComponent(repo)}`
  const { default_branch: branch } = await github.getJson<GitHubRepo>(repoPath)
  const { workflow_runs: runs } = await github.getJson<{
    workflow_runs: GitHubRun[]
  }>(
    `${repoPath}/actions/runs?branch=${encodeURIComponent(branch)}&exclude_pull_requests=true&per_page=${RUNS_PAGE_SIZE}`
  )
  // Newest first, so the first run is the latest commit's, and the first of
  // each workflow's is its latest.
  const sha = runs[0]?.head_sha
  const latestRuns = uniqBy(
    runs.filter((run) => run.head_sha === sha),
    (run) => run.workflow_id
  )
  const pipelines = await Promise.all(
    sortBy(latestRuns, [(run) => run.run_started_at ?? run.created_at]).map(
      (run) => fetchPipeline({ github, repoPath, isPrivate }, run)
    )
  )
  return { branch, sha, pipelines, fetchedAt }
}
