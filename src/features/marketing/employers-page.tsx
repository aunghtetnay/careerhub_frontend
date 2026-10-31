import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api-client'
import { useCreateDemoRequest } from './data/demo-requests'
import { GRADIENT_TONES, usePublicJobFacets } from './data/jobs'

const STATS = [
  { value: '18 days', label: 'average time-to-hire' },
  { value: '3,200+', label: 'teams hiring on Career Hub' },
  { value: '94%', label: 'offer acceptance rate' },
]

/** Numbered 1–6, mirroring the actual hiring flow the admin portal implements
 * (Job Management → ATS → Interviews → Offers → Onboarding → Analytics), so
 * each card links straight to the real screen rather than describing a
 * feature that doesn't exist yet. */
const FEATURES = [
  {
    title: 'Job Management',
    href: '/admin/jobs',
    body: 'Open a requisition, publish it to the board, and track status from draft to close.',
  },
  {
    title: 'Candidate Pipeline',
    href: '/admin/candidates',
    body: 'Every applicant lands in one ATS — screen and move stages without a spreadsheet.',
  },
  {
    title: 'Interview Scheduling',
    href: '/admin/interviews',
    body: 'Coordinate panels, share scorecards, and keep every interviewer on the same slot.',
  },
  {
    title: 'Offer Management',
    href: '/admin/offers',
    body: 'Route approvals, send offer letters, and watch e-sign status update in real time.',
  },
  {
    title: 'Onboarding',
    href: '/admin/onboarding',
    body: 'Turn an accepted offer into a day-one-ready hire with a shared checklist.',
  },
  {
    title: 'Analytics',
    href: '/admin/analytics',
    body: 'Time-to-hire, funnel health, and source quality — without exporting a thing.',
  },
] as const

const PRICING_TIERS = [
  {
    name: 'Starter',
    price: '$0',
    period: '/month',
    description: 'For small teams making their first few hires.',
    features: [
      'Up to 3 active job postings',
      'Candidate pipeline & ATS',
      'Interview scheduling',
      'Email support',
    ],
    cta: 'Start free',
    href: '/signup/employer',
    highlighted: false,
  },
  {
    name: 'Growth',
    price: '$149',
    period: '/month',
    description: 'For teams hiring across multiple roles at once.',
    features: [
      'Unlimited job postings',
      'Offer approvals & e-sign',
      'Onboarding checklists',
      'Analytics & funnel reporting',
      'Priority support',
    ],
    cta: 'Start free trial',
    href: '/signup/employer',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For organisations with a dedicated HR ops team.',
    features: [
      'Everything in Growth',
      'HRIS integration & sync',
      'Custom roles & permissions',
      'Dedicated onboarding',
      'SLA-backed support',
    ],
    cta: 'Talk to sales',
    href: '#demo',
    highlighted: false,
  },
] as const

const TEAM_SIZES = ['1–10', '11–50', '51–200', '200+'] as const

const demoRequestSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters'),
  email: z.email('Enter a valid work email'),
  company: z.string().trim().min(2, 'At least 2 characters'),
  teamSize: z.enum(TEAM_SIZES),
  hiringFor: z.string().trim(),
})

type DemoRequestValues = z.infer<typeof demoRequestSchema>

/**
 * Employer-facing counterpart to `LandingPage` / `PublicJobsPage` — same
 * full-bleed dark hero + pastel `GRADIENT_TONES` cards, but every CTA here
 * points at a hiring team's action (post a job, request a demo) rather than a
 * candidate's. The six feature cards link straight at real admin screens
 * (`/admin/jobs`, `/admin/candidates`, …) instead of inventing a
 * marketing-only stand-in — this product page is describing the thing that's
 * actually been built. "Post a job" (hero, Starter/Growth tiers, closing
 * banner) now goes to `/signup/employer` instead of straight into
 * `/admin/jobs/new` — a `Company` has to exist before a job can be posted
 * into it, which is exactly what that signup flow creates. The demo request
 * form is a working React Hook Form + Zod flow, same pattern as `/login`,
 * not wired to a backend yet.
 */
