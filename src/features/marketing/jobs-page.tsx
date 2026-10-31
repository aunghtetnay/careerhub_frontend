import { JobBoard } from './components/job-board'

/**
 * The public job board. Everything — search hero, filters, sort, paging, and
 * for a signed-in candidate the All / Recommended tabs and match badges —
 * lives in `JobBoard`, shared with the portal's `/portal/jobs` so the two
 * pages are one UI. A visitor gets the plain board.
 */
export function PublicJobsPage() {
  return <JobBoard variant="public" />
}
