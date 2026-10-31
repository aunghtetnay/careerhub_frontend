import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { createEnumMap } from '@/lib/enum-map'

export const DEMO_REQUEST_STATUSES = ['New', 'Contacted', 'Resolved'] as const
export type DemoRequestStatus = (typeof DEMO_REQUEST_STATUSES)[number]

export type DemoRequest = {
  id: string
  name: string
  email: string
  company: string
  teamSize: string
  hiringFor: string | null
  status: DemoRequestStatus
  createdAt: string
  updatedAt: string
}

// `DemoRequestStatus` is zero-translation on the wire (no spaces/hyphens in
// any value), same as `JobStatus`/`PipelineStage` — still routed through
// `createEnumMap` rather than cast directly, matching every other module's
// one-boundary-owns-its-own-translation convention.
const statusMap = createEnumMap<string, DemoRequestStatus>([
  ['NEW', 'New'],
  ['CONTACTED', 'Contacted'],
  ['RESOLVED', 'Resolved'],
])

type WireDemoRequest = Omit<DemoRequest, 'status'> & { status: string }

function fromWire(request: WireDemoRequest): DemoRequest {
  return { ...request, status: statusMap.toFe(request.status) }
}

const demoRequestsKey = ['demo-requests'] as const

export function useDemoRequests() {
  return useQuery({
    queryKey: demoRequestsKey,
    queryFn: async () => {
      const wire = await apiFetch<WireDemoRequest[]>('/demo-requests')
      return wire.map(fromWire)
    },
  })
}

export function useUpdateDemoRequestStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: DemoRequestStatus }) =>
      apiFetch<WireDemoRequest>(`/demo-requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: statusMap.toWire(status) }),
      }).then(fromWire),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: demoRequestsKey })
    },
  })
}
