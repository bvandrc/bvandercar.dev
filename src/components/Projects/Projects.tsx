import { useState } from 'react'
import type { UrlHashTarget } from '@bvandrc/react-toolkit'

import { List } from '@/components/primitives/List'
import { Section, SubSection } from '@/components/Section'
import type {
  Project,
  ProjectSection,
} from '@/generated/profile/content/projects'
import { PROJECTS } from '@/generated/profile/content/projects'
import { SECTIONS } from '@/generated/profile/content/sections'
import { getAnchorId } from '@/lib/anchor-id'
import { cn } from '@/lib/cn'
import { asksForCharts } from './lib/charts-link'
import { ProjectCard } from './ProjectCard'

type GridLayout = 'PREVIEW' | 'PAIRS'

// A group with a live preview takes the full width, so the page inside it has
// room; the rest pair up from md.
const GRID_CLASSES = {
  PREVIEW: 'grid gap-4',
  PAIRS: 'grid gap-4 md:grid-cols-2',
} satisfies Record<GridLayout, string>

/** How a group's cards are laid out: full width where any has a live preview. */
const getGridLayout = (projects: Project[]): GridLayout =>
  projects.some(({ embed }) => embed) ? 'PREVIEW' : 'PAIRS'

/** A group's projects that get a card here: all but those marked `shownOnSite: false`, like this site's own. */
const getShownProjects = ({ projects }: ProjectSection) =>
  projects.filter(({ shownOnSite }) => shownOnSite !== false)

type ProjectsProps = {
  /** What the URL's `#` named, once the page has landed on it, whose card opens its counts' charts where it asks. */
  urlTarget: UrlHashTarget | undefined
}

export const Projects = ({ urlTarget }: ProjectsProps) => {
  // Every preview toggle pulses on each page visit, until any one is opened.
  const [previewOpened, setPreviewOpened] = useState(false)
  const chartsOpenFor =
    urlTarget && asksForCharts(urlTarget) ? urlTarget.id : undefined
  return (
    <Section
      glyph={SECTIONS.PROJECTS.glyph}
      title={SECTIONS.PROJECTS.title}
      data-testid="projects">
      {PROJECTS.map((group) => {
        const projects = getShownProjects(group)
        if (projects.length === 0) {
          return null
        }
        const layout = getGridLayout(projects)
        return (
          <SubSection
            key={group.title}
            // React Websites has its logo and no glyph; every other group, a glyph.
            icon={group.glyph ?? group.icon}
            title={group.title}>
            {group.intro && (
              <p
                className={cn(
                  'font-semibold text-ink-muted',
                  // A size down on a phone, like the page's own intro, so it
                  // reads below its heading rather than as another.
                  'text-sm sm:text-base'
                )}>
                {group.intro}
              </p>
            )}
            <List className={GRID_CLASSES[layout]}>
              {projects.map((project) => (
                <li key={project.repo}>
                  <ProjectCard
                    project={project}
                    centered={layout === 'PREVIEW'}
                    pulsePreview={!previewOpened}
                    onPreviewOpen={() => setPreviewOpened(true)}
                    openCounts={
                      chartsOpenFor !== undefined &&
                      getAnchorId(project.name) === chartsOpenFor
                    }
                  />
                </li>
              ))}
            </List>
          </SubSection>
        )
      })}
    </Section>
  )
}
