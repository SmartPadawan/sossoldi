// Apart from localDay.ts because scripts/instance.ts (Node) uses them too.

/** What the app says on a special day: Home greeting ({nome}) and lines after saving. */
export interface DayTexts {
  greeting: readonly string[]
  saved: readonly string[]
}

/**
 * The local patron's day: every installation can have its own, with its own
 * jokes. It is the optional repository variable FESTA_LOCALE (SETUP.md §18),
 * passed by scripts/prepare-deploy.ts as VITE_LOCAL_DAY.
 */
export interface LocalDay extends DayTexts {
  /** "MM-DD". */
  day: string
}
