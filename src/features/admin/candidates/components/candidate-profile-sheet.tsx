import { PersonAvatar, StatusBadge, TagPill } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { useJobs } from '@/features/admin/jobs/api'
import { useInterviews } from '@/features/admin/interviews/api'
import { STATUS_TONE as INTERVIEW_STATUS_TONE } from '@/features/admin/interviews/components/interview-status-tone'
import { useOffers } from '@/features/admin/offers/api'
import { STATUS_TONE as OFFER_STATUS_TONE } from '@/features/admin/offers/components/offer-status-tone'
import type { Candidate } from '../api'
import { type PipelineStage, useApplicationResume, useCandidateProfile } from '../api'
import { stageLabel, usePipelineStageConfig } from '../pipeline-stage-config-api'
import { Rating } from './rating'
import { STAGE_TONE } from './stage-tone'
import { CandidateNotes } from './candidate-notes'
import { StageTimeline } from './stage-timeline'
import { StageStepper } from './stage-stepper'

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

function SectionHeading({ children }: { children: string }) {
  return (
    <h3 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  )
}

type CandidateProfileSheetProps = {
  candidate: Candidate | null
  /** Omitted → the stepper is read-only, which is what a role without hiring
   * write access gets. Present → every step on the rail is a move. */
  onMoveToStage?: (candidate: Candidate, stage: PipelineStage) => void
  onOpenChange: (open: boolean) => void
}

/**
 * The "candidate drawer" flagged as deliberately not built back in M2 — a
 * read-only summary, not an edit form. `candidate` stays non-null while the
 * sheet animates closed (Radix keeps rendering during the exit transition),
 * so the content only actually disappears once `open` goes false.
 *
 * Reads across three other feature modules' own APIs (jobs/interviews/
 * offers), the same "dashboard reads every other feature's data, owns none"
 * precedent — plus a dedicated `useCandidateProfile` for the seeker-portal
 * profile fields, only meaningful for a self-applied candidate.
 */
