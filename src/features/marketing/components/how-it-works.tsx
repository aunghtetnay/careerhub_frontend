import { GRADIENT_TONES } from '../data/jobs'

const STEPS = [
  {
    title: 'Search and filter',
    body: 'Look across every open role by title, location, or salary — no account required to browse.',
  },
  {
    title: 'Apply in minutes',
    body: 'One profile, one résumé. Apply to a role without filling the same form twice.',
  },
  {
    title: 'Hear back faster',
    body: 'Track every application in one place and see exactly what stage it is at.',
  },
]

/**
 * A numbered step, not a step-plus-icon — the number inside the colour circle
 * already reads as a sequence, so an icon next to it would repeat the same
 * signal twice.
 */
export function HowItWorks() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
      <div className="pb-8 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">
          Three steps to your next job
        </h2>
        <p className="mx-auto max-w-md pt-1.5 text-[13px] text-muted-foreground">
          No noise, no ten-page application forms.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, index) => {
          const tone = GRADIENT_TONES[index % GRADIENT_TONES.length]
          return (
            <div
              key={step.title}
              className={`rounded-2xl bg-gradient-to-br p-6 ${tone.card}`}
            >
              <span
                aria-hidden
                className={`flex size-9 items-center justify-center rounded-full text-sm font-semibold ${tone.accent}`}
              >
                {index + 1}
              </span>
              <h3 className="pt-4 text-base font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="pt-1.5 text-[13px] text-muted-foreground">
                {step.body}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