export function EmployersPage() {
  const { data: facets } = usePublicJobFacets()
  const trustedCompanies = (facets?.companyNames ?? []).slice(0, 6)

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-violet-950 to-slate-950 text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-sky-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-24 size-96 rounded-full bg-violet-500/25 blur-3xl"
        />

        <div className="relative mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-[13px] font-medium text-white/60">
            For hiring teams
          </p>
          <h1 className="max-w-2xl pt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Run your whole hiring pipeline{' '}
            <span className="bg-gradient-to-r from-orange-300 via-rose-300 to-violet-300 bg-clip-text text-transparent">
              in one place
            </span>
            .
          </h1>
          <p className="max-w-xl pt-4 text-base text-white/70">
            Publish roles, manage applicants, schedule interviews, and send
            offers — one dashboard from open requisition to signed start
            date.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="text-[13px]">
              <Link to="/signup/employer">Post a job</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 bg-white/5 text-[13px] text-white hover:bg-white/10 hover:text-white"
            >
              <a href="#demo">Request a demo</a>
            </Button>
          </div>

          <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
            {STATS.map((stat) => (
              <div key={stat.label}>
                <dt className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  {stat.value}
                </dt>
                <dd className="pt-1 text-[13px] text-white/60">{stat.label}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-6">
            <span className="text-[13px] text-white/50">
              Trusted by teams at
            </span>
            {trustedCompanies.map((company) => (
              <span key={company} className="text-[13px] font-medium text-white/70">
                {company}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="pb-8 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">
            Everything your hiring team needs
          </h2>
          <p className="mx-auto max-w-md pt-1.5 text-[13px] text-muted-foreground">
            Six screens that cover the whole flow, from first requisition to
            signed offer.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const tone = GRADIENT_TONES[index % GRADIENT_TONES.length]
            return (
              <Link
                key={feature.title}
                to={feature.href}
                className={`group relative overflow-hidden rounded-2xl bg-gradient-to-br p-6 ${tone.card}`}
              >
                <span
                  aria-hidden
                  className={`flex size-9 items-center justify-center rounded-full text-sm font-semibold ${tone.accent}`}
                >
                  {index + 1}
                </span>
                <h3 className="pt-4 text-base font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="pt-1.5 text-[13px] text-muted-foreground">
                  {feature.body}
                </p>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="pb-8 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">
            Simple, transparent pricing
          </h2>
          <p className="mx-auto max-w-md pt-1.5 text-[13px] text-muted-foreground">
            Start free, upgrade when your pipeline outgrows it.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {PRICING_TIERS.map((tier, index) => {
            const tone = GRADIENT_TONES[(index * 2) % GRADIENT_TONES.length]
            return (
              <div
                key={tier.name}
                className={`relative flex flex-col rounded-2xl bg-gradient-to-br p-6 ${tone.card} ${
                  tier.highlighted ? 'ring-2 ring-primary' : ''
                }`}
              >
                {tier.highlighted && (
                  <Badge className="absolute top-6 right-6">Most popular</Badge>
                )}
                <h3 className="text-base font-semibold text-foreground">
                  {tier.name}
                </h3>
                <p className="pt-1.5 text-[13px] text-muted-foreground">
                  {tier.description}
                </p>
                <p className="pt-5">
                  <span className="text-3xl font-semibold tracking-tight text-foreground">
                    {tier.price}
                  </span>
                  {tier.period && (
                    <span className="text-[13px] text-muted-foreground">
                      {tier.period}
                    </span>
                  )}
                </p>

                <ul className="flex flex-1 flex-col gap-2 pt-6">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-[13px] text-foreground"
                    >
                      <Check
                        aria-hidden
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  className="mt-6 text-[13px]"
                  variant={tier.highlighted ? 'default' : 'outline'}
                >
                  {tier.href.startsWith('#') ? (
                    <a href={tier.href}>{tier.cta}</a>
                  ) : (
                    <Link to={tier.href} state={{ plan: tier.name }}>
                      {tier.cta}
                    </Link>
                  )}
                </Button>
              </div>
            )
          })}
        </div>
      </section>

      <DemoRequestSection />

      <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex flex-col items-start gap-4 rounded-2xl bg-gradient-to-br from-neutral-950 to-neutral-800 p-8 text-white dark:from-neutral-900 dark:to-neutral-800 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Ready to hire faster?
            </h2>
            <p className="max-w-sm pt-2 text-[13px] text-white/70">
              Publish your first role in minutes — no credit card required.
            </p>
          </div>
          <Button asChild size="lg" className="shrink-0 bg-white text-[13px] text-neutral-900 hover:bg-white/90">
            <Link to="/signup/employer">Post a job</Link>
          </Button>
        </div>
      </section>
    </>
  )
}

/**
 * Its own component only so the dark card + light form-card contrast reads
 * cleanly next to the closing CTA banner below it. Real now — `POST
 * /public/demo-requests` (`features/marketing/data/demo-requests.ts`), read
 * by Platform Admin's own `/platform/demo-requests` (the audience "whoever
 * runs Career Hub itself" already serves, since a demo request usually
 * predates the `Company` a `STAFF` session would belong to).
 */
function DemoRequestSection() {
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createDemoRequest = useCreateDemoRequest()

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<DemoRequestValues>({
    resolver: zodResolver(demoRequestSchema),
    defaultValues: {
      name: '',
      email: '',
      company: '',
      teamSize: TEAM_SIZES[0],
      hiringFor: '',
    },
  })

  return (
    <section
      id="demo"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6"
    >
      <div className="grid gap-8 overflow-hidden rounded-3xl bg-gradient-to-br from-violet-950 via-slate-950 to-slate-950 p-8 text-white sm:p-12 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            See it in action
          </h2>
          <p className="max-w-md pt-3 text-[13px] text-white/70">
            A 20-minute walkthrough of the pipeline, tailored to how your team
            hires. No pressure, no obligation.
          </p>
          <ul className="flex flex-col gap-2 pt-6">
            {[
              'Set up your first requisition together',
              'See the candidate pipeline and interview scheduling live',
              'Get a straight answer on pricing for your team size',
            ].map((line) => (
              <li key={line} className="flex items-start gap-2 text-[13px] text-white/80">
                <Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-white/50" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <Card className="bg-white text-neutral-950">
          <CardContent>
            {submitted ? (
              <p className="py-6 text-center text-[13px] text-muted-foreground">
                Thanks — someone from our team will reach out within a
                business day.
              </p>
            ) : (
              <form
                noValidate
                className="flex flex-col gap-4"
                onSubmit={handleSubmit((values) => {
                  setSubmitError(null)
                  createDemoRequest.mutate(
                    { ...values, hiringFor: values.hiringFor || undefined },
                    {
                      onSuccess: () => setSubmitted(true),
                      onError: (error) =>
                        setSubmitError(
                          error instanceof ApiError
                            ? error.message
                            : "Couldn't send your request. Try again.",
                        ),
                    },
                  )
                })}
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name" className="text-[13px]">
                    Full name
                  </Label>
                  <Input
                    id="name"
                    className="text-[13px]"
                    aria-invalid={!!errors.name}
                    {...register('name')}
                  />
                  {errors.name && (
                    <p className="text-[13px] text-destructive">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email" className="text-[13px]">
                    Work email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    className="text-[13px]"
                    aria-invalid={!!errors.email}
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="text-[13px] text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="company" className="text-[13px]">
                    Company
                  </Label>
                  <Input
                    id="company"
                    className="text-[13px]"
                    aria-invalid={!!errors.company}
                    {...register('company')}
                  />
                  {errors.company && (
                    <p className="text-[13px] text-destructive">
                      {errors.company.message}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="teamSize" className="text-[13px]">
                    Team size
                  </Label>
                  <Controller
                    control={control}
                    name="teamSize"
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger id="teamSize" className="w-full text-[13px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TEAM_SIZES.map((size) => (
                            <SelectItem key={size} value={size} className="text-[13px]">
                              {size} employees
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="hiringFor" className="text-[13px]">
                    What are you hiring for?{' '}
                    <span className="text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea
                    id="hiringFor"
                    className="text-[13px]"
                    rows={2}
                    {...register('hiringFor')}
                  />
                </div>

                {submitError && (
                  <p className="text-[13px] text-destructive">{submitError}</p>
                )}

                <Button
                  type="submit"
                  disabled={isSubmitting || createDemoRequest.isPending}
                  className="text-[13px]"
                >
                  {createDemoRequest.isPending ? 'Sending…' : 'Request a demo'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
