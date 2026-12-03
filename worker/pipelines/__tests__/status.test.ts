import { toPipelineStatus } from '../status'

describe('toPipelineStatus', () => {
  it("reads GitHub's status and conclusion as one status", () => {
    for (const [status, conclusion, expected] of [
      // Still going.
      ['in_progress', null, 'running'],
      ['queued', null, 'pending'],
      ['waiting', null, 'pending'],
      // Finished, by how.
      ['completed', 'success', 'success'],
      ['completed', 'failure', 'failure'],
      // Failed as surely as a failing step.
      ['completed', 'timed_out', 'failure'],
      ['completed', 'startup_failure', 'failure'],
      ['completed', 'cancelled', 'cancelled'],
      ['completed', 'skipped', 'skipped'],
      // Neither passed nor failed.
      ['completed', 'action_required', 'neutral'],
      // A conclusion GitHub adds later.
      ['completed', 'something_new', 'neutral'],
      ['completed', null, 'neutral'],
    ] as const) {
      expect(
        toPipelineStatus(status, conclusion),
        `${status}, ${conclusion}`
      ).toBe(expected)
    }
  })
})
