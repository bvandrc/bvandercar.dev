import { useState } from 'react'
import { objectKeys } from 'ts-extras'
import type { UndefinedOnPartial } from 'type-fest'

import {
  type ActivityHistory,
  CHART_PERIOD_DAYS,
  type ChartPeriod,
} from '~/counts'
import { ActivityChart } from './ActivityChart'
import { DownloadsChart, type DownloadsChartProps } from './DownloadsChart'
import { type DaySpan, getLastDaysSpan, panSpan, zoomSpan } from './lib/spans'
import { PeriodSwitch } from './PeriodSwitch'
import type { RunningTotalChartViewProps } from './RunningTotalChart'
import {
  VersionDownloadsChart,
  type VersionDownloadsChartProps,
} from './VersionDownloadsChart'

export type ProjectChartsProps = Pick<
  RunningTotalChartViewProps,
  'releases'
> & {
  /** The dates both charts span, zoomed all the way out */
  span: DaySpan
  /** The period the charts open on, all time unless given */
  initialPeriod?: ChartPeriod
  /** The history whose commits it charts */
  activity?: ActivityHistory | undefined
  /** The history whose merged PRs it charts */
  prs?: ActivityHistory | undefined
  /** The downloads it charts, the registry they're from, if only one, and each version's, where counted for two or more */
  downloads?:
    | (Pick<DownloadsChartProps, 'history' | 'registry'> &
        UndefinedOnPartial<
          Partial<Pick<VersionDownloadsChartProps, 'versionDownloads'>>
        >)
    | undefined
}

/**
 * A project's commits chart, merged PRs chart, then its package's downloads
 * chart, whichever it has, sharing one span, zoom, and set of releases, and
 * last its package's downloads by version, where counted.
 *
 * Buttons below switch them all between all time and the last year, 90
 * days, or 30 days: the line charts zoom to the period, and the versions bar
 * its downloads. A period reaching back past where the line charts start
 * would show the same as all time, so it's left out, and with none left, so
 * are the buttons. Mounted with the tooltip it sits in,
 * so each opening starts on `initialPeriod`, or all time where that's left
 * out.
 * Loaded on its own, with the histories it charts, the first time a
 * project's counts are hovered, so neither the charts' code, gestures
 * included, nor their data is in the page's first load.
 */
export const ProjectCharts = ({
  activity,
  prs,
  downloads,
  span: fullSpan,
  initialPeriod = 'ALL',
  releases,
}: ProjectChartsProps) => {
  // All time, and each period shorter than it, which would otherwise show
  // the same.
  const periods = objectKeys(CHART_PERIOD_DAYS).filter(
    (key) => key === 'ALL' || getLastDaysSpan(fullSpan, CHART_PERIOD_DAYS[key])
  )
  const openingPeriod = periods.includes(initialPeriod) ? initialPeriod : 'ALL'
  // Shared by both charts, so a release stays lined up across them as they zoom.
  const [zoomedSpan, setZoomedSpan] = useState(() =>
    getLastDaysSpan(fullSpan, CHART_PERIOD_DAYS[openingPeriod])
  )
  // A zoom or pan leaves it chosen, as what the versions bar.
  const [period, setPeriod] = useState(openingPeriod)
  /** Zooms every chart to `next`'s last days, all the way out for all time. */
  const choosePeriod = (next: ChartPeriod) => {
    setPeriod(next)
    setZoomedSpan(getLastDaysSpan(fullSpan, CHART_PERIOD_DAYS[next]))
  }
  // Each from the span before, so gestures landing in one frame build on
  // each other rather than all starting from the same one.
  /** Zooms both charts around a time under the pointer, scaling their width by `factor`. */
  const zoom = (anchor: number, factor: number) =>
    setZoomedSpan((previous) =>
      zoomSpan(previous ?? fullSpan, fullSpan, anchor, factor)
    )
  /** Moves both zoomed-in charts `delta` milliseconds later. */
  const pan = (delta: number) =>
    setZoomedSpan((previous) => panSpan(previous, fullSpan, delta))
  const shared = {
    releases,
    span: zoomedSpan ?? fullSpan,
    zoomed: zoomedSpan !== undefined,
    onZoom: zoom,
    onPan: pan,
  } satisfies RunningTotalChartViewProps
  return (
    <div className="flex flex-col gap-3">
      {activity && (
        <ActivityChart activity={activity} kind="commits" {...shared} />
      )}
      {prs && <ActivityChart activity={prs} kind="prs" {...shared} />}
      {downloads && (
        <DownloadsChart
          history={downloads.history}
          registry={downloads.registry}
          {...shared}
        />
      )}
      {downloads?.versionDownloads && (
        <VersionDownloadsChart
          versionDownloads={downloads.versionDownloads}
          period={period}
        />
      )}
      {periods.length > 1 && (
        <PeriodSwitch
          periods={periods}
          period={period}
          onChange={choosePeriod}
        />
      )}
    </div>
  )
}
