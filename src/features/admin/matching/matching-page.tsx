import { useState } from 'react'
import { Link } from 'react-router-dom'

import { cn } from '@/lib/utils'
import { PersonAvatar, StatusBadge, TagPillGroup } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import { SectionCard } from '@/components/section-card'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useCandidates } from '@/features/admin/candidates/api'
import { STAGE_TONE } from '@/features/admin/candidates/components/stage-tone'
import { stageLabel, usePipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import { useJobs } from '@/features/admin/jobs/api'
import { TIER_BAR, TIER_TONE } from './components/tier-tone'
import { matchTier, rankForJob, type Match, type MatchDiagnostics } from './data/matching'

/**
 * New screen, not in the original nine-route plan — sits between Job
 * Management and Candidate Pipeline in the sidebar because that's where it
 * acts in the hiring flow: after a req is open, before a candidate has
 * committed past screening for whatever role they actually applied to.
 *
 * "Hybrid" = one automated signal (skill-tag overlap) blended with one human
 * signal (the recruiter's own rating) — see `data/matching.ts` for the
 * weights and why the tool only looks at early-stage candidates.
 */
export function MatchingPage() {
  const { companyId } = useCurrentCompany()
  const { data: companyJobs = [] } = useJobs(companyId)
  const { data: companyCandidates = [] } = useCandidates(companyId)
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  const openJobs = companyJobs.filter((job) => job.status === 'Open')

  const [selectedJobId, setSelectedJobId] = useState(openJobs[0]?.id)
  const selectedJob = openJobs.find((job) => job.id === selectedJobId) ?? openJobs[0]
  const { matches, belowBar, diagnostics } = selectedJob
    ? rankForJob(selectedJob, companyJobs, companyCandidates)
    : { matches: [], belowBar: [], diagnostics: null }

  return (
    <>
      <PageHeader
        title="Hybrid Matching"
        description="Blends automated skill-tag overlap with recruiter ratings to surface early-stage candidates worth a second look for an open role."
      />

      {!selectedJob ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">
          No open requisitions to match against right now.
        </p>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <aside className="lg:w-72 lg:shrink-0">
            <p className="pb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Open requisitions
            </p>
            <div className="flex max-h-[560px] flex-col gap-1 overflow-y-auto pr-1">
              {openJobs.map((job) => {
                const isActive = job.id === selectedJob.id
                return (
                  <button
                    key={job.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setSelectedJobId(job.id)}
                    className={cn(
                      'flex flex-col items-start rounded-lg px-3 py-2 text-left transition-colors',
                      isActive
                        ? 'bg-card text-foreground shadow-sm ring-1 ring-border'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                    )}
                  >
                    <span className="text-[13px] font-medium">{job.title}</span>
                    <span className="text-[11px]">
                      {job.department} · {job.location}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <SectionCard
              title={selectedJob.title}
              description={`${selectedJob.department} · ${selectedJob.location} · ${matches.length} match${matches.length === 1 ? '' : 'es'} found`}
              action={<TagPillGroup labels={selectedJob.tags} max={selectedJob.tags.length} />}
            >
              {matches.length === 0 && diagnostics ? (
                <NoMatches diagnostics={diagnostics} belowBar={belowBar} />
              ) : (
                <ul className="flex flex-col gap-4">
                  {matches.map(({ candidate, score, skillOverlap, departmentMatch }) => {
                    const tier = matchTier(score)
                    return (
                      <li
                        key={candidate.id}
                        className="flex items-start justify-between gap-4 border-b pb-4 last:border-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <PersonAvatar name={candidate.name} className="mt-0.5 size-8 text-[11px]" />
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium">{candidate.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              Currently: {candidate.role}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                              <StatusBadge
                                label={stageLabel(stageConfig, candidate.stage)}
                                tone={STAGE_TONE[candidate.stage]}
                              />
                              {departmentMatch && (
                                <span className="text-[11px] text-muted-foreground">
                                  Same department
                                </span>
                              )}
                            </div>
                            {skillOverlap.length > 0 && (
                              <div className="pt-1.5">
                                <TagPillGroup labels={skillOverlap} />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <StatusBadge label={tier} tone={TIER_TONE[tier]} />
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                              <div
                                className={cn('h-full rounded-full', TIER_BAR[tier])}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                            <span className="text-[11px] tabular-nums text-muted-foreground">
                              {score}
                            </span>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </SectionCard>

            <div className="flex justify-end pt-4">
              <Button asChild variant="outline" size="sm" className="text-[13px]">
                <Link to="/admin/candidates">Open Candidate Pipeline</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

/**
 * Why the list is empty.
 *
 * It used to say only "no candidates clear the match bar", which on a young
 * account is the usual outcome and is indistinguishable from the feature
 * being broken — which is exactly how it was reported. Naming the filter
 * that removed everyone turns it into something a recruiter can act on,
 * and the near-misses below mean the page is never a dead end.
 */
function NoMatches({
  diagnostics,
  belowBar,
}: {
  diagnostics: MatchDiagnostics
  belowBar: Match[]
}) {
  const reasons: string[] = []
  if (diagnostics.alreadyApplied > 0) {
    reasons.push(
      `${diagnostics.alreadyApplied} already applied to this role`,
    )
  }
  if (diagnostics.pastEarlyStages > 0) {
    reasons.push(
      `${diagnostics.pastEarlyStages} are past screening or already closed`,
    )
  }
  if (diagnostics.belowBar > 0) {
    reasons.push(`${diagnostics.belowBar} scored below the match bar`)
  }

  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex flex-col gap-1.5">
        <p className="text-[13px] font-medium">No candidates to suggest for this role.</p>
        {reasons.length > 0 ? (
          <p className="text-[12.5px] text-muted-foreground">
            Of {diagnostics.total} candidates: {reasons.join(', ')}.
          </p>
        ) : (
          <p className="text-[12.5px] text-muted-foreground">
            There are no other candidates in the pipeline yet.
          </p>
        )}
        {/* The single most common reason scores come out low, and the one
            thing the recruiter can actually fix. */}
        {diagnostics.eligibleCount > 0 && diagnostics.ratedCount === 0 && (
          <p className="text-[12.5px] text-muted-foreground">
            None of the early-stage candidates have been rated yet — half of the score is the
            recruiter's own rating, so matches stay low until someone stars them.
          </p>
        )}
      </div>

      {belowBar.length > 0 && (
        <div className="flex flex-col gap-2 border-t pt-3">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Closest, below the bar
          </p>
          <ul className="flex flex-col gap-1.5">
            {belowBar.map(({ candidate, score }) => (
              <li
                key={candidate.id}
                className="flex items-center justify-between gap-3 text-[12.5px]"
              >
                <span className="min-w-0 truncate">
                  {candidate.name}
                  <span className="text-muted-foreground"> · {candidate.role}</span>
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">{score}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
