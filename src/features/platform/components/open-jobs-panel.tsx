import { Link } from 'react-router-dom'

import { EntityLogo } from '@/components/data-table'
import { SectionCard } from '@/components/section-card'
import type { CompanyOpenJobs } from '../data/platform-dashboard'

/**
 * Share bar per company, same "share of the whole" treatment the admin
 * dashboard's `PipelinePanel` uses for pipeline stages — here the whole is
 * platform-wide open reqs, not the active pipeline.
 */
export function OpenJobsPanel({ rows }: { rows: CompanyOpenJobs[] }) {
  return (
    <SectionCard
      title="Open jobs by company"
      description="Share of every open requisition on the platform."
    >
      {rows.every((row) => row.openJobs === 0) ? (
        <p className="text-[13px] text-muted-foreground">
          No open requisitions on the platform right now.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map(({ company, openJobs, share }) => (
            <li key={company.id} className="flex items-center gap-3">
              <Link
                to={`/platform/companies/${company.id}`}
                className="flex w-36 shrink-0 items-center gap-2 truncate hover:underline"
              >
                <EntityLogo name={company.companyName} />
                <span className="truncate text-[13px] font-medium text-foreground">
                  {company.companyName}
                </span>
              </Link>
              <div className="h-1.5 min-w-0 flex-1 rounded-full bg-muted">
                {share > 0 && (
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{ width: `${Math.max(share * 100, 4)}%` }}
                  />
                )}
              </div>
              <span className="w-6 shrink-0 text-right text-[13px] font-medium tabular-nums">
                {openJobs}
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
