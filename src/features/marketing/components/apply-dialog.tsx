import { useState, type ReactNode } from 'react'
import { FileText, Upload } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api-client'
import { useAuth } from '@/lib/auth-context'
import type { JobQuestion } from '@/features/admin/jobs/api'
import {
  resumeFileProblem,
  uploadResumeFile,
  useApplyToJob,
  useMyProfile,
  type UploadedResume,
} from '@/features/seeker/data/api'
import type { PublicJob } from '../data/jobs'

type CvChoice = 'profile' | 'upload'
type Step = 'cv' | 'questions'

/** Mirrors `MAX.screeningAnswer` on the API. */
const ANSWER_MAX = 1000

/** Client-side mirror of `checkScreeningAnswers` on the API, so a gap is
 * flagged on the question itself instead of as one 400 after submit. */
function answerProblem(question: JobQuestion, raw: string | undefined): string | null {
  const value = (raw ?? '').trim()
  if (!value) return question.required ? 'This question is required.' : null
  if (question.type === 'NUMBER' && !/^\d+(\.\d+)?$/.test(value)) {
    return 'Enter a number, e.g. 3'
  }
  return null
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return fallback
}

type ApplyDialogProps = {
  job: PublicJob
  open: boolean
  onOpenChange: (open: boolean) => void
  onApplied: () => void
}

/**
 * The job detail page's apply flow — a dialog instead of the old one-click
 * `POST`. Step 1 picks the CV (the profile one, or a file just for this
 * job); step 2, only when the job has screening questions, asks them. A job
 * with no questions submits straight from step 1.
 *
 * A new CV is uploaded to R2 only on submit, not on pick, so backing out of
 * the dialog never leaves an orphaned file. State survives closing and
 * reopening (the dialog isn't unmounted), so a half-answered form isn't
 * lost to a stray click outside.
 */
