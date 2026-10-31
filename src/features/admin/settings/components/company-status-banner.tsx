import { Clock, Ban } from 'lucide-react'

import { useCompany } from '@/features/admin/companies/api'

/**
 * Shown across /admin while the company is not `Active`. Renders nothing
 * otherwise, so it sits unconditionally in the layout.
 *
 * Says what is actually blocked, which is one thing: publishing. Everything
 * else — the profile, the team, drafting jobs, the pipeline — still works,
 * and a banner implying the account is frozen would send people to support
 * over a product that is working as intended.
 */
export function CompanyStatusBanner({ companyId }: { companyId: string }) {
  const { data: company } = useCompany(companyId)

  if (!company || company.status === 'Active') return null

  const pending = company.status === 'Pending'
  const Icon = pending ? Clock : Ban

  return (
    <div
      className={
        pending
          ? 'border-b border-amber-300/60 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-950/40'
          : 'border-b border-red-300/60 bg-red-50 dark:border-red-500/30 dark:bg-red-950/40'
      }
    >
      <div className="flex items-start gap-2.5 px-4 py-2.5 sm:px-6">
        <Icon
          aria-hidden
          className={`mt-0.5 size-4 shrink-0 ${
            pending ? 'text-amber-700 dark:text-amber-400' : 'text-red-700 dark:text-red-400'
          }`}
        />
        <p
          className={`text-[13px] ${
            pending
              ? 'text-amber-900 dark:text-amber-100'
              : 'text-red-900 dark:text-red-100'
          }`}
        >
          {pending ? (
            <>
              <span className="font-medium">Your account is awaiting approval.</span> Set up your
              company profile, invite your team and draft your roles in the meantime — you can
              publish them to the public job board as soon as you're approved.
            </>
          ) : (
            <>
              <span className="font-medium">This account is suspended.</span> Your postings are
              off the public job board and are not accepting applications. Contact support to
              have it reviewed.
            </>
          )}
        </p>
      </div>
    </div>
  )
}
