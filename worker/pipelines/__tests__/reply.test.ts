import { PROJECTS } from '@/generated/profile/content/projects'
import { REPO_PIPELINES } from '~/test-support/pipelines'
import { GitHubError } from '../github'
import { type PipelinesEnv, replyToPipelinesRequest } from '../reply'
import { fetchRepoPipelines } from '../repo-pipelines'

vi.mock('../repo-pipelines', () => ({ fetchRepoPipelines: vi.fn() }))

const ALL_PROJECTS = PROJECTS.flatMap(({ projects }) => projects)
const PUBLIC_REPO = ALL_PROJECTS.find(({ privateRepo }) => !privateRepo)?.repo
const PRIVATE_REPO = ALL_PROJECTS.find(({ privateRepo }) => privateRepo)?.repo

const ENV = { PIPELINES_TOKEN: 'token' }

/** The reply to a request for `repo`'s pipelines, with `env`. */
const replyForRepo = (repo = PUBLIC_REPO, env: PipelinesEnv = ENV) =>
  replyToPipelinesRequest(
    `/api/pipelines/${encodeURIComponent(repo ?? '')}`,
    env
  )

describe('replyToPipelinesRequest', () => {
  it("replies with a project repo's pipelines, cached for an hour, reading a private one as private", async () => {
    vi.mocked(fetchRepoPipelines).mockResolvedValue(REPO_PIPELINES)

    expect(await replyForRepo()).toEqual({
      status: 200,
      body: REPO_PIPELINES,
      maxAge: 3600,
    })
    expect(fetchRepoPipelines).toHaveBeenCalledWith(
      expect.anything(),
      PUBLIC_REPO,
      false
    )
    await replyForRepo(PRIVATE_REPO)
    expect(fetchRepoPipelines).toHaveBeenCalledWith(
      expect.anything(),
      PRIVATE_REPO,
      true
    )
  })

  it("refuses a repo that isn't a project's, and leaves other paths alone", async () => {
    expect(await replyForRepo('some-other-repo')).toMatchObject({
      status: 404,
    })
    expect(
      await replyToPipelinesRequest('/api/pipelines/a/b', ENV)
    ).toBeUndefined()
    expect(await replyToPipelinesRequest('/index.html', ENV)).toBeUndefined()
    expect(fetchRepoPipelines).not.toHaveBeenCalled()
  })

  it("replies with no pipelines, cached briefly, where there's no token or GitHub fails", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.mocked(fetchRepoPipelines).mockRejectedValue(
      new GitHubError('/repos', 403)
    )

    for (const [reason, env] of [
      ['no token', {}],
      ['GitHub fails', ENV],
    ] satisfies [string, PipelinesEnv][]) {
      expect(await replyForRepo(PUBLIC_REPO, env), reason).toMatchObject({
        status: 200,
        body: { pipelines: [] },
        maxAge: 300,
      })
    }
  })
})
