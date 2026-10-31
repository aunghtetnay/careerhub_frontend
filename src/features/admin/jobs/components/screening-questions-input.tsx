import { Plus, Trash2, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  MAX_SCREENING_QUESTIONS,
  SCREENING_QUESTION_TYPES,
  SCREENING_QUESTION_TYPE_LABELS,
  type JobQuestionInput,
  type ScreeningQuestionType,
} from '../api'

/** One-click starting points for the questions recruiters ask most — the
 * LinkedIn-style "experience / salary / availability" set. Each is a plain
 * editable question once added. */
const SUGGESTED_QUESTIONS: { label: string; question: JobQuestionInput }[] = [
  {
    label: 'Years of experience',
    question: {
      prompt: 'How many years of relevant work experience do you have?',
      type: 'NUMBER',
      options: [],
      required: true,
    },
  },
  {
    label: 'Expected salary',
    question: {
      prompt: 'What is your expected monthly salary?',
      type: 'NUMBER',
      options: [],
      required: true,
    },
  },
  {
    label: 'Notice period',
    question: {
      prompt: 'How soon could you start?',
      type: 'CHOICE',
      options: ['Immediately', 'Within 2 weeks', 'Within 1 month', 'More than 1 month'],
      required: true,
    },
  },
  {
    label: 'Work authorisation',
    question: {
      prompt: 'Are you legally allowed to work in this location?',
      type: 'YES_NO',
      options: [],
      required: true,
    },
  },
]

const BLANK_QUESTION: JobQuestionInput = { prompt: '', type: 'TEXT', options: [], required: true }

type ScreeningQuestionsInputProps = {
  value: JobQuestionInput[]
  onChange: (next: JobQuestionInput[]) => void
  /** Validation message for question `index`, if any. */
  errorFor: (index: number) => string | undefined
}

/**
 * The job form's "Screening questions" builder — what the apply dialog on
 * `/jobs/:jobId` later asks. A controlled list like `RequirementListInput`,
 * but each row is a small card (prompt, type, required, and options for a
 * multiple-choice question) rather than one line of text.
 */
export function ScreeningQuestionsInput({ value, onChange, errorFor }: ScreeningQuestionsInputProps) {
  const atLimit = value.length >= MAX_SCREENING_QUESTIONS
  const usedPrompts = new Set(value.map((question) => question.prompt))

  function update(index: number, patch: Partial<JobQuestionInput>) {
    onChange(value.map((question, i) => (i === index ? { ...question, ...patch } : question)))
  }

  function changeType(index: number, type: ScreeningQuestionType) {
    const current = value[index]
    // Seed two empty options the first time a question becomes multiple
    // choice, so there's somewhere to type straight away.
    const options =
      type === 'CHOICE' && current.options.length === 0 ? ['', ''] : current.options
    update(index, { type, options })
  }

  function add(question: JobQuestionInput) {
    if (atLimit) return
    onChange([...value, { ...question, options: [...question.options] }])
  }

  return (
    <div className="flex flex-col gap-3">
      {value.length === 0 && (
        <p className="rounded-md border border-dashed px-3 py-3 text-[13px] text-muted-foreground">
          No questions — candidates apply with just their CV. Add questions to screen applicants
          before they reach your pipeline.
        </p>
      )}

      {value.map((question, index) => {
        const error = errorFor(index)
        return (
          <div key={index} className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
            <div className="flex items-start gap-2">
              <span className="mt-2 w-5 shrink-0 text-[12px] font-medium text-muted-foreground">
                {index + 1}.
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
                <Input
                  aria-label={`Question ${index + 1}`}
                  className="min-w-0 flex-1 bg-background text-[13px]"
                  placeholder="e.g. How many years of experience do you have?"
                  value={question.prompt}
                  aria-invalid={!!error}
                  onChange={(event) => update(index, { prompt: event.target.value })}
                />
                <Select
                  value={question.type}
                  onValueChange={(type) => changeType(index, type as ScreeningQuestionType)}
                >
                  <SelectTrigger
                    aria-label={`Answer type for question ${index + 1}`}
                    className="w-full bg-background text-[13px] sm:w-40"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SCREENING_QUESTION_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-[13px]">
                        {SCREENING_QUESTION_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0 text-muted-foreground"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">Remove question {index + 1}</span>
              </Button>
            </div>

            {question.type === 'CHOICE' && (
              <div className="flex flex-col gap-1.5 pl-7">
                {question.options.map((option, optionIndex) => (
                  <div key={optionIndex} className="flex items-center gap-2">
                    <span aria-hidden className="size-3 shrink-0 rounded-full border" />
                    <Input
                      aria-label={`Option ${optionIndex + 1} for question ${index + 1}`}
                      className="h-8 bg-background text-[13px]"
                      placeholder={`Option ${optionIndex + 1}`}
                      value={option}
                      onChange={(event) =>
                        update(index, {
                          options: question.options.map((existing, i) =>
                            i === optionIndex ? event.target.value : existing,
                          ),
                        })
                      }
                    />
                    <button
                      type="button"
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                      onClick={() =>
                        update(index, {
                          options: question.options.filter((_, i) => i !== optionIndex),
                        })
                      }
                    >
                      <X className="size-3.5" />
                      <span className="sr-only">Remove option {optionIndex + 1}</span>
                    </button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-fit text-[12px]"
                  onClick={() => update(index, { options: [...question.options, ''] })}
                >
                  <Plus className="size-3.5" />
                  Add option
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pl-7">
              {error ? (
                <span className="text-[11px] text-destructive">{error}</span>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Switch
                  id={`question-${index}-required`}
                  checked={question.required}
                  onCheckedChange={(required) => update(index, { required })}
                />
                <Label htmlFor={`question-${index}-required`} className="text-[12px] font-normal">
                  Required
                </Label>
              </div>
            </div>
          </div>
        )
      })}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-[13px]"
          disabled={atLimit}
          onClick={() => add(BLANK_QUESTION)}
        >
          <Plus className="size-4" />
          Add question
        </Button>
        {SUGGESTED_QUESTIONS.filter(({ question }) => !usedPrompts.has(question.prompt)).map(
          ({ label, question }) => (
            <Button
              key={label}
              type="button"
              variant="ghost"
              size="sm"
              className="text-[12px] text-muted-foreground"
              disabled={atLimit}
              onClick={() => add(question)}
            >
              <Plus className="size-3.5" />
              {label}
            </Button>
          ),
        )}
      </div>
      {atLimit && (
        <p className="text-[11px] text-muted-foreground">
          Up to {MAX_SCREENING_QUESTIONS} questions per job.
        </p>
      )}
    </div>
  )
}