export function CandidateProfileSheet({
  candidate,
  onOpenChange,
  onMoveToStage,
}: CandidateProfileSheetProps) {
  const { companyId } = useCurrentCompany()
  const { data: stageConfig } = usePipelineStageConfig(companyId)
  const { data: jobs = [] } = useJobs(companyId)
  const { data: interviews = [] } = useInterviews(companyId)
  const { data: offers = [] } = useOffers(companyId)
  const hasProfile = candidate?.userId != null
  const { data: profile, isLoading: profileLoading } = useCandidateProfile(
    companyId,
    candidate?.id ?? '',
    hasProfile,
  )
  const { data: applicationResume } = useApplicationResume(
    companyId,
    candidate?.id ?? '',
    hasProfile,
  )

  const job = candidate?.jobId ? jobs.find((job) => job.id === candidate.jobId) : undefined
  const candidateInterviews = candidate
    ? interviews.filter((interview) => interview.candidateId === candidate.id)
    : []
  const candidateOffers = candidate
    ? offers.filter((offer) => offer.candidateId === candidate.id)
    : []

  return (
    <Sheet open={candidate !== null} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 sm:max-w-md">
        {candidate && (
          <>
            <SheetHeader className="border-b">
              <div className="flex items-center gap-3">
                <PersonAvatar
                  name={candidate.name}
                  imageUrl={profile?.avatarUrl}
                  className="size-9 text-[13px]"
                />
                <div className="min-w-0">
                  <SheetTitle className="truncate">{candidate.name}</SheetTitle>
                  <SheetDescription className="truncate">{candidate.email}</SheetDescription>
                </div>
              </div>
            </SheetHeader>

            <div className="flex flex-col gap-5 overflow-y-auto p-4 text-[13px]">
              <dl className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Stage</dt>
                  <dd>
                    <StatusBadge
                      label={stageLabel(stageConfig, candidate.stage)}
                      tone={STAGE_TONE[candidate.stage]}
                    />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Role applied for</dt>
                  <dd className="text-right font-medium">{candidate.role}</dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Department</dt>
                  <dd className="text-right font-medium">{candidate.department}</dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Source</dt>
                  <dd>
                    <TagPill label={candidate.source} />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Rating</dt>
                  <dd>
                    <Rating value={candidate.rating} />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Owner</dt>
                  <dd className="text-right font-medium">{candidate.owner}</dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Applied</dt>
                  <dd className="text-right font-medium">
                    {dateFormatter.format(new Date(candidate.createdAt))}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Last activity</dt>
                  <dd className="text-right font-medium">
                    {dateFormatter.format(new Date(candidate.lastActivity))}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Application id</dt>
                  <dd className="text-right font-medium text-muted-foreground">{candidate.id}</dd>
                </div>
              </dl>

              {job && (
                <div className="flex flex-col gap-2 border-t pt-4">
                  <SectionHeading>Applied job</SectionHeading>
                  <div className="flex flex-col gap-1">
                    <span className="font-medium">{job.title}</span>
                    <span className="text-muted-foreground">
                      {job.location} · {job.workMode} · {job.employmentType}
                    </span>
                  </div>
                </div>
              )}

              {candidate.screeningAnswers && candidate.screeningAnswers.length > 0 && (
                <div className="flex flex-col gap-2 border-t pt-4">
                  <SectionHeading>Screening answers</SectionHeading>
                  <dl className="flex flex-col gap-3">
                    {candidate.screeningAnswers.map((entry) => (
                      <div key={entry.questionId} className="flex flex-col gap-0.5">
                        <dt className="text-muted-foreground">{entry.prompt}</dt>
                        <dd className="font-medium break-words whitespace-pre-line">
                          {entry.type === 'NUMBER'
                            ? Number(entry.answer).toLocaleString('en-US')
                            : entry.answer}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {candidateInterviews.length > 0 && (
                <div className="flex flex-col gap-2 border-t pt-4">
                  <SectionHeading>Interviews</SectionHeading>
                  <ul className="flex flex-col gap-2">
                    {candidateInterviews.map((interview) => (
                      <li key={interview.id} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium">{interview.type}</div>
                          <div className="truncate text-muted-foreground">
                            {dateTimeFormatter.format(new Date(interview.scheduledAt))}
                          </div>
                        </div>
                        <StatusBadge
                          label={interview.status}
                          tone={INTERVIEW_STATUS_TONE[interview.status]}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t pt-4">
                <SectionHeading>Pipeline</SectionHeading>
                <StageStepper
                  current={candidate.stage}
                  onMove={onMoveToStage ? (stage) => onMoveToStage(candidate, stage) : undefined}
                />
              </div>

              {candidate.skills.length > 0 && (
                <div className="flex flex-col gap-2 border-t pt-4">
                  <SectionHeading>Skills</SectionHeading>
                  <div className="flex flex-wrap gap-1.5">
                    {candidate.skills.map((skill) => (
                      <span
                        key={skill}
                        className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-[12px] font-medium"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {candidateOffers.length > 0 && (
                <div className="flex flex-col gap-2 border-t pt-4">
                  <SectionHeading>Offers</SectionHeading>
                  <ul className="flex flex-col gap-2">
                    {candidateOffers.map((offer) => (
                      <li key={offer.id} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium">{moneyFormatter.format(offer.baseSalary)}</div>
                          <div className="truncate text-muted-foreground">
                            Starts {dateFormatter.format(new Date(offer.startDate))}
                          </div>
                        </div>
                        <StatusBadge label={offer.status} tone={OFFER_STATUS_TONE[offer.status]} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {hasProfile && (
                <div className="flex flex-col gap-3 border-t pt-4">
                  <SectionHeading>Profile & résumé</SectionHeading>
                  {profileLoading ? (
                    <div className="flex flex-col gap-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  ) : profile ? (
                    <dl className="flex flex-col gap-3">
                      {profile.headline && (
                        <p className="text-muted-foreground">{profile.headline}</p>
                      )}
                      {profile.position && (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-muted-foreground">Position</dt>
                          <dd className="text-right font-medium">{profile.position}</dd>
                        </div>
                      )}
                      {profile.expectedSalary != null && (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-muted-foreground">Expected salary</dt>
                          <dd className="text-right font-medium">
                            {profile.expectedSalary.toLocaleString('en-US')}{' '}
                            {profile.expectedSalaryCurrency} / month
                          </dd>
                        </div>
                      )}
                      {profile.phone && (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-muted-foreground">Phone</dt>
                          <dd className="text-right font-medium">{profile.phone}</dd>
                        </div>
                      )}
                      {profile.location && (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-muted-foreground">Location</dt>
                          <dd className="text-right font-medium">{profile.location}</dd>
                        </div>
                      )}
                      {profile.workAuthorization && (
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-muted-foreground">Work authorisation</dt>
                          <dd className="text-right font-medium">{profile.workAuthorization}</dd>
                        </div>
                      )}
                      {profile.links.length > 0 && (
                        <div className="flex flex-col gap-1">
                          <dt className="text-muted-foreground">Links</dt>
                          {profile.links.map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate underline underline-offset-4"
                            >
                              {link.label}
                            </a>
                          ))}
                        </div>
                      )}
                      {/* The CV sent with this application wins over the
                          profile's current one — it's what the candidate
                          chose for this job, and it doesn't change if they
                          replace their profile CV later. */}
                      {applicationResume?.url ? (
                        <div className="flex flex-col gap-1">
                          <Button variant="outline" size="sm" className="w-fit text-[13px]" asChild>
                            <a href={applicationResume.url} target="_blank" rel="noreferrer">
                              {applicationResume.fileName ?? 'Download CV'}
                            </a>
                          </Button>
                          <span className="text-[11px] text-muted-foreground">
                            Sent with this application
                          </span>
                        </div>
                      ) : profile.resumeUrl ? (
                        <Button variant="outline" size="sm" className="w-fit text-[13px]" asChild>
                          <a href={profile.resumeUrl} target="_blank" rel="noreferrer">
                            {profile.resumeFileName ?? 'Download résumé'}
                          </a>
                        </Button>
                      ) : (
                        <p className="text-muted-foreground">No résumé uploaded.</p>
                      )}
                    </dl>
                  ) : (
                    <p className="text-muted-foreground">Nothing filled in yet.</p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-3 border-t pt-4">
                <SectionHeading>Stage history</SectionHeading>
                <StageTimeline candidateId={candidate.id} />
              </div>

              <div className="flex flex-col gap-3 border-t pt-4">
                <SectionHeading>Notes</SectionHeading>
                <CandidateNotes candidateId={candidate.id} />
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
