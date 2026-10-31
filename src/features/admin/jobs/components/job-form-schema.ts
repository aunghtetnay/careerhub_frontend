import { z } from 'zod'
import {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  MAX_SCREENING_QUESTIONS,
  SALARY_CURRENCIES,
  SCREENING_OPTION_MAX,
  SCREENING_PROMPT_MAX,
  SCREENING_QUESTION_TYPES,
  WORK_MODES,
  type NewJobInput,
} from '../api'

// Split out of `job-form.tsx` — `react-refresh/only-export-components`
// requires a file exporting a component to export *only* components, the
// same rule M8/M13 already hit for a lookup `Record`/an auth context sharing
// a file with a component; same fix here, extraction rather than a
// suppression comment.
// Upper bounds, matching `CreateJobDto`/`UpdateJobDto` on the API exactly.
// Without them a posting could carry a 500-character unbroken title, which is
// what broke the public board's card layout. The API rejects those now; these
// mirror the same numbers so a recruiter sees an inline message as they type
// instead of a 400 on save.
export const TITLE_MAX = 120
export const DEPARTMENT_MAX = 60
export const LOCATION_MAX = 120
export const TAG_MAX = 40
export const REQUIREMENT_MAX = 200

/** One screening question. Blank options are dropped and non-`CHOICE`
 * questions lose theirs entirely on the way out, so a recruiter can switch a
 * question's type back and forth without stray options reaching the API.
 * `JobsService.normalizeQuestions` enforces the same rules server-side. */
const questionSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .min(2, 'Write the question')
      .max(SCREENING_PROMPT_MAX, `At most ${SCREENING_PROMPT_MAX} characters`),
    type: z.enum(SCREENING_QUESTION_TYPES),
    options: z.array(
      z.string().trim().max(SCREENING_OPTION_MAX, `At most ${SCREENING_OPTION_MAX} characters`),
    ),
    required: z.boolean(),
  })
  .transform((question) => ({
    ...question,
    options:
      question.type === 'CHOICE' ? Array.from(new Set(question.options.filter(Boolean))) : [],
  }))
  .refine((question) => question.type !== 'CHOICE' || question.options.length >= 2, {
    message: 'Add at least two different options',
    path: ['options'],
  })

export const jobFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'At least 2 characters')
    .max(TITLE_MAX, `At most ${TITLE_MAX} characters`),
  department: z
    .string()
    .trim()
    .min(2, 'At least 2 characters')
    .max(DEPARTMENT_MAX, `At most ${DEPARTMENT_MAX} characters`),
  location: z
    .string()
    .trim()
    .min(2, 'At least 2 characters')
    .max(LOCATION_MAX, `At most ${LOCATION_MAX} characters`),
  workMode: z.enum(WORK_MODES),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  status: z.enum(JOB_STATUSES),
  openings: z.coerce.number().int().min(1, 'At least 1 opening'),
  // Both optional: a posting may quote a floor, a ceiling, neither, or a full
  // band. Empty string is how a cleared number input arrives, so it maps to
  // `null` rather than `NaN`.
  salaryMin: z
    .union([z.literal(''), z.coerce.number().int().min(0)])
    .transform((value) => (value === '' ? null : value)),
  salaryMax: z
    .union([z.literal(''), z.coerce.number().int().min(0)])
    .transform((value) => (value === '' ? null : value)),
  salaryCurrency: z.enum(SALARY_CURRENCIES),
  // Not validated as "must be in the future" here, deliberately. The API
  // only rejects a date that *changes* to the past, so that a job whose
  // deadline has already passed stays editable — the form posts the whole
  // object back, stored date included. A client rule that fired on the
  // stored value would make those jobs impossible to touch.
  closingDate: z
    .string()
    .trim()
    .transform((value) => (value === '' ? null : value)),
  // One comma-separated field on screen; split into the array the API wants
  // in `job-form.tsx`, so the per-tag limit is checked on the split values.
  tags: z
    .string()
    .trim()
    .refine(
      (value) =>
        value
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .every((tag) => tag.length <= TAG_MAX),
      `Each tag must be at most ${TAG_MAX} characters`,
    ),
  requirements: z.array(
    z.string().trim().min(1).max(REQUIREMENT_MAX, `At most ${REQUIREMENT_MAX} characters`),
  ),
  questions: z
    .array(questionSchema)
    .max(MAX_SCREENING_QUESTIONS, `At most ${MAX_SCREENING_QUESTIONS} questions`),
})
  // Cross-field, so it lives here rather than on either bound. Mirrors
  // `JobsService.assertSalaryRange`, which is the real enforcement.
  .refine(
    (values) =>
      values.salaryMin == null || values.salaryMax == null || values.salaryMin <= values.salaryMax,
    { message: 'Minimum cannot be above the maximum', path: ['salaryMax'] },
  )

// `openings` is coerced from a string input to a number output, so the form's
// input shape and the validated output shape differ — RHF's third generic
// tells `handleSubmit` to hand the callback the coerced (output) values.
export type JobFormInput = z.input<typeof jobFormSchema>
export type JobFormValues = z.output<typeof jobFormSchema>

export function jobToFormInput(job: NewJobInput): JobFormInput {
  return {
    ...job,
    tags: job.tags.join(', '),
    requirements: job.requirements,
    salaryMin: job.salaryMin ?? '',
    salaryMax: job.salaryMax ?? '',
    // The API sends a full ISO instant; `<input type="date">` wants the day.
    closingDate: job.closingDate ? job.closingDate.slice(0, 10) : '',
    // Listed field by field: a loaded `JobQuestion` also carries `id` (and
    // the API's `order`/`jobId`), which the API's DTO would reject on save.
    questions: job.questions.map(({ prompt, type, options, required }) => ({
      prompt,
      type,
      options,
      required,
    })),
  }
}

export const emptyJobFormInput: JobFormInput = {
  title: '',
  department: '',
  location: '',
  workMode: 'Hybrid',
  employmentType: 'Full-time',
  status: 'Draft',
  openings: 1,
  salaryMin: '',
  salaryMax: '',
  salaryCurrency: 'MMK',
  closingDate: '',
  tags: '',
  requirements: [],
  questions: [],
}
