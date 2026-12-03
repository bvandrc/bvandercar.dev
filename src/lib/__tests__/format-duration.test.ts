import { formatDuration } from '../format-duration'

describe('formatDuration', () => {
  it('reads seconds, minutes, and hours, dropping seconds past an hour', () => {
    for (const [seconds, expected] of [
      // Under a minute.
      [0, '0s'],
      [43, '43s'],
      // On the minute, which still says its seconds.
      [60, '1m 0s'],
      [101, '1m 41s'],
      // Past an hour, where seconds no longer matter.
      [3725, '1h 2m'],
    ] as const) {
      expect(formatDuration(seconds), String(seconds)).toBe(expected)
    }
  })
})
