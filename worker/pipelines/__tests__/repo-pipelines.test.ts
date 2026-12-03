import { type GitHubClient, GitHubError } from '../github'
import { fetchRepoPipelines } from '../repo-pipelines'

const REPO_PATH = '/repos/bvandrc/example'
const LATEST_SHA = 'b'.repeat(40)
const OLDER_SHA = 'a'.repeat(40)

/** A finished run of workflow `workflowId` on `sha`, started at `startedAt`. */
const buildRun = (
  id: number,
  workflowId: number,
  name: string,
  sha: string,
  startedAt: string,
  path = `.github/workflows/${name.toLowerCase()}.yml`
) => ({
  id,
  workflow_id: workflowId,
  name,
  path,
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  head_sha: sha,
  html_url: `https://github.com/bvandrc/example/actions/runs/${id}`,
  run_started_at: startedAt,
  created_at: startedAt,
})

// Newest first, as GitHub lists them: Deploy, then two runs of CI on the
// latest commit, the newer of which counts, and one on an older commit.
const RUNS = [
  buildRun(4, 20, 'Deploy', LATEST_SHA, '2026-12-03T09:05:00Z'),
  buildRun(3, 10, 'CI', LATEST_SHA, '2026-12-03T09:00:00Z'),
  buildRun(2, 10, 'CI', LATEST_SHA, '2026-12-03T08:00:00Z'),
  buildRun(1, 30, 'Docs', OLDER_SHA, '2026-12-02T08:00:00Z'),
]

const CI_FILE = [
  'on: [push]',
  'jobs:',
  '  lint:',
  '    name: Lint',
  '  e2e:',
  '    name: E2E',
  '    needs: lint',
].join('\n')

const DEPLOY_FILE = [
  'on:',
  '  workflow_run:',
  '    workflows: [CI]',
  'jobs:',
  '  deploy:',
  '    name: Deploy',
].join('\n')

/** A finished, passing job of a run, named `name`, which ran for 42 seconds. */
const buildJob = (runId: number, name: string) => ({
  name,
  status: 'completed',
  conclusion: 'success',
  started_at: '2026-12-03T09:00:00Z',
  completed_at: '2026-12-03T09:00:42Z',
  html_url: `https://github.com/bvandrc/example/actions/runs/${runId}/job/1`,
})

const JOBS: Record<number, ReturnType<typeof buildJob>[]> = {
  3: [buildJob(3, 'E2E'), buildJob(3, 'Lint')],
  4: [buildJob(4, 'Deploy')],
}

/** A GitHub client serving the runs, jobs, and files above, where `files` gives each workflow file's text by path. */
const mockGitHub = (
  files: Record<string, string>,
  runs = RUNS
): GitHubClient => {
  /** The JSON GitHub gives for `path`. */
  const getJson = (path: string) => {
    if (path === REPO_PATH) {
      return { default_branch: 'main' }
    }
    if (path.startsWith(`${REPO_PATH}/actions/runs?`)) {
      return { workflow_runs: runs }
    }
    const runId = Number(path.match(/runs\/(\d+)\/jobs/)?.[1])
    return { jobs: JOBS[runId] ?? [] }
  }
  /** The workflow file at `path`, or a 404 for one not in `files`. */
  const getText = (path: string) => {
    const file = Object.entries(files).find(([name]) =>
      path.startsWith(`${REPO_PATH}/contents/${name}?`)
    )
    return file
      ? Promise.resolve(file[1])
      : Promise.reject(new GitHubError(path, 404))
  }
  return {
    // GitHub's JSON, as the type each caller reads it as.
    getJson: async <T>(path: string) => getJson(path) as T,
    getText,
  }
}

const FILES = {
  '.github/workflows/ci.yml': CI_FILE,
  '.github/workflows/deploy.yml': DEPLOY_FILE,
}

describe('fetchRepoPipelines', () => {
  it("gives each workflow's latest run on the default branch's latest commit, in the order they started", async () => {
    const github = mockGitHub(FILES)
    const getJson = vi.spyOn(github, 'getJson')
    const getText = vi.spyOn(github, 'getText')

    const repoPipelines = await fetchRepoPipelines(github, 'example', false)

    expect(getJson).toHaveBeenCalledWith(
      `${REPO_PATH}/actions/runs?branch=main&exclude_pull_requests=true&per_page=50`
    )
    expect(repoPipelines).toMatchObject({
      branch: 'main',
      sha: LATEST_SHA,
      fetchedAt: expect.any(String),
      pipelines: [
        {
          name: 'CI',
          status: 'success',
          after: [],
          url: 'https://github.com/bvandrc/example/actions/runs/3',
          // In the stages its file's `needs` give, not the API's order.
          stages: [
            [{ name: 'Lint', status: 'success', seconds: 42 }],
            [{ name: 'E2E', status: 'success', seconds: 42 }],
          ],
        },
        // Following CI, as its file says.
        { name: 'Deploy', after: ['CI'] },
      ],
    })
    // The older commit's workflow, and CI's older run, are left out.
    expect(repoPipelines.pipelines).toHaveLength(2)
    // Each file is read as it was at the run's commit.
    expect(getText).toHaveBeenCalledWith(
      `${REPO_PATH}/contents/.github/workflows/ci.yml?ref=${LATEST_SHA}`
    )
  })

  it('leaves out every link for a private repo, which would 404 for a visitor', async () => {
    const { pipelines } = await fetchRepoPipelines(
      mockGitHub(FILES),
      'example',
      true
    )

    for (const pipeline of pipelines) {
      expect(pipeline.url, pipeline.name).toBeUndefined()
      for (const job of pipeline.stages.flat()) {
        expect(job.url, job.name).toBeUndefined()
      }
    }
  })

  it("puts a run's jobs in one stage where its workflow file can't be read", async () => {
    const { pipelines } = await fetchRepoPipelines(
      mockGitHub({}),
      'example',
      false
    )

    expect(pipelines[0].stages).toMatchObject([
      // In the API's order.
      [{ name: 'E2E' }, { name: 'Lint' }],
    ])
  })

  it('gives no pipelines, and no commit, for a branch with no runs', async () => {
    const github = mockGitHub(FILES, [])

    expect(await fetchRepoPipelines(github, 'example', false)).toMatchObject({
      branch: 'main',
      sha: undefined,
      pipelines: [],
    })
  })
})
