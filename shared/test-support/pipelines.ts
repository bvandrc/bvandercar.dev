import type { RepoPipelines } from '../pipelines'

const RUNS_URL = 'https://github.com/bvandrc/example/actions/runs'

/**
 * A repo's pipelines as `/api/pipelines/<repo>` serves them: a CI run that
 * passed, over three stages, the Deploy it triggered, still running, and a
 * scheduled workflow that failed.
 */
export const REPO_PIPELINES = {
  branch: 'main',
  sha: '6fbc63a4ff73c41728421fa9f8cbc1eb1772359a',
  fetchedAt: '2026-12-03T09:00:00Z',
  pipelines: [
    {
      name: 'CI',
      status: 'success',
      event: 'push',
      after: [],
      startedAt: '2026-12-03T08:28:42Z',
      url: `${RUNS_URL}/1`,
      stages: [
        [
          {
            name: 'Lint & Type Check',
            status: 'success',
            seconds: 43,
            url: `${RUNS_URL}/1/job/1`,
          },
          {
            name: 'Unit Tests',
            status: 'success',
            seconds: 38,
            url: `${RUNS_URL}/1/job/2`,
          },
        ],
        [
          {
            name: 'E2E Tests',
            status: 'success',
            seconds: 50,
            url: `${RUNS_URL}/1/job/3`,
          },
          {
            name: 'Accessibility Tests',
            status: 'success',
            seconds: 58,
            url: `${RUNS_URL}/1/job/4`,
          },
          {
            name: 'Lighthouse Audit',
            status: 'success',
            seconds: 101,
            url: `${RUNS_URL}/1/job/5`,
          },
        ],
        [
          {
            name: 'Publish',
            status: 'skipped',
            seconds: 0,
            url: `${RUNS_URL}/1/job/6`,
          },
        ],
      ],
    },
    {
      name: 'Deploy',
      status: 'running',
      event: 'workflow_run',
      after: ['CI'],
      startedAt: '2026-12-03T08:30:30Z',
      url: `${RUNS_URL}/2`,
      stages: [
        [
          {
            name: 'Build',
            status: 'success',
            seconds: 96,
            url: `${RUNS_URL}/2/job/7`,
          },
        ],
        [{ name: 'Deploy', status: 'running', url: `${RUNS_URL}/2/job/8` }],
        [{ name: 'Smoke Test', status: 'pending' }],
      ],
    },
    {
      name: 'Sync Conventions',
      status: 'failure',
      event: 'schedule',
      after: [],
      startedAt: '2026-12-03T09:12:42Z',
      url: `${RUNS_URL}/3`,
      stages: [
        [
          {
            name: 'sync / Sync conventions',
            status: 'failure',
            seconds: 11,
            url: `${RUNS_URL}/3/job/9`,
          },
        ],
      ],
    },
  ],
} as const satisfies RepoPipelines
