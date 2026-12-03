const API_URL = 'https://api.github.com'

// GitHub refuses a request with no User-Agent, which a Worker's fetch doesn't
// send by itself.
const USER_AGENT = 'bvandercar.dev'

/** A GitHub API request that didn't succeed, with the status GitHub gave. */
export class GitHubError extends Error {
  readonly status: number

  constructor(path: string, status: number) {
    super(`GitHub answered ${status} for ${path}`)
    this.status = status
  }
}

export type GitHubClient = ReturnType<typeof createGitHubClient>

/**
 * Reads GitHub's REST API with `token`: `getJson` for an endpoint's JSON,
 * and `getText` for a file's raw text.
 *
 * Each throws a `GitHubError` for a response that isn't a success.
 */
export const createGitHubClient = (token: string) => {
  const get = async (path: string, accept: string) => {
    const response = await fetch(`${API_URL}${path}`, {
      headers: {
        Accept: accept,
        Authorization: `Bearer ${token}`,
        'User-Agent': USER_AGENT,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
    if (!response.ok) {
      throw new GitHubError(path, response.status)
    }
    return response
  }
  return {
    getJson: async <T>(path: string) =>
      (await get(path, 'application/vnd.github+json')).json() as Promise<T>,
    getText: async (path: string) =>
      (await get(path, 'application/vnd.github.raw+json')).text(),
  }
}
