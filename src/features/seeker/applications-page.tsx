import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { EntityLogo, StatusBadge, ViewTabs } from '@/components/data-table'
import { PageHeader } from '@/components/page-header'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from './components/format'
import { APPLICATION_STAGE_TONE } from './components/stage-tone'
import { APPLICATION_STAGES, useMyApplications, type ApplicationStage } from './data/api'

type StageView = ApplicationStage | 'All'

const STAGE_VIEWS: StageView[] = ['All', ...APPLICATION_STAGES]


/**
 * A plain list, not a `DataTable` — same reasoning Settings' Team/Templates
 * panels gave for staying on the bare `ui/table`: a handful of rows doesn't
 * earn sorting, filtering, or paging chrome. `ViewTabs` is reused as-is
 * though — it doesn't actually depend on a table, just `{value, count}`.
 */
export function SeekerApplicationsPage() {
  const [stageView, setStageView] = useState<StageView>('All')
  const { data: applications = [], isLoading } = useMyApplications()



  const counts = useMemo(() => {
    const map = new Map<StageView, number>([['All', applications.length]])
    for (const stage of APPLICATION_STAGES) {
      map.set(stage, applications.filter((a) => a.stage === stage).length)
    }
    return map
  }, [applications])

  const visible = useMemo(
    () =>
      stageView === 'All'
        ? applications
        : applications.filter((a) => a.stage === stageView),
    [applications, stageView],
  )

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every role you've applied to and the stage each one is in."
      />

      <ViewTabs
        label="Filter applications by stage"
        tabs={STAGE_VIEWS.map((view) => ({ value: view, count: counts.get(view) ?? 0 }))}
        value={stageView}
        onChange={setStageView}
      />

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-[13px] text-muted-foreground">
          No applications in this stage.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((application) => (
            <Link
              key={application.id}
              to={`/portal/applications/${application.id}`}
              className="flex items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-accent/40"
            >
              <EntityLogo name={application.job.companyName} className="size-9 rounded-xl text-xs" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{application.job.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {application.job.companyName} · Applied {formatDate(application.createdAt)}
                </p>
              </div>
              <StatusBadge
                label={application.stage}
                tone={APPLICATION_STAGE_TONE[application.stage]}
              />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
