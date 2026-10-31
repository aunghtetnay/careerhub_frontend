/**
 * Seeker-side account data beyond the profile: job preferences
 * (`/portal/preferences`), notification settings (`/portal/settings`), and
 * the recommendations the preferences drive (`/portal/jobs/recommended`).
 * Preferences carry `EmploymentType`/`WorkMode` lists, translated here at
 * this module's own fetch boundary — same per-module-owns-its-translation
 * rule as every other `api.ts`, reusing the public board's maps rather than
 * a third copy of them.
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api-client'
import type { EmploymentType, WorkMode } from '@/features/admin/jobs/api'
import {
  employmentTypeMap,
  fromWire,
  workModeMap,
  type PublicJob,
  type WirePublicJob,
} from '@/features/marketing/data/jobs'

export type JobPreferences = {
  preferredRoles: string[]
  preferredCategories: string[]
  preferredLocations: string[]
  preferredEmploymentTypes: EmploymentType[]
  preferredWorkModes: WorkMode[]
}

type WirePreferences = Omit<JobPreferences, 'preferredEmploymentTypes' | 'preferredWorkModes'> & {
  preferredEmploymentTypes: string[]
  preferredWorkModes: string[]
}

export const EMPTY_PREFERENCES: JobPreferences = {
  preferredRoles: [],
  preferredCategories: [],
  preferredLocations: [],
  preferredEmploymentTypes: [],
  preferredWorkModes: [],
}

function preferencesFromWire(wire: WirePreferences): JobPreferences {
  return {
    ...wire,
    preferredEmploymentTypes: wire.preferredEmploymentTypes.map(employmentTypeMap.toFe),
    preferredWorkModes: wire.preferredWorkModes.map(workModeMap.toFe),
  }
}

function preferencesToWire(prefs: JobPreferences): WirePreferences {
  return {
    ...prefs,
    preferredEmploymentTypes: prefs.preferredEmploymentTypes.map(employmentTypeMap.toWire),
    preferredWorkModes: prefs.preferredWorkModes.map(workModeMap.toWire),
  }
}

export function preferenceCount(prefs: JobPreferences): number {
  return Object.values(prefs).reduce((sum, list) => sum + list.length, 0)
}

const preferencesKey = ['portal-preferences'] as const
const settingsKey = ['portal-settings'] as const
const recommendedKey = ['portal-recommended-jobs'] as const

export function useMyPreferences(enabled = true) {
  return useQuery({
    queryKey: preferencesKey,
    queryFn: async () => preferencesFromWire(await apiFetch<WirePreferences>('/portal/preferences')),
    enabled,
  })
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (prefs: JobPreferences) =>
      preferencesFromWire(
        await apiFetch<WirePreferences>('/portal/preferences', {
          method: 'PATCH',
          body: JSON.stringify(preferencesToWire(prefs)),
        }),
      ),
    onSuccess: (prefs) => {
      queryClient.setQueryData(preferencesKey, prefs)
      // New preferences mean a new ranking.
      queryClient.invalidateQueries({ queryKey: recommendedKey })
    },
  })
}

/** `matchScore` is a percentage (0–100) of what the candidate asked for
 * that this job meets — shown as "92% match". */
export type RecommendedJob = PublicJob & { matchScore: number; matchReasons: string[] }

export type Recommendations = {
  hasPreferences: boolean
  /** Who judged the role fit: Gemini, or the API's local fallback when the
   * AI isn't configured or didn't answer. Null when there was nothing to
   * match against. */
  matchedBy: 'ai' | 'rules' | null
  total: number
  page: number
  pageSize: number
  /** This page's jobs, in full. */
  jobs: RecommendedJob[]
  /** Every match (all pages), light — what list badges look up. */
  matches: { id: string; matchScore: number; matchReasons: string[] }[]
}

export const RECOMMENDED_PAGE_SIZE = 10

/** One page of recommendations, ranked server-side. Page 1 is also what
 * `useJobMatches` reads, so the badges cost no extra request. */
export function useRecommendedJobs(enabled = true, page = 1, pageSize = RECOMMENDED_PAGE_SIZE) {
  return useQuery({
    queryKey: [...recommendedKey, page, pageSize],
    queryFn: async (): Promise<Recommendations> => {
      const res = await apiFetch<
        Omit<Recommendations, 'jobs'> & {
          jobs: (WirePublicJob & { matchScore: number; matchReasons: string[] })[]
        }
      >(`/portal/jobs/recommended?page=${page}&pageSize=${pageSize}`)
      return {
        ...res,
        jobs: res.jobs.map((job) => ({
          ...fromWire(job),
          matchScore: job.matchScore,
          matchReasons: job.matchReasons,
        })),
      }
    },
    enabled,
    placeholderData: keepPreviousData,
    // The first call may wait on the AI (a couple of seconds); after that the
    // API answers from cache, but there's no reason to re-ask on every focus.
    staleTime: 5 * 60_000,
  })
}

export type JobMatch = { percent: number; reasons: string[] }

/** Job id → match, for badging cards in any job list. Empty for anyone who
 * isn't a signed-in candidate (`enabled` false), so lists render exactly as
 * they do for a visitor. */
export function useJobMatches(enabled: boolean): Map<string, JobMatch> {
  const { data } = useRecommendedJobs(enabled)
  return new Map(
    (data?.matches ?? []).map((match) => [
      match.id,
      { percent: match.matchScore, reasons: match.matchReasons },
    ]),
  )
}

export type PortalSettings = { emailNotifications: boolean }

export function useMySettings() {
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => apiFetch<PortalSettings>('/portal/settings'),
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<PortalSettings>) =>
      apiFetch<PortalSettings>('/portal/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
    onSuccess: (settings) => queryClient.setQueryData(settingsKey, settings),
  })
}
