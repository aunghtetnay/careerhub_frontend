import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/section-card'
import { PersonAvatar, StatusBadge } from '@/components/data-table'
import { useCurrentCompany } from '@/components/layout/admin-outlet-context'
import { STAGE_TONE } from '@/features/admin/candidates/components/stage-tone'
import type { Candidate } from '@/features/admin/candidates/api'
import { stageLabel, usePipelineStageConfig } from '@/features/admin/candidates/pipeline-stage-config-api'
import { agoLabel } from './format'
import { parseLocal } from '../data/dashboard'

type ActivityPanelProps = {
  candidates: Candidate[]
  now: Date
}

/**
 * The applications that moved most recently, each labelled with the stage
 * they are in *now* — the mock data has no event log, so this reports current
 * state plus recency rather than inventing a "moved to Interview" event that
 * was never recorded.
 */
export function ActivityPanel({ candidates, now }: ActivityPanelProps) {
  const { companyId } = useCurrentCompany()
  const { data: stageConfig } = usePipelineStageConfig(companyId)

  return (
    <SectionCard
      title="Recent activity"
      description="Applications with the most recent movement."
      contentClassName={candidates.length === 0 ? undefined : 'p-0'}
      action={
        <Button asChild variant="ghost" size="sm" className="text-[13px]">
          <Link to="/admin/candidates">
            Open pipeline
            <ArrowRight />
          </Link>
        </Button>
      }
    >
      {candidates.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">No activity yet.</p>
      ) : (
        <ul className="divide-y">
          {candidates.map((candidate) => (
            <li
              key={candidate.id}
              className="flex items-center gap-2.5 px-4 py-2.5"
            >
              <PersonAvatar name={candidate.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {candidate.name}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {candidate.role}
                </p>
              </div>
              <StatusBadge
                label={stageLabel(stageConfig, candidate.stage)}
                tone={STAGE_TONE[candidate.stage]}
              />
              <span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground">
                {agoLabel(parseLocal(candidate.lastActivity), now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
