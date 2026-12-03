import { useEffect, useState } from 'react'

import { getPipelinesPath, type RepoPipelines } from '~/pipelines'

/**
 * `repo`'s pipelines, from the site's `/api/pipelines`, once they load.
 *
 * Undefined until then, and where they fail to load, which the page shows
 * nothing for.
 */
export const useRepoPipelines = (repo: string) => {
  const [pipelines, setPipelines] = useState<RepoPipelines>()
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}${getPipelinesPath(repo)}`, {
      signal: controller.signal,
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<RepoPipelines>) : undefined
      )
      .then(setPipelines)
      // Aborted as the card unmounts, or failed, which shows nothing either way.
      .catch(() => undefined)
    return () => controller.abort()
  }, [repo])
  return pipelines
}