export function ApplyDialog({ job, open, onOpenChange, onApplied }: ApplyDialogProps) {
  const { data: profile, isLoading: profileLoading } = useMyProfile(open)
  const applyToJob = useApplyToJob()

  const [step, setStep] = useState<Step>('cv')
  const [cvChoice, setCvChoice] = useState<CvChoice>('profile')
  const [file, setFile] = useState<File | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [showAnswerErrors, setShowAnswerErrors] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  const hasQuestions = job.questions.length > 0
  const busy = uploading || applyToJob.isPending
  const profileCv = profile?.resumeFileName ?? null

  function cvProblem(): string | null {
    if (cvChoice !== 'upload') return null
    if (!file) return 'Choose a file to upload, or use your profile CV.'
    // The same check `uploadResumeFile` runs, done here so a wrong file is
    // caught on this step rather than after the questions are answered.
    return resumeFileProblem(file)
  }

  function goToQuestions() {
    const problem = cvProblem()
    setError(problem)
    if (!problem) setStep('questions')
  }

  async function submit() {
    const problem = cvProblem()
    if (problem) {
      setStep('cv')
      setError(problem)
      return
    }
    if (job.questions.some((question) => answerProblem(question, answers[question.id]))) {
      setShowAnswerErrors(true)
      return
    }
    setError(null)

    let resume: UploadedResume | undefined
    if (cvChoice === 'upload' && file) {
      setUploading(true)
      try {
        resume = await uploadResumeFile(file)
      } catch (uploadError) {
        setError(errorMessage(uploadError, "Couldn't upload your CV. Try again."))
        return
      } finally {
        setUploading(false)
      }
    }

    applyToJob.mutate(
      {
        jobId: job.id,
        resume,
        answers: job.questions
          .map((question) => ({ questionId: question.id, answer: (answers[question.id] ?? '').trim() }))
          .filter((entry) => entry.answer !== ''),
      },
      {
        onSuccess: () => {
          onOpenChange(false)
          onApplied()
        },
        onError: (applyError) =>
          setError(errorMessage(applyError, "Couldn't submit your application. Try again.")),
      },
    )
  }

  const submitLabel = uploading ? 'Uploading CV…' : applyToJob.isPending ? 'Submitting…' : 'Submit application'
  // `user` is null on the public board before sign-in; the apply button
  // there routes to login first, so an unknown verification state is not
  // this dialog's problem.
  const needsVerification = user !== null && !user.emailVerified

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      {/* Three rows: header and footer fixed, only the middle scrolls — so
          the action buttons stay reachable however many questions a job
          asks. `p-0 gap-0` hands the padding to each row instead. */}
      <DialogContent className="flex max-h-[min(44rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b px-6 pt-6 pb-4 pr-12">
          <DialogTitle className="text-base">Apply to {job.title}</DialogTitle>
          <DialogDescription className="text-[13px]">
            {job.companyName}
            {hasQuestions && ` · Step ${step === 'cv' ? 1 : 2} of 2`}
          </DialogDescription>
        </DialogHeader>

        {/* Stated up front rather than after the questions are answered —
            the API refuses this application with a 403, and finding that
            out at the end would waste the whole form. */}
        {needsVerification && (
          <p className="border-b border-amber-300/60 bg-amber-50 px-6 py-3 text-[13px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
            Confirm your email address before applying — check your inbox for the link, or use
            Resend on the banner at the top of the portal.
          </p>
        )}

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 py-5">
          {/* `min-w-0` on each fieldset: browsers default a fieldset to
              `min-width: min-content`, which let a long line widen the whole
              dialog and scroll it sideways. */}
          {step === 'cv' ? (
            <fieldset className="flex min-w-0 flex-col gap-2" disabled={busy}>
              <legend className="mb-2 text-[13px] font-medium">Which CV should we send?</legend>

              {profileLoading ? (
                <Skeleton className="h-14 w-full rounded-lg" />
              ) : (
                <CvOption
                  checked={cvChoice === 'profile'}
                  onSelect={() => setCvChoice('profile')}
                  title={profileCv ? 'Use my profile CV' : 'Apply without a CV'}
                  detail={
                    profileCv ??
                    "You haven't uploaded a CV to your profile. You can still apply, or upload one below."
                  }
                  icon={<FileText aria-hidden className="size-4" />}
                />
              )}

              <CvOption
                checked={cvChoice === 'upload'}
                onSelect={() => setCvChoice('upload')}
                title="Upload a new CV for this job"
                detail={file ? file.name : 'PDF or Word. Your profile CV stays as it is.'}
                icon={<Upload aria-hidden className="size-4" />}
              >
                {cvChoice === 'upload' && (
                  <Input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    aria-label="CV file"
                    className="mt-2 text-[13px]"
                    onChange={(event) => {
                      const picked = event.target.files?.[0] ?? null
                      setFile(picked)
                      setError(picked ? resumeFileProblem(picked) : null)
                    }}
                  />
                )}
              </CvOption>
            </fieldset>
          ) : (
            <fieldset className="flex min-w-0 flex-col gap-4" disabled={busy}>
              <legend className="mb-1 text-[13px] text-muted-foreground">
                A few questions from {job.companyName}.
              </legend>
              {job.questions.map((question, index) => (
                <QuestionField
                  key={question.id}
                  index={index}
                  question={question}
                  value={answers[question.id] ?? ''}
                  error={showAnswerErrors ? answerProblem(question, answers[question.id]) : null}
                  onChange={(value) => setAnswers((current) => ({ ...current, [question.id]: value }))}
                />
              ))}
            </fieldset>
          )}

          {error && <p className="mt-4 text-[13px] text-destructive">{error}</p>}
        </div>

        <DialogFooter className="border-t bg-background px-6 py-4">
          {step === 'questions' && (
            <Button
              type="button"
              variant="outline"
              className="text-[13px] sm:mr-auto"
              disabled={busy}
              onClick={() => setStep('cv')}
            >
              Back
            </Button>
          )}
          {step === 'cv' && hasQuestions ? (
            <Button type="button" className="text-[13px]" onClick={goToQuestions}>
              Next
            </Button>
          ) : (
            <Button
              type="button"
              className="text-[13px]"
              disabled={busy || needsVerification}
              onClick={() => void submit()}
            >
              {submitLabel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type CvOptionProps = {
  checked: boolean
  onSelect: () => void
  title: string
  detail: string
  icon: ReactNode
  children?: ReactNode
}

function CvOption({ checked, onSelect, title, detail, icon, children }: CvOptionProps) {
  return (
    <label
      className={`flex cursor-pointer flex-col rounded-lg border p-3 transition-colors ${
        checked ? 'border-foreground/40 bg-muted/50' : 'hover:bg-muted/30'
      }`}
    >
      <span className="flex items-start gap-3">
        <input
          type="radio"
          name="cv-choice"
          className="mt-1 accent-foreground"
          checked={checked}
          onChange={onSelect}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-1.5 text-[13px] font-medium">
            {icon}
            {title}
          </span>
          <span className="text-[12px] break-words text-muted-foreground">{detail}</span>
        </span>
      </span>
      {children}
    </label>
  )
}

type QuestionFieldProps = {
  index: number
  question: JobQuestion
  value: string
  error: string | null
  onChange: (value: string) => void
}

function QuestionField({ index, question, value, error, onChange }: QuestionFieldProps) {
  const id = `screening-${question.id}`
  const label = (
    <span className="text-[13px] font-medium">
      {index + 1}. {question.prompt}
      {question.required ? (
        <span aria-hidden className="text-destructive"> *</span>
      ) : (
        <span className="font-normal text-muted-foreground"> (optional)</span>
      )}
    </span>
  )

  // Yes/No and multiple choice are both "pick one" — same radio list, the
  // options for Yes/No are just fixed.
  if (question.type === 'YES_NO' || question.type === 'CHOICE') {
    const options = question.type === 'YES_NO' ? ['Yes', 'No'] : question.options
    return (
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex flex-col gap-2">
        <span id={`${id}-label`}>{label}</span>
        <div className={question.type === 'YES_NO' ? 'flex gap-2' : 'flex flex-col gap-1.5'}>
          {options.map((option) => (
            <label
              key={option}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-[13px] transition-colors ${
                value === option ? 'border-foreground/40 bg-muted/50' : 'hover:bg-muted/30'
              } ${question.type === 'YES_NO' ? 'flex-1' : ''}`}
            >
              <input
                type="radio"
                name={id}
                className="accent-foreground"
                checked={value === option}
                onChange={() => onChange(option)}
              />
              {option}
            </label>
          ))}
        </div>
        {error && <span className="text-[11px] text-destructive">{error}</span>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id}>{label}</label>
      {question.type === 'NUMBER' ? (
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          className="text-[13px]"
          value={value}
          aria-invalid={!!error}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Textarea
          id={id}
          rows={3}
          maxLength={ANSWER_MAX}
          className="text-[13px]"
          value={value}
          aria-invalid={!!error}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {error && <span className="text-[11px] text-destructive">{error}</span>}
    </div>
  )
}
