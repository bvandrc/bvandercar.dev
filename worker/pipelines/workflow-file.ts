import { escapeRegExp, isPlainObject, isString, uniq } from 'es-toolkit'
import { parse } from 'yaml'

/** A job as its workflow file declares it, and the names GitHub can give its runs. */
export type WorkflowJob = {
  /** Its id, the key `needs` names it by. */
  id: string
  /** The ids of the jobs it waits for. */
  needs: string[]
  /**
   * Every name GitHub gives its runs outright: its `name`, or its id, with
   * each `matrix` value its matrix gives filled in. A matrix job whose name
   * names no `matrix` value has its values added after, in parentheses, and
   * a job calling a reusable workflow has each of that one's jobs after a
   * slash, which `matchesJob` allows for.
   */
  names: string[]
  /** Matches the name a run takes from an expression only GitHub can work out; undefined where none is. */
  pattern?: RegExp
}

export type WorkflowFile = {
  /** The workflows whose runs trigger this one, through its `workflow_run` trigger. */
  after: string[]
  jobs: WorkflowJob[]
}

// A `${{ … }}` expression, capturing what's inside.
const EXPRESSION = /\$\{\{\s*(.*?)\s*\}\}/g

// An expression that only reads a matrix value, capturing the value's key.
const MATRIX_VALUE = /^matrix\.([\w-]+)$/

type MatrixCombo = Record<string, unknown>

/** Whether `combo` has every value `entry` gives it. */
const hasValues = (combo: MatrixCombo, entry: MatrixCombo) =>
  Object.entries(entry).every(([key, value]) => combo[key] === value)

/**
 * Every set of values a job's `strategy.matrix` runs it with, as GitHub works
 * them out: each combination of its lists, less its `exclude`s, and its
 * `include`s added to the ones they fit or else on their own.
 *
 * Undefined for a matrix GitHub works out from an expression.
 */
const getMatrixCombos = (matrix: unknown): MatrixCombo[] | undefined => {
  if (!isPlainObject(matrix)) {
    return
  }
  const { include, exclude, ...axes } = matrix
  if (!Object.values(axes).every(Array.isArray)) {
    return
  }
  const crossed = Object.entries(axes as Record<string, unknown[]>).reduce<
    MatrixCombo[]
  >(
    (partial, [key, values]) =>
      partial.flatMap((combo) =>
        values.map((value) => ({ ...combo, [key]: value }))
      ),
    [{}]
  )
  const excluded = Array.isArray(exclude) ? exclude.filter(isPlainObject) : []
  const combos = crossed.filter(
    (combo) => !excluded.some((entry) => hasValues(combo, entry))
  )
  const included = Array.isArray(include) ? include.filter(isPlainObject) : []
  // With no lists, the matrix is just its includes.
  if (Object.keys(axes).length === 0) {
    return included
  }
  for (const entry of included) {
    // An include joins every combination whose own values it agrees with,
    // adding its new ones, or else runs as one of its own.
    const axisValues = Object.fromEntries(
      Object.entries(entry).filter(([key]) => key in axes)
    )
    const fitting = combos.filter((combo) => hasValues(combo, axisValues))
    if (fitting.length === 0) {
      combos.push(entry)
    }
    for (const combo of fitting) {
      Object.assign(combo, entry)
    }
  }
  return combos
}

/** The names `title`, a job's name or id, gives its runs, and a pattern for any GitHub alone can fill in. */
const getJobNames = (
  title: string,
  matrix: unknown
): Pick<WorkflowJob, 'names' | 'pattern'> => {
  const expressions = [...title.matchAll(EXPRESSION)].map(([, inner]) => inner)
  if (expressions.length === 0) {
    return { names: [title] }
  }
  const combos = getMatrixCombos(matrix)
  if (combos && expressions.every((inner) => MATRIX_VALUE.test(inner))) {
    return {
      names: uniq(
        combos.map((combo) =>
          title.replace(EXPRESSION, (_, inner: string) =>
            String(combo[inner.replace(MATRIX_VALUE, '$1')] ?? '')
          )
        )
      ),
    }
  }
  const literals = title.split(EXPRESSION).filter((_, index) => index % 2 === 0)
  return {
    names: [],
    pattern: new RegExp(`^${literals.map(escapeRegExp).join('.*')}$`),
  }
}

/** A value that may be one string or a list of them, as a list of its strings. */
const toStrings = (value: unknown) =>
  (Array.isArray(value) ? value : [value]).filter(isString)

/**
 * A workflow file's jobs, what each waits for, and the names their runs can
 * take, and the workflows whose runs trigger it.
 *
 * Undefined for a file that isn't YAML, or has no jobs.
 */
export const parseWorkflowFile = (text: string): WorkflowFile | undefined => {
  let workflow: unknown
  try {
    workflow = parse(text)
  } catch {
    return
  }
  if (!isPlainObject(workflow) || !isPlainObject(workflow.jobs)) {
    return
  }
  const triggers = workflow.on
  const workflowRun = isPlainObject(triggers)
    ? triggers.workflow_run
    : undefined
  return {
    after: isPlainObject(workflowRun) ? toStrings(workflowRun.workflows) : [],
    jobs: Object.entries(workflow.jobs).map(([id, job]) => {
      const { name, needs, strategy } = isPlainObject(job) ? job : {}
      return {
        id,
        needs: toStrings(needs),
        ...getJobNames(
          name === undefined ? id : String(name),
          isPlainObject(strategy) ? strategy.matrix : undefined
        ),
      }
    }),
  }
}
