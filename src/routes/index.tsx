import { Navigate, createBrowserRouter } from 'react-router-dom'

import { RequireSession } from '@/components/auth/require-session'
import { AdminLayout } from '@/components/layout/admin-layout'
import { PlatformLayout } from '@/components/layout/platform-layout'
import { PublicLayout } from '@/components/layout/public-layout'
import { SeekerLayout } from '@/components/layout/seeker-layout'

import { AcceptInvitePage } from '@/features/auth/accept-invite-page'
import { EmployerSignupPage } from '@/features/auth/employer-signup-page'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { LoginPage } from '@/features/auth/login-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { VerifyEmailPage } from '@/features/auth/verify-email-page'
import { SignupPage } from '@/features/auth/signup-page'
import { EmployersPage } from '@/features/marketing/employers-page'
import { PublicJobDetailPage } from '@/features/marketing/job-detail-page'
import { PublicJobsPage } from '@/features/marketing/jobs-page'
import { LandingPage } from '@/features/marketing/landing-page'
import { NotFoundPage } from '@/features/not-found-page'

import { SeekerApplicationDetailPage } from '@/features/seeker/application-detail-page'
import { SeekerInterviewsPage } from '@/features/seeker/interviews-page'
import { SeekerOffersPage } from '@/features/seeker/offers-page'
import { SeekerApplicationsPage } from '@/features/seeker/applications-page'
import { SeekerJobsPage } from '@/features/seeker/jobs-page'
import { SeekerHomePage } from '@/features/seeker/overview-page'
import { SeekerProfilePage } from '@/features/seeker/profile-page'
import { SeekerSettingsPage } from '@/features/seeker/settings-page'

import { AnalyticsPage } from '@/features/admin/analytics/analytics-page'
import { CandidatesPage } from '@/features/admin/candidates/candidates-page'
import { DashboardPage } from '@/features/admin/dashboard/dashboard-page'
import { InterviewsPage } from '@/features/admin/interviews/interviews-page'
import { NewInterviewPage } from '@/features/admin/interviews/new-interview-page'
import { EditJobPage } from '@/features/admin/jobs/edit-job-page'
import { JobPipelinePage } from '@/features/admin/jobs/job-pipeline-page'
import { JobsPage } from '@/features/admin/jobs/jobs-page'
import { NewJobPage } from '@/features/admin/jobs/new-job-page'
import { MatchingPage } from '@/features/admin/matching/matching-page'
import { NewOfferPage } from '@/features/admin/offers/new-offer-page'
import { OffersPage } from '@/features/admin/offers/offers-page'
import { OnboardingPage } from '@/features/admin/onboarding/onboarding-page'
import { IntegrationsPage } from '@/features/admin/settings/integrations-page'
import { SettingsPage } from '@/features/admin/settings/settings-page'

import { CompaniesPage } from '@/features/platform/companies-page'
import { CompanyDetailPage } from '@/features/platform/company-detail-page'
import { DemoRequestsPage } from '@/features/platform/demo-requests-page'
import { PlatformDashboardPage } from '@/features/platform/platform-dashboard-page'

/**
 * One route tree, four branches — public, job seeker, HR/admin, platform
 * admin — each with its own layout element so the shells never leak into
 * one another. Platform admin is the newest branch: the operator tier above
 * a single company's `/admin` portal, added when `/admin` became
 * multi-tenant (see `features/admin/companies/api.ts`).
 *
 * Each of /portal, /admin, and /platform is wrapped in `<RequireSession>`: no
 * session → /login, wrong `type` → that type's own home. `/admin` allows both
 * `STAFF` (their own company) and `PLATFORM_OPERATOR` (previewing a company
 * via Platform Admin's "View as this company", which still hands off
 * `companyId` through `location.state` exactly as before).
 */
export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'jobs', element: <PublicJobsPage /> },
      { path: 'jobs/:jobId', element: <PublicJobDetailPage /> },
      { path: 'employers', element: <EmployersPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
      { path: 'signup/employer', element: <EmployerSignupPage /> },
      { path: 'accept-invite', element: <AcceptInvitePage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
    ],
  },
  {
    path: 'portal',
    element: (
      <RequireSession types={['CANDIDATE']}>
        <SeekerLayout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <SeekerHomePage /> },
      { path: 'jobs', element: <SeekerJobsPage /> },
      { path: 'applications', element: <SeekerApplicationsPage /> },
      { path: 'applications/:applicationId', element: <SeekerApplicationDetailPage /> },
      { path: 'interviews', element: <SeekerInterviewsPage /> },
      { path: 'offers', element: <SeekerOffersPage /> },
      { path: 'profile', element: <SeekerProfilePage /> },
      // Preferences moved onto the profile page; kept as a redirect so old
      // links and bookmarks still land somewhere sensible.
      { path: 'preferences', element: <Navigate to="/portal/profile#preferences" replace /> },
      { path: 'settings', element: <SeekerSettingsPage /> },
    ],
  },
  {
    path: 'admin',
    element: (
      <RequireSession types={['STAFF', 'PLATFORM_OPERATOR']}>
        <AdminLayout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'jobs', element: <JobsPage /> },
      { path: 'jobs/new', element: <NewJobPage /> },
      { path: 'jobs/:jobId/edit', element: <EditJobPage /> },
      { path: 'jobs/:jobId/pipeline', element: <JobPipelinePage /> },
      { path: 'matching', element: <MatchingPage /> },
      { path: 'candidates', element: <CandidatesPage /> },
      { path: 'interviews', element: <InterviewsPage /> },
      { path: 'interviews/new', element: <NewInterviewPage /> },
      { path: 'offers', element: <OffersPage /> },
      { path: 'offers/new', element: <NewOfferPage /> },
      { path: 'onboarding', element: <OnboardingPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/integrations', element: <IntegrationsPage /> },
    ],
  },
  {
    path: 'platform',
    element: (
      <RequireSession types={['PLATFORM_OPERATOR']}>
        <PlatformLayout />
      </RequireSession>
    ),
    children: [
      { index: true, element: <PlatformDashboardPage /> },
      { path: 'companies', element: <CompaniesPage /> },
      { path: 'companies/:companyId', element: <CompanyDetailPage /> },
      { path: 'demo-requests', element: <DemoRequestsPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
