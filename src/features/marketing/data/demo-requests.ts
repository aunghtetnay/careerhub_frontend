import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'

export type NewDemoRequestInput = {
  name: string
  email: string
  company: string
  teamSize: string
  hiringFor?: string
}

/**
 * Public — no session, same as `usePublicJobsPage()`. Backed by
 * `POST /public/demo-requests`, read by Platform Admin's own
 * `features/platform/demo-requests-api.ts` (a separate module: a platform
 * operator reading/managing every lead is a different boundary than a
 * prospective employer submitting one, same as `/public/jobs` vs. the admin
 * jobs module never sharing a translation layer).
 */
export function useCreateDemoRequest() {
  return useMutation({
    mutationFn: (input: NewDemoRequestInput) =>
      apiFetch<{ id: string }>('/public/demo-requests', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  })
}
