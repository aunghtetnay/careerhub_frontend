import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import { PIPELINE_STAGES, type PipelineStage } from './api'

/**
 * Per-company display label + order for each of the 6 fixed `PipelineStage`
 * values — cosmetic only. Renaming/reordering here never changes which
 * `PipelineStage` a candidate is actually on (that stays keyed to the fixed
 * enum everywhere — DTOs, `STAGE_PROGRESSION`, Analytics' funnel), only how
 * that value is *displayed* and in what order it's *listed*.
 */
export type PipelineStageConfig = {
  id: string
  companyId: string
  stage: PipelineStage
  label: string
  order: number
}

const pipelineStageConfigKey = (companyId: string) =>
  ['pipeline-stage-config', companyId] as const

async function fetchPipelineStageConfig(companyId: string): Promise<PipelineStageConfig[]> {
  return apiFetch<PipelineStageConfig[]>(`/pipeline-stages?companyId=${companyId}`)
}

export function usePipelineStageConfig(companyId: string) {
  return useQuery({
    queryKey: pipelineStageConfigKey(companyId),
    queryFn: () => fetchPipelineStageConfig(companyId),
    // Same reasoning as every other resource hook — an unresolved `companyId`
    // would otherwise fire a request the API always rejects for a
    // `PLATFORM_OPERATOR`.
    enabled: companyId !== '',
  })
}

function useUpdatePipelineStage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { label?: string; order?: number } }) =>
      apiFetch<PipelineStageConfig>(`/pipeline-stages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: (config) => {
      queryClient.invalidateQueries({ queryKey: pipelineStageConfigKey(config.companyId) })
    },
  })
}

/** Thin wrapper over the generic update, same shape as every other module's
 * one-field action wrappers. */
export function useUpdateStageLabel() {
  const update = useUpdatePipelineStage()
  return {
    ...update,
    mutate: (id: string, label: string) => update.mutate({ id, patch: { label } }),
  }
}

export function useUpdateStageOrder() {
  const update = useUpdatePipelineStage()
  return {
    ...update,
    mutate: (id: string, order: number) => update.mutate({ id, patch: { order } }),
  }
}

/** Stage keys in this company's configured display order — falls back to the
 * canonical `PIPELINE_STAGES` order while `configs` hasn't loaded yet, so
 * every consumer degrades to today's hardcoded order before the fetch
 * resolves. */
export function orderedStageKeys(configs: PipelineStageConfig[] | undefined): PipelineStage[] {
  if (!configs || configs.length === 0) return [...PIPELINE_STAGES]
  return [...configs].sort((a, b) => a.order - b.order).map((config) => config.stage)
}

/** This company's display label for a stage — falls back to the canonical
 * enum string while `configs` hasn't loaded yet or has no row for it. */
export function stageLabel(configs: PipelineStageConfig[] | undefined, stage: PipelineStage): string {
  return configs?.find((config) => config.stage === stage)?.label ?? stage
}
