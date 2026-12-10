import type { DownloadHistory } from '~/counts'
import { describeWeeklyDownloads } from '../weekly-downloads'

// 5, 1,200, then 12 downloads a week ending Mar 24, the first cut short by a
// publish on Mar 6.
const HISTORY = {
  firstDay: '2026-03-06',
  lastDay: '2026-03-24',
  daily: [
    1, 1, 1, 1, 1, 200, 300, 100, 200, 100, 200, 100, 2, 2, 2, 2, 2, 1, 1,
  ],
} satisfies DownloadHistory

describe('describeWeeklyDownloads', () => {
  it('describes the downloads, named by registry as written in a sentence, peaking in the busiest of its weeks, counted back from the last day', () => {
    expect(describeWeeklyDownloads(HISTORY, 'pypi')).toMatch(
      /^Weekly PyPI downloads .*, peaking at 1,200 in the week of Mar 11, 2026$/
    )
  })
})
