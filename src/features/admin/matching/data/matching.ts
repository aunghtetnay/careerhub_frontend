/**
 * Hybrid Matching has **no mock data of its own** — same rule the dashboard
 * follows (see `dashboard/data/dashboard.ts`): every score here is derived
 * from `jobs` and `candidates`, so it can never disagree with either grid.
 *
 * "Hybrid" = one automated signal (keyword overlap on skill tags) blended
 * with one human signal (the recruiter's own rating), plus a smaller
 * automated department-fit term. A candidate has no `skills` field of their
 * own in the ATS mock — `inferredSkills()` reuses the tags of the job they
 * actually applied to (`candidate.role` already equals that job's `title`,
 * the same string-matching convention `dashboard.ts` and the interview/offer
 * mocks already rely on) rather than hand-authoring a second, parallel skills
 * list for all 30 candidates.
 */

import type { Candidate, PipelineStage } from '@/features/admin/candidates/api'
import type { Job } from '@/features/admin/jobs/api'

/** How much each signal contributes to the blended score. Skill overlap
 * (automated) carries the most weight, the recruiter's rating (human) is
 * second, department fit (automated) is a smaller tiebreaker. */
const WEIGHTS = { skill: 0.55, rating: 0.25, department: 0.2 }

/** Once someone is past screening for their *current* role, surfacing them
 * as a match for a different req would undercut a process already in
 * motion — this tool is for redirecting early-stage candidates, not poaching
 * someone about to get an offer. */
const ELIGIBLE_STAGES: PipelineStage[] = ['Applied', 'Screening']

/** Below this, a "match" is closer to noise than a recommendation. */
const MIN_SCORE = 40

export type Match = {
  candidate: Candidate
  score: number
  skillScore: number
  skillOverlap: string[]
  ratingScore: number
  departmentMatch: boolean
}

/**
 * A candidate's own skills when they have them — copied from their profile at
 * apply time, or typed in by a recruiter. Falls back to the tags of the job
 * they applied to for rows that predate the `skills` field (and for HR-added
 * candidates who never had a profile to copy from), which is what this scored
 * against before candidates could carry skills at all.
 */
function inferredSkills(candidate: Candidate, jobs: Job[]): string[] {
  if (candidate.skills.length > 0) return candidate.skills
  return appliedJob(candidate, jobs)?.tags ?? []
}

/**
 * The job a candidate actually applied to.
 *
 * Prefers the real `jobId` relation and only falls back to matching
 * `role` against a job title for rows that predate it. The string match
 * was the only thing here before, and it is wrong in both directions:
 * rename a requisition and its own applicants stop being recognised as
 * its applicants, and two requisitions sharing a title have their
 * applicants confused for each other.
 */
function appliedJob(candidate: Candidate, jobs: Job[]): Job | undefined {
  if (candidate.jobId) return jobs.find((job) => job.id === candidate.jobId)
  return jobs.find((job) => job.title === candidate.role)
}

/** Already in this requisition's pipeline — there is nothing to recommend. */
function alreadyApplied(candidate: Candidate, job: Job): boolean {
  // Same reasoning as `appliedJob`: the id is the fact, the title is a
  // copy of a string that can drift.
  if (candidate.jobId) return candidate.jobId === job.id
  return candidate.role === job.title
}

function scoreMatch(job: Job, candidate: Candidate, jobs: Job[]): Match {
  const skills = inferredSkills(candidate, jobs)
  const overlap = skills.filter((skill) => job.tags.includes(skill))
  const skillScore = job.tags.length === 0 ? 0 : Math.round((overlap.length / job.tags.length) * 100)
  const ratingScore = Math.round((candidate.rating / 5) * 100)
  const departmentMatch = candidate.department === job.department

  const score = Math.round(
    skillScore * WEIGHTS.skill +
      ratingScore * WEIGHTS.rating +
      (departmentMatch ? 100 : 0) * WEIGHTS.department,
  )

  return { candidate, score, skillScore, skillOverlap: overlap, ratingScore, departmentMatch }
}

/**
 * Ranked matches for one open job, excluding candidates already in its own
 * pipeline (there's nothing to "recommend" — they're already applying).
 * `jobs`/`candidates` (the current company's lists, from `useJobs`/
 * `useCandidates`) are parameters rather than module-level imports — there's
 * no synchronous global list to close over anymore, same reasoning
 * `dashboard.ts`'s `summarise` follows.
 */
export function matchesForJob(job: Job, jobs: Job[], candidates: Candidate[], limit = 8): Match[] {
  return rankForJob(job, jobs, candidates, limit).matches
}

/**
 * Why a candidate is not on the list.
 *
 * Returned alongside the matches because the screen used to say only "no
 * candidates clear the match bar", which is indistinguishable from the
 * feature being broken — and on a real pipeline it is the usual outcome.
 * Counting the reasons turns "this doesn't work" into "I can see why".
 */
export type MatchDiagnostics = {
  /** Everyone in the company, before any filter. */
  total: number
  alreadyApplied: number
  /** Past Screening, or terminal — this tool redirects early-stage people. */
  pastEarlyStages: number
  /** Eligible, but scored under the bar. */
  belowBar: number
  /** How many eligible candidates have a rating. The human half of
   * "hybrid" is worth nothing when nobody has been rated, which is the
   * single biggest reason scores come out low on a young account. */
  ratedCount: number
  eligibleCount: number
}

export type MatchResult = {
  matches: Match[]
  /** Eligible candidates that fell below the bar, best first. Shown only
   * when nothing qualifies, so the page is never a dead end — a recruiter
   * can see the tool ran and judge the near-misses themselves. */
  belowBar: Match[]
  diagnostics: MatchDiagnostics
}

export function rankForJob(
  job: Job,
  jobs: Job[],
  candidates: Candidate[],
  limit = 8,
): MatchResult {
  const notApplied = candidates.filter((candidate) => !alreadyApplied(candidate, job))
  const eligible = notApplied.filter((candidate) => ELIGIBLE_STAGES.includes(candidate.stage))
  const scored = eligible
    .map((candidate) => scoreMatch(job, candidate, jobs))
    .sort((a, b) => b.score - a.score)

  const matches = scored.filter((match) => match.score >= MIN_SCORE).slice(0, limit)

  return {
    matches,
    belowBar: scored.filter((match) => match.score < MIN_SCORE).slice(0, 3),
    diagnostics: {
      total: candidates.length,
      alreadyApplied: candidates.length - notApplied.length,
      pastEarlyStages: notApplied.length - eligible.length,
      belowBar: scored.length - matches.length,
      ratedCount: eligible.filter((candidate) => candidate.rating > 0).length,
      eligibleCount: eligible.length,
    },
  }
}

export type MatchTier = 'Strong match' | 'Good match' | 'Fair match'

export function matchTier(score: number): MatchTier {
  if (score >= 80) return 'Strong match'
  if (score >= 60) return 'Good match'
  return 'Fair match'
}
