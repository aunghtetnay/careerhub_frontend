import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, Building2, Users, Sparkle } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { useCompanies } from '@/features/admin/companies/api'
import { useJobsForCompanies } from '@/features/admin/jobs/api'
import { OpenJobsPanel } from './components/open-jobs-panel'
import { PlatformAttentionPanel } from './components/platform-attention-panel'
import {
  openJobsByCompany,
  summarisePlatform,
  suspendedCompanies,
} from './data/platform-dashboard'

/**
 * The operator's overview — `/platform` used to jump straight into the
 * Companies table with nothing to orient against first. Same rule the admin
 * Dashboard follows (M3f): no mock data of its own, every number is derived
 * from `companies`/`jobs` so this screen and the Companies table can never
 * disagree.
 */
export function PlatformDashboardPage() {
  // A fixed instant per render — see the admin Dashboard's own note on why.
  const now = useMemo(() => new Date(), [])

  const { data: companies = [] } = useCompanies()
  const companyIds = useMemo(() => companies.map((company) => company.id), [companies])
  const { data: allJobs } = useJobsForCompanies(companyIds)

  const summary = useMemo(
    () => summarisePlatform(now, companies, allJobs),
    [now, companies, allJobs],
  )
  const jobsByCompany = useMemo(
    () => openJobsByCompany(companies, allJobs),
    [companies, allJobs],
  )
  const suspended = useMemo(() => suspendedCompanies(companies), [companies])

  const stats = [
    {
      label: 'Companies',
      value: summary.totalCompanies,
      caption: `${summary.activeCompanies} active${summary.suspendedCompanies > 0 ? `, ${summary.suspendedCompanies} suspended` : ''}`,
      icon: Building2,
      to: '/platform',
    },
    {
      label: 'Open jobs',
      value: summary.openJobs,
      caption: 'across every company',
      icon: Briefcase,
      to: '/platform',
    },
    {
      label: 'Platform headcount',
      value: summary.headcount,
      caption: 'recruiters across all companies',
      icon: Users,
      to: '/platform',
    },
    {
      label: 'New this month',
      value: summary.newThisMonth,
      caption: 'companies joined',
      icon: Sparkle,
      to: '/platform',
    },
  ]

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Every company on Career Hub, at a glance."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="block">
            <Card className="transition-colors hover:bg-accent/40">
              <CardContent>
                <div className="flex items-center justify-between">
                  <p className="text-[13px] text-muted-foreground">{stat.label}</p>
                  <stat.icon className="size-4 text-muted-foreground" />
                </div>
                <p className="pt-2 text-2xl font-semibold tracking-tight tabular-nums">
                  {stat.value}
                </p>
                <p className="pt-1 text-[11px] text-muted-foreground">
                  {stat.caption}
                </p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 pt-4 lg:grid-cols-2">
        <OpenJobsPanel rows={jobsByCompany} />
        <PlatformAttentionPanel companies={suspended} />
      </div>
    </>
  )
}
