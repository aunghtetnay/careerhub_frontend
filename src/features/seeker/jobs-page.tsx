import { JobBoard } from '@/features/marketing/components/job-board'

/**
 * The portal's Jobs page — the same `JobBoard` as the public `/jobs`, inside
 * the portal chrome, with a third **Saved** tab (the saved-jobs section that
 * used to sit above the list). Search, filters and pages live in the URL.
 */
export function SeekerJobsPage() {
  return <JobBoard variant="portal" />
}
