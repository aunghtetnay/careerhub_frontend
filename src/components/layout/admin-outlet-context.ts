import { useOutletContext } from 'react-router-dom'

/**
 * "Current company" stand-in until auth exists — the same role the seeker
 * portal's single hardcoded persona plays for M5d. `AdminLayout` owns the
 * state and hands it down via `<Outlet context={...}/>`, since every /admin
 * page is already an outlet descendant; no app-wide Context exists anywhere
 * else in this codebase, and inventing one just for a value auth will
 * eventually own outright would be more (and more permanent-looking)
 * machinery than this deserves.
 */
export type AdminOutletContext = {
  companyId: string
  setCompanyId: (id: string) => void
}

export function useCurrentCompany(): AdminOutletContext {
  return useOutletContext<AdminOutletContext>()
}
