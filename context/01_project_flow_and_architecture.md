# Career Hub — Project Flow & Architecture

> **Living document.** This file is the source of truth for the shape of the product and
> the state of the codebase. Update it whenever a structural change lands or a milestone
> closes, so a future session can resume without re-reading the whole tree.

- **Last updated:** 2026-09-29 (M46 screening questions + apply dialog, M47 preferences on Profile, M48 AI job matching, M49 shared job board + neutral cards; M35–M38 are a second developer's work, documented after
  pulling it)
- **Current development priority:** **HR / Admin Portal**, still the most complete surface.
  The public marketing site (M5a–M5c) and the Job Seeker portal (M5d) are also built out now
  — see §5. Career Hub also started a **multi-tenant pivot** (M6, M7): `/admin` now scopes Job
  Management and Candidate Pipeline to one company at a time via a sidebar switcher, and a
  fourth surface, Platform Admin (`/platform`), manages every company on the platform. This
  reverses an earlier "single-tenant by design" decision — see M6/M7 in §5 for why. As of M19,
  `Job`, `Candidate`, `Interview`, `Offer`, and `Hire` are all real, company-scoped backend
  resources — every entity in §4's data model sketch (see M14/M16/M17/M18/M19 for each entity's
  own pass). Analytics is the one screen left un-scoped, by deliberate design, not because it's
  an unbuilt module. M9–M12 was pure UI-flow work from before the backend existed, explicitly
  chosen to *not* need a backend: every grid's row-actions dropdown is now really wired (M8),
  Candidate Pipeline got a kanban toggle (M9), `/platform` got a real Dashboard (M10), employer
  self-signup now exists (M11), and Settings' invite/template-editing flows are now real mock
  actions (M12). **That was the last pure-UI-flow item on the list — backend/API build-out is
  the agreed next phase, and it has genuinely started**: a real backend (`api/`, NestJS +
  Prisma/Postgres) exists with an auth foundation, and — as of **M13** — the FE is actually
  wired to it. **`/portal`, `/admin`, and `/platform` now require a real session** (no more
  reachable-with-no-auth-guard caveat repeated throughout this doc below); `/login`/`/signup`/
  `/signup/employer` call the real API. At the time of that pass (M13) no resource endpoint
  existed yet; four now do (see above) — onboarding, the seeker portal's data, and Platform
  Admin's companies list are what's still exactly as this doc describes them below. See
  `context/02_backend_architecture.md` for the backend side and M13 in §5 for the FE side of
  that pass. **`Job` picked up a `requirements` field (M15)** — a real list-building input
  (`RequirementListInput`), not a comma-separated one like `tags`, shown in `JobSummarySheet`
  only (confirmed with the user; no grid column). **`Candidate` is now a real resource too
  (M16)** — Candidate Pipeline and all twelve other files that touched the mock data (Matching,
  Dashboard, the Schedule Interview and Create Offer pickers, …) rewired in one pass, the mock
  deleted. **`Interview` is now a real resource too (M17)** — the first one company-scoped from
  day one, since the mock never had a `companyId` to retrofit. **`Offer` (M18) and `Hire`
  (M19) are now real resources too** — completing the module-by-module plan: every entity in
  §4's data model sketch now has a real, company-scoped backend. **Settings → Team and roles is
  also real now (M20)** — not a new Prisma model, but the first module exposing the existing
  `User` table over HTTP, with real `ADMIN`-only enforcement on invite/role-change/deactivate.
  **A real accept-invite flow and real mail delivery via Resend followed immediately (M21)** —
  `/accept-invite`, a working "Resend invite" button, and a dev-console mail fallback when no
  API key is configured. **A real password-reset flow followed immediately after that (M22)** —
  `/forgot-password` + `/reset-password`, built on the same token machinery M21 introduced.
  **The Settings → HRIS Integration screen's retry action is real now too (M23)** — turned out
  to need no new backend endpoint, just wiring the same `PATCH /hires/:id` mutation Onboarding's
  grid action already used instead of a page-local simulation. **Analytics reads real data now
  too (M24)** — computed client-side from real `Candidate`/`Offer`/`Hire` arrays, no dedicated
  backend endpoint, closing the "separate mock dataset" open question this doc carried since M13.
  **Settings → Company profile is real now too (M25)** — and so is the rest of `Company`, a
  resource that had never gotten its own backend module: Platform Admin's companies list/detail,
  the admin-layout company switcher, and every other reader of the old static two-company mock
  all moved to `features/admin/companies/api.ts` in the same pass. **Settings → Pipeline stages is
  real now too (M26)** — a deliberately small design: `Candidate.stage` stays the fixed 6-value
  enum it already was, with a new per-company label/order overlay (`PipelineStageConfig`) layered
  on top, propagated everywhere a stage name is displayed (kanban, candidate grid, dashboard,
  Analytics) but never into the canonical matching/progression logic. **Settings' Templates
  section was removed outright, not left mocked (M27)** — nothing in the app actually read a
  template, so it was a dead management screen rather than a backend gap. **The public job board
  reads real `Job` data now too (M28)**, filters included — `category` maps onto the real
  `department` field (dynamic, no fixed taxonomy) and `experienceLevel`/salary were dropped
  entirely (no backend concept). The seeker portal's hardcoded persona is the only piece left
  mock anywhere in the app, now explicitly decoupled from the (real) marketing data it used to
  share. As of **M29**/**M30**, the public job board has a real per-job detail page and the whole
  seeker portal (apply/save/interview self-scheduling/offer response) is real too. **M31** gives
  `Hire` a real `offerId`/`candidateId` link to `Offer`/`Candidate` — replacing the old
  candidate-name string match `AddHireSheet` used — and **M32** makes
  `features/seeker/profile-page.tsx` real (phone/location/headline/work authorisation/links on
  `User`, plus a real résumé upload direct to Cloudflare R2), closing out the app's last
  deliberately-mock surface. **M33** surfaces that same profile/résumé data — plus real
  interview/offer history and the applied job — in the admin Candidate drawer. **M34** makes
  `/employers`' demo-request form real too, read by a new Platform Admin screen. **M35–M38
  (2026-09-27) came from a second developer**, pulled from `origin` and documented after the
  fact. **M35** adds deployment: a Caddy-served SPA image that proxies `/api/*` same-origin, and
  CI publishing it to Docker Hub. **M36** adds a real in-app notification bell to the seeker
  portal. **M37** fixes interview times end to end (the FE now sends real ISO instants), fixes
  interview cancel/reschedule (their `status` was never translated to the wire value, so both
  400'd), and removes duplicate status/stage filters that could empty the grids. **M38** adds a
  location combobox to the job form and search + filters to the seeker Jobs page.

---

## 1. What Career Hub is

A web-based recruitment platform with four distinct audiences sharing one React app:

| Audience | Surface | Auth | Status |
| --- | --- | --- | --- |
| Anyone | Public marketing / landing | none | built (M5a–M5c) |
| Candidates | Job Seeker portal | candidate session | built (M5d) |
| Recruiters, hiring managers, HR ops | HR / Admin portal | staff session + **company** | **in active development**, now multi-tenant (M6) |
| Whoever runs Career Hub itself | Platform Admin | platform-operator session | new in M6, UI-flow pass only |

---

## 2. Screen flow

### 2.1 Public marketing site (`/`)

Unauthenticated entry point. Top nav carries the brand and **Login** / **Sign up**
buttons, which are the only two doors into the authenticated surfaces.

```text
/                    Landing page (hero, value prop, featured roles, CTA)
/jobs                Public job board — browse + search without an account
/jobs/:jobId         Public job detail → "Apply" (prompts auth if signed out)
/employers           Employer-facing marketing page — pricing, feature tour, demo request
/login               Shared sign-in; routes to seeker or admin by account role
/signup              Candidate self-registration
/signup/employer     Employer self-signup — creates a Company + its first admin (M11)
```

Flow: `Landing → browse jobs → job detail → Apply → (login/signup) → Job Seeker portal`.
A staff member signing in at `/login` is redirected to `/admin` instead.

### 2.2 Job Seeker portal (`/portal`)

Authenticated candidate surface. Built out in M5d (see §5); guarded by a real session since
M13 — no session redirects to `/login`, a signed-in non-candidate redirects to their own home.

```text
/portal                      Dashboard — application status at a glance
/portal/jobs                 Recommended + saved roles
/portal/applications         My applications, per-stage status
/portal/applications/:id     Single application timeline
/portal/interviews           Upcoming interviews, self-scheduling slots
/portal/offers               Offer letters to review / accept / decline
/portal/profile              Profile, résumé, work authorisation, documents
```

### 2.3 HR / Admin portal (`/admin`) — priority

The recruiting workflow, roughly left-to-right in hiring order. Every screen lives
inside a persistent shell: fixed **sidebar**, sticky **header**, scrollable **content**.

```text
/admin                       Dashboard    — pipeline health, open reqs, today's interviews
/admin/jobs                  Job Management       ← TanStack Data Table
/admin/matching               Hybrid Matching     — added in M3l, not in the original plan
/admin/candidates            Candidate Pipeline / ATS ← TanStack Data Table (+ kanban toggle)
/admin/interviews            Interview Management — scheduling, panels, scorecards
/admin/offers                Offer Management     — approvals, letters, e-sign status
/admin/onboarding            Onboarding           — pre-boarding checklists, day-one tasks
/admin/analytics             Analytics            — funnel, time-to-hire, source quality
/admin/settings              Settings             — team, roles, templates
/admin/settings/integrations HRIS Integration     — connector status, field mapping, sync log
```

**The hiring flow the admin screens serve:**

```text
Open a requisition  →  Publish to job board  →  Applicants land in the ATS
        │                                                │
   Job Management  → Hybrid Matching             Candidate Pipeline
                                                         │
                          screen → interview → debrief → offer → onboard
                                       │         │         │        │
                                  Interviews  Interviews  Offers  Onboarding
                                                                     │
                                                          push hire to HRIS
                                                                     │
                                                       Settings → HRIS Integration
```

Analytics reads across all of the above; it is a consumer, not a step.

### 2.4 Platform Admin (`/platform`) — new in M6

The operator tier above a single company's `/admin` portal — for whoever runs Career Hub
itself, never a hiring team. Same shell shape as `/admin` (sidebar + header), deliberately —
see M6.

```text
/platform                          Dashboard — stat tiles + open-jobs-by-company and
                                    "needs attention" (suspended companies) panels (M10)
/platform/companies                Companies — every company on the platform, plain table
/platform/companies/:companyId     Company detail — profile, stats, suspend/activate,
                                    "View as this company" (hands off into /admin scoped
                                    to that company)
```

Guarded by a real session since M13 — only a `PLATFORM_OPERATOR` session reaches this branch,
same rule every other protected surface follows. Also linked from the public site's footer
("Platform team? Platform admin.").

---

## 3. Technical architecture

### 3.1 Stack

| Concern | Choice |
| --- | --- |
| Runtime | Node 20.19+ or 22.12+ — pinned in `.nvmrc` (22.23.2) and in `engines` |
| Build | Vite 8 (Rolldown) |
| Framework | React 19 + TypeScript 6 |
| Styling | Tailwind CSS v4 via `@tailwindcss/vite` (CSS-first `@theme`, no `tailwind.config.js`) |
| Components | Shadcn UI (`new-york` style) over the unified `radix-ui` package |
| Icons | Lucide React |
| Routing | React Router v7 (`react-router-dom`), `createBrowserRouter` |
| Data grids | TanStack Table v9 (headless) |
| Forms | React Hook Form + Zod v4 via `@hookform/resolvers` |
| Utilities | `cn()` from the `cn` package, re-exported by `@/lib/utils` |

Shadcn components are **copied into the repo**, not imported from a package — they are
our source, free to edit. They live in `src/components/ui/`.

Two things about the current Shadcn registry worth knowing before running `shadcn add`:

- Generated components import `{ cn } from "cn"` — shadcn's own compiled
  clsx + tailwind-merge package, not a local file. `@/lib/utils` re-exports it, so both
  import paths work; leave the generated imports alone.
- They import from the **unified** `radix-ui` package (`import { DropdownMenu as … } from
  "radix-ui"`), so do not add individual `@radix-ui/react-*` packages — two copies of
  Radix in one tree causes context bugs.

### Typography

Poppins (loaded from Google Fonts in `index.html`) is the product typeface, set as
`--font-sans`. Data-grid text and dense admin chrome (sidebar, breadcrumbs, toolbar
buttons, card body copy) are capped at **13px**, written literally as `text-[13px]`.

**Do not turn that into a named token such as `text-table`.** It was tried and reverted.
`cn()` runs tailwind-merge, which only classifies `text-*` as a font size when the value
is a known size or an arbitrary length; an unrecognised name is treated as a text
*colour*. So `text-table` collided with real colour classes and the *later* one won:

- `cn("… text-table …", "… text-muted-foreground")` dropped the size → sidebar rendered
  at the inherited 16px.
- `cn(buttonVariants(), "text-table")` dropped `text-primary-foreground` → dark buttons
  rendered dark-on-dark with unreadable labels.

`text-[13px]` is an arbitrary length, so tailwind-merge files it under font-size and it
never fights a colour class. The reasoning is repeated as a comment in `src/index.css`.

### 3.2 Directory layout

```text
web/
├── components.json              Shadcn CLI config (style, aliases, css entry)
├── vite.config.ts               React + Tailwind plugins, "@" → ./src alias
├── tsconfig.app.json            "@/*" path mapping (must mirror the Vite alias)
└── src/
    ├── main.tsx                 createRoot + <RouterProvider>
    ├── index.css                Tailwind entry, design tokens, font + text-table
    ├── lib/utils.ts             cn(), plus parseLocal/daysBetween/isSameDay (date
    │                            arithmetic on mock `yyyy-MM-dd`/ISO strings — see M3f)
    ├── routes/
    │   └── index.tsx            Single route tree — public / portal / admin / platform
    ├── components/
    │   ├── ui/                  Shadcn primitives (button, card, table, alert-dialog, …)
    │   ├── page-header.tsx      Title + description + right-aligned actions
    │   ├── section-card.tsx     Titled panel frame — settings sections, dashboard
    │   │                        panels; the non-grid counterpart to DataTable
    │   ├── job-card.tsx         Pastel job listing — public `/jobs`, home page teaser,
    │   │                        and the seeker portal's Jobs page all render this
    │   ├── logo-mark.tsx        Gradient-stroke briefcase SVG — the brand mark on the
    │   │                        public, seeker, and platform admin shells
    │   ├── placeholder-screen.tsx  Stand-in for an unbuilt admin screen
    │   └── layout/              App shells
    │       ├── public-layout.tsx   Marketing nav + footer (links to /admin and /platform)
    │       ├── seeker-layout.tsx   Candidate top-nav shell
    │       ├── admin-layout.tsx    Sidebar + header + <Outlet/>; owns "current company"
    │       │                       state (M6), handed down via `<Outlet context={...}/>`
    │       ├── admin-sidebar.tsx   Grouped nav, collapsible rail, company switcher (M6)
    │       ├── admin-header.tsx    Breadcrumb, search, actions
    │       ├── admin-nav.ts        Nav config — sidebar AND breadcrumb read this
    │       ├── admin-outlet-context.ts  `useCurrentCompany()` — see M6
    │       ├── platform-layout.tsx   Same shell shape as admin-layout.tsx, on request
    │       ├── platform-sidebar.tsx  Same shape as admin-sidebar.tsx, no company switcher
    │       ├── platform-header.tsx   Same shape as admin-header.tsx, no search/New button
    │       └── platform-nav.ts       Own small nav config — not shared with admin-nav.ts
    └── features/                One folder per domain, screens + local components
        ├── auth/                login-page.tsx, signup-page.tsx
        ├── marketing/           landing-page.tsx, jobs-page.tsx, employers-page.tsx,
        │                        components/, data/jobs.ts (publicJobs, GRADIENT_TONES)
        ├── seeker/              one file per screen (overview/jobs/applications/
        │                        application-detail/interviews/offers/profile-page.tsx),
        │                        components/ (stage-tone.ts, format.ts), data/seeker.ts
        ├── platform/            companies-page.tsx, company-detail-page.tsx (M6),
        │                        platform-dashboard-page.tsx (M10) + its own data/
        │                        (platform-dashboard.ts, selectors only) and components/
        ├── not-found-page.tsx
        └── admin/
            ├── dashboard/       ← reads every other feature's data, owns none
            │   ├── dashboard-page.tsx
            │   ├── components/  4 panels + format.ts (day/time labels)
            │   └── data/dashboard.ts   selectors only, no mock rows
            ├── jobs/            ← TanStack Data Table; rows now carry `companyId` (M6)
            ├── matching/        ← reads jobs + candidates, owns no mock rows (M3l)
            ├── candidates/      ← TanStack Data Table
            ├── interviews/
            ├── offers/
            ├── onboarding/
            ├── analytics/
            └── settings/        ← forms + sections, not a grid
                ├── settings-page.tsx      section rail + one panel at a time
                ├── integrations-page.tsx  HRIS connector surface
                ├── components/  settings-section.tsx (the shared frame) + one
                │                file per panel
                └── data/        companies.ts (the `Company` entity, M6), workspace.ts,
                                  connectors.ts
```

**Rule of thumb:** anything reusable across two features goes to `components/`;
anything that only one screen uses stays in that feature folder.

### 3.3 Routing model

One route tree in `src/routes/index.tsx`, four top-level branches, each with its own
layout element so the shells never leak into each other:

```text
<PublicLayout>     "/"          → marketing pages, top nav with Login / Sign up
<SeekerLayout>     "/portal"    → candidate pages   (placeholder shell)
<AdminLayout>      "/admin"     → sidebar + header + <Outlet context={currentCompany}/>
<PlatformLayout>   "/platform"  → same shell shape as AdminLayout, <Outlet/>
```

**Auth is wired as of M13.** `/portal`, `/admin`, `/platform` are each wrapped in
`<RequireSession types={[...]}>` (`components/auth/require-session.tsx`): no session →
`/login`; wrong `type` → that type's own home. `/admin`'s `companyId` now resolves from the
signed-in session (`user.companyId`) rather than always the first company — but the sidebar
switcher itself (`AdminLayout`'s `companyId` state, M6) is still the mechanism that holds it,
not replaced outright; a `STAFF` session can still manually switch away from their own
company. Real enforcement of "a session can only touch its own company's data" is backend
work (checking `req.user.companyId` server-side on every resource endpoint), not a route-guard
concern — see `context/02_backend_architecture.md`.

### 3.4 Where TanStack Data Table goes

Two screens carry the heavy grids. Both are marked with `TODO(tanstack)` in the source.

- **Job Management** (`features/admin/jobs/`) — columns: title, department, location,
  employment type, status, candidate count, owner, posted date. Needs sorting, faceted
  filters (status / department), global search, pagination, row selection for bulk
  publish/close, and a per-row actions menu.
- **Candidate Pipeline / ATS** (`features/admin/candidates/`) — columns: candidate, role
  applied for, stage, source, rating, last activity, owner. Needs stage + role faceting,
  saved views, column visibility, row selection for bulk stage moves, and a row click that
  opens the candidate drawer. A kanban-by-stage toggle shares the same data.

The intent is a shared `components/data-table/` built once — `<DataTable>`,
`<DataTableToolbar>`, `<DataTablePagination>`, `<DataTableColumnHeader>`,
`<DataTableFacetedFilter>` — and reused by both, rather than two bespoke grids.

### 3.5 Visual direction

Reference: the dense productivity-SaaS look supplied at kickoff (Starline-style board).
Concretely — a narrow left sidebar with grouped, quiet nav sections; a light neutral
canvas rather than pure white; a compact sticky header carrying breadcrumbs on the left
and actions on the right; and data rows that stay legible at density, using small pill
badges for categorical values. Dark mode is tokenised from the start.

### 3.6 Running it

```bash
cd web
nvm use          # reads .nvmrc — Vite 8 will not boot on Node < 20.19
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc -b && vite build
```

Two traps worth knowing, both already hit once:

- On Node 20.11 the build dies with `node:util does not provide an export named
  'styleText'`. That is the Node version, not the code. Use `nvm use`.
- If `npm install` ran under the wrong Node, npm can skip the optional native binding and
  the build fails with `Cannot find module '@rolldown/binding-darwin-arm64'`. Fix by
  deleting `node_modules` and `package-lock.json` and reinstalling on the pinned Node.

---

## 4. Data model sketch (not yet implemented)

Enough to keep column definitions and route params consistent:

- **Job** — id, title, department, location, employmentType, status
  (`draft | open | paused | closed`), openings, hiringManager, createdAt.
- **Candidate** — id, name, email, phone, source, résumé, tags.
- **Application** — joins Candidate × Job; stage
  (`applied | screening | interview | offer | hired | rejected`), rating, owner, activity.
- **Interview** — application, panel, scheduled slot, type, scorecards.
- **Offer** — application, compensation, approval chain, e-sign status, start date.
- **OnboardingTask** — hire, owner, due date, status.

No backend yet. Screens render from local mock data until an API exists; keep mocks in
the feature folder that owns them so swapping in a real fetch is a one-file change.

---

## 5. Project state

### Done

**M0 — Foundation** (2026-09-20). Verified with `npm run build` (`tsc -b` clean).

- Vite counter boilerplate removed — `App.tsx`, `App.css`, and the demo assets are gone;
  `main.tsx` now mounts `<RouterProvider>` only.
- Tailwind v4 via `@tailwindcss/vite`, tokens and dark mode in `src/index.css`.
- Poppins wired as `--font-sans`; `--text-table` (13px) applied to the table primitive.
- Shadcn UI foundation: `components.json`, `@/lib/utils`, `@/*` alias in both Vite and
  TypeScript, plus 16 primitives in `components/ui` (button, card, badge, input, label,
  separator, avatar, dropdown-menu, sheet, tooltip, table, tabs, select, checkbox,
  skeleton, scroll-area).
- React Router v7 tree in `src/routes/index.tsx`, split public / portal / admin, with a
  404 catch-all.
- Admin shell: collapsible sidebar (icon rail on desktop, Sheet drawer on mobile),
  sticky header with breadcrumb + search + actions, scrolling content area. Sidebar and
  breadcrumb both read `components/layout/admin-nav.ts`.
- Placeholder screens behind every admin route, each stating its own scope; the two grid
  screens also list their planned columns and table features.
- Public landing page with the top nav carrying Login / Sign up; `/login` is a working
  React Hook Form + Zod form (no backend) that doubles as the reference for that pattern.
- Node pinned via `.nvmrc` + `engines` after the toolchain turned out to need ≥20.19.

Not done in M0: auth, any real data, and the data table itself.

**M1 — Job Management grid** (2026-09-20). Verified with `npm run build`.

The reusable layer lives in `src/components/data-table/` and is the only place a grid is
configured. `/admin/jobs` is its first consumer; the ATS view reuses it as-is.

- `table-features.ts` — the one feature set every grid registers. **v9 is opt-in**: you
  pass `features` to `useTable`, and the row-model factories (`createFilteredRowModel`,
  `createSortedRowModel`, `createPaginatedRowModel`) live *inside that same object*, not
  as separate `getXRowModel` options like v8.
- `use-data-table.ts` — owns sorting, column filters, global filter, selection, column
  visibility, and pagination state. Also exports `multiSelectFilter` for faceted columns.
- `data-table.tsx`, `-toolbar`, `-column-header`, `-faceted-filter`, `-view-options`,
  `-pagination` — the chrome, all driven off the table instance.
- `cells.tsx` — presentational parts shared by every grid: `EntityLogo` (gradient
  initials tile), `TagPill` / `TagPillGroup`, `StatusBadge` (dot + tone), `PersonAvatar`,
  `PersonCell`, `AvatarStack`. Colours are hashed from the label so a value keeps its
  colour across screens.

Job Management (`features/admin/jobs/`) adds only what is domain-specific: `data/jobs.ts`
(24 mock requisitions) and `components/job-columns.tsx`. The page supplies status tabs,
which pre-filter the rows before the table sees them.

Two v9 typing notes, both already hit:

- Component generics over row data must be written `<TData extends RowData>`; TanStack's
  `RowData` is a union and an unconstrained generic fails it.
- `Column` is invariant in its value type, so a `Column<…, string>` will not fit a
  `Column<…, unknown>` prop. `DataTableColumnHeader` and `DataTableFacetedFilter`
  therefore type their `column` prop **structurally** (just the methods they call),
  which avoids a cast at every column definition. Keep that approach for new parts.

**M2 — Candidate Pipeline grid** (2026-09-20). Verified with `npm run build`.

Built entirely on the M1 layer — no new table plumbing. `features/admin/candidates/` adds
only `data/candidates.ts` (29 mock applications) and `components/candidate-columns.tsx`.

A row is an **application**, not a person: the same candidate can appear against two
roles, so `id` is the application id and is used as the row id.

Columns: candidate (avatar + email), role applied for, stage, source, rating, last
activity, owner, row actions. Faceted filters on stage, role, source, and owner.

Two shared pieces changed, both to keep the two grids identical rather than to add
features:

- `StatusBadge` gained an `accent` (violet) tone — the funnel has six stages and there
  were only five tones, so two stages would have shared a colour.
- The status-tab strip moved out of the jobs page into `components/data-table/view-tabs.tsx`
  as `<ViewTabs>`, now used by both grids. It pre-filters rows before the table sees
  them, so it composes with the toolbar's column filters rather than fighting them.

Still open on this screen (deliberately not built): the candidate drawer and the
kanban-by-stage toggle.

**M3a — Interview Management grid** (2026-09-20). Verified with `npm run build`.

Third consumer of the M1 layer; nothing shared changed this time. `features/admin/interviews/`
adds `data/interviews.ts` (26 mock interviews) and `components/interview-columns.tsx`.

A row is one scheduled interview against one application, so a candidate in a multi-round
loop appears once per round.

Columns: candidate (avatar + role sub-label), type, scheduled (date + mode icon + time
range derived from `durationMins`), status, panel (avatar stack), scorecards (`2/3`,
muted until complete), row actions. Sorted soonest-first by default. Faceted filters on
status and type.

Note: there is deliberately **no Role filter** here. Role is a sub-label inside the
candidate cell, not its own column, so `table.getColumn('role')` would be undefined and
the filter would silently render nothing. A faceted filter only works against a real
column — add the column first if one is wanted.

**M3b — Offer Management grid** (2026-09-20). Verified with `npm run build`.

Fourth consumer of the M1 layer; nothing shared changed. `features/admin/offers/` adds
`data/offers.ts` (24 mock offers) and `components/offer-columns.tsx`.

Columns: candidate (avatar + role sub-label), compensation (base formatted as currency,
equity as sub-label), status, approvals (approver avatar stack + `2/3`, muted until the
chain is complete), start date, owner, updated, row actions. Sorted by most recently
updated. Faceted filters on status and owner.

Note on tones: `Draft` and `Expired` intentionally share the neutral tone — both mean
"nothing is live with the candidate", and the label distinguishes them. That is the one
place a tone is reused; elsewhere each status has its own.

**M3c — Onboarding grid** (2026-09-20). Verified with `npm run build`.

Fifth consumer of the M1 layer; nothing shared changed. `features/admin/onboarding/` adds
`data/hires.ts` (22 mock onboarding records) and `components/hire-columns.tsx`.

A row is one hire's onboarding, created when an offer is accepted — so this screen is
where the Offers flow lands.

Columns: new hire (avatar + role sub-label), start date (+ department sub-label), status,
tasks (`7/12`), documents (`2/4`), owner, HRIS sync, row actions. Sorted soonest-start
first. Faceted filters on status, HRIS sync, and owner.

The `hrisSync` field (`Not started | Pending | Synced | Failed`) is the same signal the
Settings → HRIS Integration screen will report against — build that screen off this
field rather than inventing a second source of truth.

**M3d — Analytics** (2026-09-20). Verified with `npm run build`. **Not visually checked
in a browser yet** — see the caveat at the end.

Charting is **Recharts** via the Shadcn `chart` component (`components/ui/chart.tsx`),
which is the standard pairing and wires series colours to our CSS tokens.

New shared pieces in `components/charts/`:

- `chart-card.tsx` — frame for one chart: title, description, and a **chart/table
  toggle**. The table twin is not decoration; it is how a value stays readable when
  colour cannot carry it, and it is why tooltips are allowed to be an enhancement
  rather than the only way to read a number.
- `stat-tile.tsx` — a single headline number with a delta. The delta always ships an
  arrow icon plus a worded label, never colour alone.

`features/admin/analytics/` adds `data/analytics.ts` (mock, keyed by date range so the
one filter re-slices every panel) and `components/analytics-charts.tsx` (four charts).

#### Chart colour tokens — do not change these by eye

`--chart-1..5` in `index.css` are a **validated categorical palette**, in fixed slot
order, with separately-chosen dark steps. `--chart-step-1..5` is a validated **ordinal
ramp** (one hue, light→dark) used only by the funnel, which has genuinely ordered stages.

These replaced the Shadcn default chart colours. They were checked with a validator for
lightness band, chroma floor, colour-vision-deficiency separation, normal-vision
separation, and contrast against our card surfaces (`#ffffff` light, `#171717` dark) —
all pass in both modes. **Re-run that validation before changing any value**; "these look
different enough" is not a check. Three light-mode hues sit below 3:1 contrast, which is
why every chart carries visible direct labels and a table view.

Rules the charts follow, worth keeping: one y-axis only (never dual-axis); one filter row
above everything it scopes, never per-chart filters; solid hairline gridlines, never
dashed; a legend whenever there are two or more series, with the endpoint direct-labelled
rather than every point; one series → one colour, and an ordinal ramp only for ordered
categories.

**Caveat:** the build passes and the palette is validated, but the charts have **still not
been opened in a browser** — no browser tooling was available in the M3e session either.
The flagged x-axis risk on "Hires by source" was addressed by reading the code rather than
by looking at it (see M3e below), so the screen is still owed one visual pass.

**M3e — Settings + HRIS Integration** (2026-09-20). Verified with `npm run build`.

The first admin screens that are **not** grids. Settings is a form-and-sections surface,
so it gets its own frame the way the grids got `components/data-table/`:
`features/admin/settings/components/settings-section.tsx` exports `<SettingsSection>`
(header + body + footer action row) and `<SettingsField>` (label + control + one line of
help that the error replaces). Every panel on both screens sits in that frame.

Two Shadcn primitives were added to `components/ui/` for this: `switch.tsx` and
`textarea.tsx`. Both are the stock `new-york` sources over the unified `radix-ui` package.

**Settings** (`/admin/settings`) — a section rail on the left, one panel at a time on the
right. The rail is `components/settings-nav.tsx`; it reuses the `<ViewTabs>` active
treatment so the two chrome strips read as one system. Section state is local — no
`?section=` deep link yet, which is worth adding once a save can fail mid-edit.

Panels, all reading `data/workspace.ts`: Company profile, Team and roles, Pipeline stages,
Templates, Integrations (a summary that links out, never a second copy of the screen).

This is where React Hook Form + Zod finally gets real use beyond `/login`:

- **Company profile** — `register`-based, pre-filled and long-lived, so it tracks
  `isDirty` to decide whether Save and Reset are live. On submit it `reset(values)`,
  which is how a real save would clear the dirty flag.
- **Pipeline stages** — the add-stage field validates shape in the schema but checks
  *uniqueness in the submit handler* via `setError`. Uniqueness depends on the live list,
  and putting it in the schema would mean rebuilding the schema on every keystroke.
- **Sync settings** (integrations screen) — `Select` and `Switch` are controlled, so they
  go through `Controller` rather than `register`. That is the difference to copy when a
  new form needs a non-native control.

Team and Templates deliberately use the plain `ui/table` primitive rather than a
`DataTable`: there is no sorting, filtering, or paging worth doing over a handful of rows,
and the grid chrome would dwarf the content. A settings list is not a sixth grid.

**HRIS Integration** (`/admin/settings/integrations`) — connector catalogue grouped by
category (HRIS / Calendar / E-signature), sync settings, field mapping, and the sync log.

The constraint that shaped it: **`hrisSync` on the onboarding records is the only source
of truth for sync state.** The page holds one working copy of that field, seeded by
`initialSyncStates()` from `hires`, and *both* the health tiles and the log derive from
that one copy — so retrying a record moves the counts in the same tick. `data/connectors.ts`
holds the connector catalogue and field mapping but deliberately holds no sync state, and
says so at the top.

Two smaller consequences of that rule:

- The tone map for `hrisSync` moved out of `hire-columns.tsx` into
  `features/admin/onboarding/components/hris-tone.ts`, so the onboarding grid and the
  integration screen render a state identically. It lives with the field it describes.
- Exactly one HRIS is shown as connected, because an onboarding record carries a single
  sync state and a second live HRIS would have nowhere to report. BambooHR is the
  placeholder — the open question below is still open.

The health tiles are **not** `<StatTile>`: that tile is built around a period-over-period
delta, and there is no previous period here. Inventing one would be a lie dressed as a
metric, so the tiles show a count, a status badge, and the denominator.

Not built, deliberately: the provider setup flows (OAuth / API key), the field-mapping
editor (it needs the connector's real schema to populate the options), and invite/template
editing. Those buttons are inert and carry `TODO(api)`.

**Analytics follow-up.** "Hires by source" now uses horizontal bars with a fixed-width
category axis, matching `TimeInStageChart` in the same file. The old vertical bars put
wordy labels ("Careers page") on the x-axis with `interval={0}`, which at phone width gave
each of five ticks ~58px for a ~66px label — they collided. A category axis gives each
label its own line, so it cannot overlap at any width. **This was reasoned from the code,
not seen in a browser** — it still wants a visual confirmation.

**M3f — Dashboard** (2026-09-20). Verified with `npm run build`.

The dashboard was the last placeholder admin screen. Its defining rule: **it has no mock
data of its own.** `features/admin/dashboard/data/dashboard.ts` holds only selectors —
`summarise`, `pipelineByStage`, `upcomingInterviews`, `needsAttention`, `recentActivity` —
that read `jobs`, `candidates`, `interviews`, `offers`, and `hires` from their own feature
modules. A stat tile and the grid it links to can never disagree, because they are the same
read. (Analytics is the one screen that does *not* follow this — it kept its own
`data/analytics.ts` from M3d, so its figures are not guaranteed to match the dashboard's;
see the open question below.)

Two shared pieces were promoted out of single-feature homes because the dashboard became a
second consumer, following the project's own rule of thumb:

- `components/section-card.tsx` — was `settings/components/settings-section.tsx`
  (`SettingsSection`/`SettingsField`), renamed `SectionCard`/`SectionField` and moved to
  `components/`. All of Settings' panels and all four dashboard panels now build on it —
  it is the non-grid counterpart to `DataTable`.
- `candidates/components/stage-tone.ts` — the `STAGE_TONE` map lived inline in
  `candidate-columns.tsx`; it now lives beside `PipelineStage` and is read by both the ATS
  grid and the dashboard's pipeline panel, the same pattern `onboarding/components/
  hris-tone.ts` set in M3e.

The four panels, each in `dashboard/components/`:

- **Pipeline by stage** — a share bar per stage. Hired and Rejected are shown without a
  bar (0%): they have left the active pipeline, so a percentage of it would misstate them.
- **Upcoming interviews** — the next 7 days, soonest first, cancelled rounds dropped.
- **Needs attention** — stalled applications (no movement in 14+ days), offers awaiting
  approval, interviews awaiting feedback, blocked onboarding, and HRIS sync failures, each
  linking to the screen that resolves it. Zero-count items are **dropped, not shown as
  "0"** — a dashboard full of zeroes teaches people to stop reading it. "Reqs past target
  close date" from the original placeholder scope was left out: `Job` has no target-close
  date field, and adding one just for this panel would be inventing a data model rather
  than reading one.
- **Recent activity** — the applications with the most recent `lastActivity`, reporting the
  stage each is in *now*. The mock data has no event log, so this deliberately does not
  claim "moved to Interview" — only "last touched, N days ago, currently in Interview."

The stat tiles ("Open requisitions", etc.) replaced the placeholder's "Last 30 days"
button outright rather than wiring it to anything: nothing on this screen is a
period-over-period figure yet (no previous snapshot exists in the mocks), so a range
control with nothing to scope would be decorative. Same reasoning as the HRIS Integration
health tiles in M3e not being `<StatTile>`.

**Local-date parsing.** `data/dashboard.ts` exports `parseLocal`, used everywhere a mock
date string (`'2026-09-18'` or `'2026-09-18T10:30:00'`) needs comparing against "now".
Plain `new Date('2026-09-18')` parses as UTC midnight, which is the *previous* day anywhere
behind UTC — every other screen in the codebase sidesteps this by only ever formatting
dates for display, never comparing them. The dashboard is the first screen to need date
arithmetic, hence the helper.

**Caveat, same as Analytics and Settings:** built and verified with `npm run build` only —
no browser tooling was available in this session either. The derived counts were sanity
checked with a standalone script against today's date (2026-09-20, which the mock data
happens to be anchored around) and are non-degenerate, but the screen itself has not been
looked at.

**M3g — New job form** (2026-09-20). Verified with `npm run build`.

The first create flow on any grid. `/admin/jobs` → New job now routes to `/admin/jobs/new`
(`features/admin/jobs/new-job-page.tsx`) rather than opening a drawer — 9 user-facing
fields (title, department, location, work mode, employment type, openings, status, hiring
manager, tags) crossed the "many fields → its own page" line the request set. A future
create flow with fewer fields (e.g. inviting a team member) should use a `Sheet`/dialog
instead; this is not "every create flow is a page," just this one.

`data/jobs.ts` gained one function, `addJob(input)`: it generates the next `JOB-####` id,
fills in the fields a new req doesn't have yet (`candidates: 0`, empty `candidateNames`,
`postedAt` = today), and pushes onto the same in-memory `jobs` array the grid reads. There
is still exactly one array — the form does not keep its own copy of what it created.

One typing note worth keeping for the next coerced-number field: `openings` is
`z.coerce.number()`, so the form's *input* shape (a string from the `<input>`) and its
*validated output* shape (a number) differ. `useForm` needs its third generic
(`useForm<InputType, unknown, OutputType>`) or `handleSubmit`'s callback type and the
actual coerced value disagree. Plain `z.infer` is enough when nothing in the schema
coerces.

**M3h — Add candidate drawer** (2026-09-20). Verified with `npm run build`.

The predicted case from M3g actually showed up: `/admin/candidates` → Add candidate has
only 5 user-facing fields (name, email, role, source, owner — `department` is derived, not
asked for), so it's `AddCandidateSheet` (`candidates/components/add-candidate-sheet.tsx`),
a `Sheet` on the right, not a page. Same `addCandidate(input)` one-array pattern as
`addJob`: pushes onto the live `candidates` array, no second store.

"Role" is a select over **open requisitions** (`jobs.filter(status === 'Open')`), not free
text — picking one supplies `department` from the matching `Job` automatically, and an
application against a closed or paused req isn't a state the form can produce. This is the
first place two admin features are wired together instead of each reading its own island
of mock data.

Every new application starts at `Applied` with `rating: 0` — there is no field for either,
matching how `addJob` doesn't expose `candidates`/`candidateNames`.

**Bug fixed in the same pass, not introduced by it:** `roleOptions`, `sourceOptions`, and
`ownerOptions` in `candidates-page.tsx` were `useMemo(..., [])` — computed once and frozen,
so their facet *counts* never updated even before this session touched the file (adding a
candidate anywhere, including by editing the mock array by hand, wouldn't move them). Fixed
by adding a `version` counter, bumped on every successful add, to their dependency arrays
alongside `visibleCandidates` and `countByStage`. `candidates` is a plain mutated array with
no reactivity of its own, so this counter is what actually tells React to re-read it —
worth reusing this pattern rather than re-deriving it if another mutate-in-place add flow
follows.

**Known gap, not fixed:** `pipelineRoles` and `pipelineOwners` (the *options themselves*,
not their counts) are computed once at module load from `Array.from(new Set(...))`. A role
new to the pipeline can't appear this way today since the role select only offers roles
already tied to an open job, but a genuinely new owner name typed into the Add Candidate
form will not appear as a facet option until a full page reload. Fixing it means turning
those two exports into functions the page calls with `version` as a dependency, the same
shape `addJob`'s sibling `departments` export in jobs.ts already has. Left alone here
because the request was the form, not a facet-filter rewrite — flag if it should be next.

**Fix — Select height mismatch** (2026-09-20). In both `AddCandidateSheet` and
`new-job-page.tsx`, `SelectTrigger` was passed `size="sm"` (32px) while `Input` next to it
is a fixed 36px, so the fields in the same form didn't line up. Removed `size="sm"` from
every `SelectTrigger` that sits beside an `Input` in those two forms — the default size is
36px and matches. `sync-settings-form.tsx` and `team-section.tsx` keep `size="sm"`
deliberately: neither puts a `Select` next to an `Input` in the same row, so there was
nothing to mismatch. **Rule of thumb going forward:** when a form mixes `Select` and
`Input` as sibling fields, leave `SelectTrigger` at its default size; only drop to `sm`
where nothing else in the row needs to align with it (a table cell, a lone control).

**M3i — Schedule interview page** (2026-09-20). Verified with `npm run build`.

`/admin/interviews` → Schedule interview routes to `/admin/interviews/new`
(`interviews/new-interview-page.tsx`). Seven fields, one of them a multi-select — closer to
the new-job page's shape than the add-candidate drawer's, so this is a page too. Same
one-array pattern again: `addInterview(input)` in `data/interviews.ts` pushes onto the live
`interviews` array; every new round starts `Scheduled` with `scorecardsSubmitted: 0`.

"Candidate" is a select over applications **still active in the pipeline**
(`stage !== 'Rejected' && stage !== 'Hired'`) — picking one supplies `role`, the same
tie-in `AddCandidateSheet` uses for open requisitions. "Panel" is a multi-select over
active team members (`settings/data/workspace.ts` → `teamMembers`), which is the first
place a form reaches into a *third* feature's data rather than just the two directly
upstream of it (interview ← candidate ← job normally; here also interview ← team roster).

Two small additions that came out of this screen and are reusable beyond it:

- `INTERVIEW_MODES` — `InterviewMode` was a bare union (`'Video' | 'On-site' | 'Phone'`)
  with no backing array, so there was nothing to map over for a `Select`. Promoted to a
  `const` array the same way `WORK_MODES` already works, and the type now derives from it.
- `interviews/components/panel-picker.tsx` — a plain bordered checkbox list for a
  form-field multi-select. `DataTableFacetedFilter` is the closest existing multi-select,
  but it is wired to a table column's filter value, not a form field, so it wasn't reused
  as-is. If a future form needs the same shape (checkable list, not a table filter), copy
  this component rather than bending the faceted filter to a job it wasn't built for.

Unlike M3g and M3h, this page needed no `version`-counter workaround: Schedule interview is
a full route navigation like New job, not a drawer that keeps the parent page mounted, so
`InterviewsPage` simply remounts and re-reads `interviews` fresh when the user navigates
back. The `version` pattern is specifically for a create flow that stays over the same
mounted page (a `Sheet` or dialog) — worth remembering which shape a new create flow needs
before reaching for that pattern.

**Fix — date and time fields must use Shadcn pickers, never native inputs** (2026-09-20).
Standing rule, requested explicitly: no `<input type="date">` or `<input type="time">`
anywhere in the app. Two new shared components cover it:

- `components/date-picker.tsx` — the standard Shadcn composition, `Popover` + `Calendar`
  (`react-day-picker` via `date-fns`). Added with `npx shadcn add calendar popover`, which
  pulled in `date-fns` and `react-day-picker` as dependencies. The value on the outside is
  still a plain `yyyy-MM-dd` string, so it drops into a Zod string field exactly like
  `Input` did — nothing about the surrounding form schema changes.
- `components/time-picker.tsx` — there is no first-party Shadcn time picker, so this is
  the documented community pattern: two `Select`s (hour, minute in 15-minute steps,
  matching the granularity `durationMins` already uses) inside one bordered shell sized to
  match `Input`'s 36px. Value is `HH:mm`, 24-hour.

Both are controlled components, so they go through `Controller`, the same as every other
non-native field in these forms. `new-interview-page.tsx`'s Date and Time fields were the
first consumers; `new-offer-page.tsx`'s Start date is the second (`DatePicker` only —
offers don't have a time-of-day). Swap any future native date/time input for these rather
than reaching for `<input type="date">` again.

**M3j — Create offer page** (2026-09-20). Verified with `npm run build`.

`/admin/offers` → Create offer routes to `/admin/offers/new` (`offers/new-offer-page.tsx`).
Six fields, one a multi-select (approvers) — same shape call as the schedule-interview
page, so this is a page too. `addOffer(input)` in `data/offers.ts` follows the same
one-array pattern as the other three `add*` helpers; a new offer always starts `Draft`
with `approvalsReceived: 0` — sending it for approval is a grid action, not part of
creating it.

"Candidate" is a select over applications **at the `Offer` stage specifically**, not every
active application like the schedule-interview page's filter — an offer only makes sense
once a candidate has actually reached that point in their pipeline. Picking one supplies
`role` and `department`, the usual tie-in.

"Approvers" is filtered to `Admin` and `Hiring manager` team members — read off the
`ROLE_PERMISSIONS` copy already on the Settings → Team screen ("Hiring manager: … plus
offer approval for those roles"), not a new rule invented for this form.

**`PanelPicker` promoted to `PeoplePicker`.** It moved from
`interviews/components/panel-picker.tsx` to `components/people-picker.tsx` and lost the
"panel" name, since Offer Management's approvers field is now a second consumer of the same
checkbox-list-of-names shape. Same reasoning as `section-card.tsx` in M3f: a component used
by two features belongs in `components/`, not inside the feature that happened to write it
first. Reach for `PeoplePicker` for any future "pick several people" field rather than
writing a third version.

**M3k — Add hire drawer** (2026-09-20). Verified with `npm run build`.

`/admin/onboarding` → Add hire is `AddHireSheet`
(`onboarding/components/add-hire-sheet.tsx`), a `Sheet` — five fields, no multi-select, so
the drawer treatment like `AddCandidateSheet` rather than a page. Same `version`-counter
refresh pattern as `CandidatesPage`, since a `Sheet` keeps `OnboardingPage` mounted under it.
`addHire(input)` in `data/hires.ts` is the fourth `add*` helper following the one-array
pattern.

"Accepted offer" is the tie-in field, matching the context doc's own description of this
screen ("created when an offer is accepted") — the select only offers **accepted offers
that don't already have an onboarding record**, matched by candidate name since `Offer` and
`Hire` share no id. Picking one supplies name, role, and department, and suggests a start
date (the offer's own, via `setValue` inside the `Select`'s `onValueChange` — the field
stays editable afterward, it's just a starting point, not a lock).

**Worth knowing when demoing this:** with the current mock data, all four `Accepted`
offers already have a matching onboarding record, so the picker starts **empty**
("No accepted offers are waiting to be onboarded.") on a fresh load. That's the dedupe
rule working correctly against this particular snapshot, not a bug — to see the form with
options, flip an offer's `status` to `'Accepted'` in `offers/data/offers.ts` first (pick
one whose candidate isn't already in `hires`), or accept a `Draft`/`Sent` offer through a
later screen once that mutation exists.

`tasksTotal` and `documentsRequired` are asked for directly (defaulting to 12 and 4, the
values most existing records use) rather than derived from a template, because there is no
onboarding-checklist-template concept in the data model yet — see the open question below.

**Owner is a `Select` over the team roster, not `Input`.** Fixed in response to a direct
question about the flow: typing invites typos and one-off values that fragment the Owner
facet filter, which is exactly the `onboardingOwners`-staleness gap M3h flagged for
candidates. Sourced from `teamMembers`, active members, no role restriction — unlike
Approvers, coordinating onboarding (or owning an offer) isn't limited to a couple of roles.

Immediately followed by the same fix on `new-offer-page.tsx`'s Owner field, once it was
pointed out that screen had the identical problem — same `ownerNames` derivation, same
`Select`. So as of this session, **Owner/Panel/Approvers on the interview and offer forms,
and Owner on the hire drawer, are all `Select`s over `teamMembers`.** The two fields still
on free text are `AddCandidateSheet`'s Owner and `new-job-page.tsx`'s Hiring manager —
not changed because neither was raised, not because there's a reason to treat them
differently. **Rule of thumb now:** a new "who owns/approves/runs this" field should be a
`Select` over `teamMembers` from the start; free text for a person's name is the exception
to justify, not the default.

**M3l — Hybrid Matching** (2026-09-20). Verified with `npm run build` + `eslint`. Not one of
the original nine admin routes — added on direct request, after being asked what from a given
feature checklist ("hybrid matching, interview scheduling, offer management, onboarding, HRIS
integration, analytics, accessibility audit, live pilot, larger usability study") wasn't built
yet. Everything else on that list already had a screen; the last three
(accessibility audit / live pilot / usability study) are QA and rollout activities, not
screens, so they were flagged as not applicable to a route rather than built.

New route `/admin/matching`, sidebar entry between Job Management and Candidate Pipeline —
that's where it acts in the hiring flow: after a req opens, before a candidate has committed
past screening for whatever role they actually applied to.

**"Hybrid" = one automated signal blended with one human signal**, the standard meaning of the
term in ATS products: keyword overlap on skill tags (automated) plus the recruiter's own
1–5 rating (human-in-the-loop), plus a smaller automated department-fit term. Weights (in
`data/matching.ts`): skill 55%, rating 25%, department 20%. Matches below 40 are dropped
entirely rather than shown — same "don't show noise as if it were signal" reasoning as
dropping zero-count dashboard panels.

**No mock data of its own**, same rule the dashboard follows — `matchesForJob()` reads the
existing `jobs` and `candidates` arrays and derives everything else. The one nontrivial piece:
`Candidate` has no `skills` field in the ATS mock, so `inferredSkills()` reuses the tags of the
job the candidate actually applied to (`candidate.role` already equals that job's `title` —
the same string-matching convention `dashboard.ts` and the interview/offer mocks already rely
on) instead of hand-authoring a second, parallel skills list for all 30 candidates. Only
candidates still at `Applied` or `Screening` for their current role are considered —
recommending someone already at Interview/Offer/Hired elsewhere would undercut a process
already in motion, which is also why a candidate is never matched against the job they're
already pipelined for (that's not a "match," they're already in it).

With the current mock data this is genuinely sparse: only 3 of 15 open reqs clear the match
bar, because so few candidates are still at Applied/Screening (14 of 30) and skill-tag
vocabularies barely overlap across unrelated jobs — verified by actually running
`matchesForJob()` over every open job, not just reading the code. That's treated as the
feature working correctly against this snapshot, not a bug — same stance M3k took when the
Add Hire picker started empty. `openJobs[0]` (Senior Frontend Engineer) does have a match, so
the screen isn't empty on first load.

UI: a left rail of open requisitions (plain buttons, not `<ViewTabs>` — this list scrolls and
has no counts to show) plus a `SectionCard` of ranked matches on the right, each row showing
the candidate's current stage (`STAGE_TONE`, reused as-is from `candidates/components/
stage-tone.ts` so a stage badge never looks different between the two screens), the matched
skill tags (`TagPillGroup`), and a tier badge + hand-rolled percentage bar (`Strong / Good /
Fair match` via `components/tier-tone.ts`) — no `Progress` primitive exists in `components/ui`
yet, and a two-line div bar didn't justify adding one.

**Fix, same session:** the public and seeker headers' logo mark (`Sparkles`, `bg-primary`
square) was replaced with `components/logo-mark.tsx`, `<LogoMark>` — a hand-drawn briefcase
icon (job-related, not a generic sparkle) with an inline SVG `linearGradient` stroke
(orange → rose → violet, the same three stops the hero headlines and background blobs already
use), on request, because the previous icon was disliked. The admin sidebar still has its own
`Sparkles` mark (`admin-sidebar.tsx`) — left alone since only the public/seeker headers were
asked about, so the three shells' brand marks are no longer identical. Worth reconciling if
that inconsistency itself becomes the next complaint.

**M5a — Marketing home page** (2026-09-20). Verified with `npm run build`. Out of
milestone order — done on direct request, ahead of the admin surface being finished; M4
and the rest of M5 (Job Seeker portal) are still not started.

`LandingPage` (`features/marketing/landing-page.tsx`) went from a thin placeholder to five
composed sections, each its own file in `features/marketing/components/`:

- `landing-hero.tsx` — dark full-bleed panel, headline, a search bar (keyword input +
  location/type `Select`s + a button linking to `/jobs`) and a popular-searches row, plus a
  three-stat strip. `/jobs` is still a placeholder page, so the query string isn't read
  yet — the shape is forward-compatible with when it is, same as other inert TODOs in this
  codebase.
- `category-grid.tsx` — six pastel gradient tiles, one per job category.
- `featured-jobs.tsx` — the pastel-card job listing, modelled on a reference board the
  request supplied: company mark, title, tag pills, salary, location, a bookmark icon.
- `how-it-works.tsx` — three numbered steps on gradient cards.
- `landing-cta.tsx` — closing banner split candidate/employer.

**Content lives in `features/marketing/data/landing.ts`, deliberately separate from
`features/admin/jobs/data/jobs.ts`.** A public listing card and an internal requisition
show different fields (company + salary band + posted-date vs. department + hiring
manager + pipeline count), and the public/admin shells are meant to stay decoupled — see
the comment in `routes/index.tsx`. `GRADIENT_TONES` there is the one shared palette (five
pastel tones, light + dark variants) cycled across categories, job cards, and the
how-it-works steps so the whole page reads as one colour system.

**New standing rule, requested explicitly: icons are used sparingly on public/marketing
pages, not as decoration on every heading or tile.** The category tiles carry no icon at
all — a big coloured letter mark instead. The job cards use exactly two (bookmark, location
pin). The how-it-works steps use a number, not a number-plus-icon. This is a **different
density rule than the admin portal**, where `DataTableColumnHeader` icons and the sidebar
nav icons are the norm (dense chrome, scanned quickly) — don't port the admin icon density
onto `features/marketing/` or `features/seeker/` screens.

**Not visually checked in a browser** — no browser/screenshot tool was available in this
session, same limitation noted for the admin screens since M3d. Worth a look before calling
this done, particularly the hero's search bar at phone width (three controls plus a button
in one row is the most cramped part of the layout) and gradient legibility in dark mode.

**Fix, same day, from a screenshot the user sent:** three real problems in the first pass.

- The location/type `Select` triggers were `bg-neutral-50` inside a `bg-white` search bar —
  near-identical colours, so the fill was invisible and the (already low-contrast)
  placeholder text was barely legible. Fixed to `bg-neutral-100` with an explicit border and
  `text-neutral-900`, so the control reads as a distinct control rather than blending into
  the white bar it sits in. **Lesson for any future light-on-light or dark-on-dark
  control: don't rely on the default `muted-foreground` placeholder colour for contrast —
  set an explicit text colour when the surrounding surface isn't the page background.**
- The hero was inset (`mx-auto max-w-6xl px-4 pt-10`, `rounded-3xl`), leaving a page-coloured
  gap above and to the sides, disconnected from the sticky header. Changed to full-bleed:
  the `<section>` itself now carries the gradient edge-to-edge with no top padding, so it
  sits flush under the header; only an inner `div` is constrained to `max-w-6xl` for the
  actual content.
- Flat `bg-neutral-950` swapped for a `from-slate-950 via-violet-950 to-slate-950` gradient
  plus two soft blurred colour blobs (orange, violet) behind the content — offered as an
  explicit "you can use another colour instead of black" alternative, not a forced choice.
  Kept dark enough that the white text and the white search bar still read clearly.

**M5b — Public job board with a left filter panel** (2026-09-20). Verified with
`npm run build`. `/jobs` went from a `MarketingPlaceholder` stub to a real screen, moved
into its own file (`features/marketing/jobs-page.tsx`, exporting `PublicJobsPage`) since
it stopped being a thin placeholder — `EmployersPage` stays in `marketing-pages.tsx` until
it gets the same treatment.

**The marketing data was consolidated, not duplicated.** `data/landing.ts` (the home
page's 6-job teaser) is gone; both the home page and `/jobs` now read one dataset,
`data/jobs.ts` → `publicJobs` (21 mock listings across all 6 categories). The home page's
"Recommended jobs" section is just `publicJobs.slice(0, 6)` — a curated teaser that could
silently drift from the real board would be worse than no teaser. The visual card itself
moved the same way: `components/job-card.tsx` is now the one `JobCard`, used by both
`featured-jobs.tsx` and `jobs-page.tsx`.

`PublicJob` carries real filterable fields the old `FeaturedJob` didn't need —
`category`, `employmentType`, `workMode`, `experienceLevel`, `salaryMin`/`salaryMax`,
`postedDaysAgo` — plus two formatters (`formatSalary`, `formatPostedLabel`) and `jobTags()`,
which derives a card's pill labels from those fields instead of a separately-typed `tags`
array that could disagree with them.

**Left sidebar** (`components/job-filters.tsx`, `<JobFilters>`) — four checkbox groups
(Category, Employment type, Work mode, Experience level) plus a "Clear (n)" link, sticky on
desktop. **Deliberately plain, no gradients** — the reasoning is the same one that already
governs icon density on this site: the job cards and hero carry the colour, a filter panel
is a tool scanned quickly and works better quiet, the same logic that keeps the admin
sidebar quiet against its own dense chrome. State is one object
(`{ categories, types, modes, levels }`, each a `string[]`) owned by the page, not the
filter component — same shape as the admin faceted filters, minus the table wiring.

**The hero and category tiles now actually feed `/jobs` a starting filter**, closing the
loop the M5a note left open ("the shape is forward-compatible with when it is"):

- Hero's keyword input + location/type `Select`s build a query string
  (`?q=&location=&type=`) on submit via `useNavigate`, rather than a bare `Link` to `/jobs`.
- Hero's popular-search pills link straight to `/jobs?q=<term>`.
- Each category tile links to `/jobs?category=<name>`.
- `PublicJobsPage` reads all three params **once, on mount**, into its filter state and its
  keyword input; after that, the filter panel and search box are the only source of truth
  — the URL is not kept in sync with further edits (no back-button-restores-filters yet).
  `location` matches as case-insensitive substring against `job.location`, with a special
  case for `Remote` matching `workMode === 'Remote'` too, since a job can be remote-friendly
  while still listing a home-city location.

Sort is two options (Newest, Salary: high to low) — real fields (`postedDaysAgo`,
`salaryMax`) rather than the placeholder-y "Last updated" label the original screenshot
reference showed, since a fake sort control that doesn't actually reorder anything is worse
than no sort control.

Same browser-verification caveat as M5a: build-checked only, not opened in an actual
browser this session.

**M5c — Employers page** (2026-09-20). Verified with `npm run build`. `/employers` went
from the `MarketingPlaceholder` stub in `marketing-pages.tsx` to a real screen in its own
file, `features/marketing/employers-page.tsx` — same move `PublicJobsPage` made in M5b.
`marketing-pages.tsx` had nothing left in it once `EmployersPage` moved out, so it was
deleted rather than kept as an empty placeholder file.

Same visual system as the rest of the site (full-bleed dark gradient hero, pastel
`GRADIENT_TONES` cards, icons used only where they earn their place — a reused `Check` for
pricing/demo bullet lists, nothing decorative), but every CTA is employer-facing rather than
candidate-facing:

- **Hero** — "Post a job" and "Request a demo" (the second is an in-page anchor to the demo
  form, not a separate route).
- **Feature highlights** — six numbered cards that map 1:1 to the actual admin flow
  (`/admin/jobs` → `/admin/candidates` → `/admin/interviews` → `/admin/offers` →
  `/admin/onboarding` → `/admin/analytics`), each linking straight to that real screen. This
  page describes the product that's actually been built rather than inventing marketing-only
  copy for features that don't exist.
- **Pricing** — three tiers on `GRADIENT_TONES` cards; Starter/Growth both link to
  `/admin/jobs/new` (there is no employer signup — by design, see the Open questions entry on
  single-tenancy — so "post a job" stands in for it, same reasoning as the closing CTA),
  Enterprise links to the demo anchor.
- **Demo request** — a real React Hook Form + Zod form (name, work email, company, team size,
  optional "what are you hiring for") in a white `Card` floating on a dark gradient panel,
  the same light-card-on-dark-band pattern the hero search bars use. Not wired to a backend;
  submit just flips to a confirmation message, same as `/login`.
- **Trusted-by strip** — company names are `Array.from(new Set(publicJobs.map(...)))`, not a
  hand-typed list, so it can't drift from the one dataset `data/jobs.ts` already owns.

Not visually checked in a browser — no browser tooling was available in this session either,
same caveat as M5a/M5b.

**Fix, same day, from user feedback on `/jobs`:** two problems, both on `PublicJobsPage`.

- The results grid (`sm:grid-cols-2 xl:grid-cols-3`) was replaced with a single-column list
  of full-width rows. `JobCard` gained a `layout?: 'card' | 'row'` prop rather than becoming a
  second component — `'card'` (default) is the original tall tile the home page's
  "Recommended jobs" grid still uses, `'row'` is the new compact single-line variant `/jobs`
  now passes. Same fields, same data, just arranged horizontally with a shorter footprint —
  keeping one component means a future field change can't update one view and silently miss
  the other, the same reasoning M5b gave for sharing `JobCard` in the first place.
- The `/jobs` search bar only had a keyword input; the home page hero's search bar has
  keyword + location + type `Select`s. Rather than duplicate those two option lists, they
  moved out of `landing-hero.tsx` into `data/jobs.ts` as `SEARCH_LOCATIONS` and
  `SEARCH_JOB_TYPES` (each led by an "Any …" sentinel), and both hero bars now import them.
  On `/jobs`, the location `Select` is new local state (`locationText` previously had no
  setter — it only ever read the initial `?location=` query param); the type `Select` is
  **not** a second piece of state — it reads and writes `filters.types` directly, the same
  array the sidebar's "Employment type" checkboxes already own. Picking a type here overwrites
  `filters.types` to a single value; picking several types stays a sidebar-only action. That
  avoids two controls fighting over what "the" selected type is, at the cost of the hero
  select only ever showing `filters.types[0]` when more than one is checked — an acceptable
  trade-off since the sidebar remains the source of truth for anything beyond a quick filter.

**Fix, same day:** `JobCard` (both layouts) gained a one-line, truncated "Requirements: • …"
row, echoing a reference job-board screenshot. Backed by a new `jobRequirements()` in
`data/jobs.ts`, keyed by `category` rather than stored per listing — a requirements blurb is
inherent to the kind of role, not something 21 mock jobs each need their own copy of. Kept to
exactly one `truncate`d line on purpose: the whole point of the `'row'` layout was a shorter
footprint, so this isn't the three-section (Benefits/Highlights/Career) block the reference
screenshot showed.

**M5d — Job Seeker portal** (2026-09-20). Verified with `npm run build` + `eslint`. Out of
milestone order again, same as M5a — done on direct request while the admin surface is still
the stated priority. All six routes under `/portal` (plus the `/portal/applications/:id`
detail page the doc already listed) went from `SeekerPlaceholder` stubs grouped in one file
to real screens, one file per screen in `features/seeker/`, mirroring how `EmployersPage` and
`PublicJobsPage` each got their own file. `seeker-pages.tsx` is gone.

**Not joined to the admin ATS mock data, on purpose.** `features/admin/candidates`,
`.../interviews`, and `.../offers` share overlapping candidate names (`Ye Htut Khaung`
appears in all three, at different, contradictory stages) because those datasets were written
independently per M1–M3 with no real shared id — treating a name match as "the same person"
would surface those contradictions. Instead the portal is one candidate persona, "Thandar
Kyaw," applying through the same public board `/jobs` already reads
(`features/marketing/data/jobs.ts` → `publicJobs`). That is also the more correct model going
forward: a candidate's applications are rows against the *public* listing they applied to, not
the internal requisition shape (`department`, `hiringManager`, pipeline count) the ATS carries
— same reasoning M5a/M5b gave for keeping the public and admin job shapes decoupled. Everything
the portal needs — applications, interviews, offers, saved jobs, profile — lives in the new
`features/seeker/data/seeker.ts`, one file, so the six screens can't drift from each other the
way the ATS's independent mock files did.

Visual system: `SectionCard`, `StatusBadge`, `EntityLogo`, `ViewTabs` — the same domain-agnostic
"app chrome" vocabulary the admin portal already built, reused as-is rather than invented a
second time. The one deliberate difference is icon density: the standing rule already grouped
`features/seeker/` with `features/marketing/` for *sparse* icons, not the admin's dense chrome
(see the M5a note), so — unlike the admin dashboard's stat tiles — the seeker overview's stat
tiles carry no icon.

Three components/utilities got promoted to shared homes because the portal became a second
consumer, continuing the pattern `SectionCard` and `PeoplePicker` set:

- **`JobCard`** moved from `features/marketing/components/` to `components/job-card.tsx` — the
  seeker Jobs page renders the exact same pastel card for saved/recommended roles, so a future
  field change can't update two of the three call sites and miss the third.
- **`parseLocal`/`daysBetween`/`isSameDay`** moved from `features/admin/dashboard/data/
  dashboard.ts` to `@/lib/utils.ts` (re-exported from `dashboard.ts` so its existing imports
  keep working unchanged). The seeker Offers page needed the same "don't parse a mock date as
  UTC midnight" fix dashboard.ts documents, for an offer's "Expires in N days" countdown.
- Small per-feature formatters (`dayFormatter`/`timeFormatter`/`timeRange`) were **not**
  promoted — every admin grid file already keeps its own local copy of these (`interview-
  columns.tsx`, `dashboard/components/format.ts`, …), so `features/seeker/components/
  format.ts` follows that existing precedent instead of introducing a shared one.

Screen-by-screen notes:

- **Overview** (`overview-page.tsx`, `/portal`) — candidate-facing mirror of the admin
  dashboard: a "Needs your attention" panel built from `needsAttention()` (interviews awaiting
  a picked slot, offers awaiting a response — the candidate's side of the same pipeline the
  admin dashboard's own attention panel reads from the recruiter's side), recent applications,
  and a saved-jobs teaser. Like the admin dashboard, it owns no mock data of its own.
- **Jobs** (`jobs-page.tsx`) — saved jobs (`savedJobIds`) and recommended jobs
  (`recommendedJobs()`, currently "anything not already applied to or saved," a stand-in for a
  real recommendation engine), both rendered with the promoted `JobCard`.
- **Applications** (`applications-page.tsx`) — a plain list, not a grid, filtered by a reused
  `ViewTabs` strip. `ViewTabs` doesn't actually depend on `DataTable` (it only takes
  `{value, count}`), so reusing it above a non-table list is a legitimate read of what the
  component already is, not a new pattern.
- **Application detail** (`application-detail-page.tsx`, `/portal/applications/:id`) — a
  vertical timeline built from `application.history`. "Not selected" is modelled as a branch
  off the happy path (`Applied → In review → Interview → Offer → Hired`), not a sixth rung on
  it: the steps after wherever it stopped simply aren't rendered as permanently-unreached,
  rather than shown greyed out forever.
- **Interviews** (`interviews-page.tsx`) — splits into "needs scheduling" (pick one of
  `availableSlots`), "upcoming," and "completed." Picking a slot is **local component state
  only** — there's no `scheduleInterview()` writer in `data/seeker.ts` to call, so this follows
  the same "flip local state to a confirmed view" shape the employers demo-request form (M5c)
  and `/login` already established for interactions with nowhere to actually persist to.
- **Offers** (`offers-page.tsx`) — Accept/Decline are the same local-state-only pattern as the
  interview scheduling above, for the same reason.
- **Profile** (`profile-page.tsx`) — the exact React Hook Form + Zod shape as Settings'
  `CompanyProfileForm` (`isDirty`-gated Save/Reset, `reset(values)` on submit). Résumé and
  links are read-only display for now (`TODO(api)` on the inert "Replace" button) — there's no
  file-upload or dynamic-list-editor need yet, so building one would be speculative.

Not visually checked in a browser — no browser tooling was available in this session, same
caveat as every marketing/dashboard/analytics/settings milestone before it. Routes were smoke
tested with `curl` (all return 200) and the build is `tsc -b`-clean, but that confirms it
compiles and routes resolve, not that it reads well on screen.

**Fix — `/signup` built out** (2026-09-20). Verified with `npm run build` + `eslint`. Went from
a bare paragraph to the same React Hook Form + Zod card `/login` uses (name, email, password,
confirm password — the confirm field validated with `.refine` on the object schema, matched
against `path: ['confirmPassword']` so the error lands on that field). One difference from
`/login`: signup navigates to `/portal` on submit. `/login` deliberately does *not* navigate
anywhere, because its destination depends on a role this mock has no session to check; signup
has no such ambiguity since hiring-team accounts are invited from Settings, never self-served,
so a successful candidate signup has exactly one place to land.

**Fix — Candidate Pipeline row actions wired up** (2026-09-20). Verified with `npm run build`
and `eslint`. Asked to check whether the ATS grid's row-actions dropdown actually did anything
— it didn't: all four items (`View profile`, `Advance stage`, `Schedule interview`, `Reject`)
were inert, same `// TODO: wire these to real mutations once the API exists.` stub every one
of the five admin grids' row-actions menus still carries (jobs, interviews, offers, onboarding
have the identical gap — only candidates was fixed this session, on request).

- **`candidate-columns.tsx` became a factory**, `createCandidateColumns(handlers)`, instead of
  a static array — the actions column needs the page's mutation callbacks, which a module-level
  constant can't reach. Every other column is untouched by this; `CandidatesPage` now calls it
  each render (not memoized — `useTable` recomputing from fresh options every render is normal
  usage, not a perf problem worth guarding at this data size).
- **`View profile`** opens `CandidateProfileSheet` — the "candidate drawer" M2 flagged as
  deliberately not built. Read-only, not an edit form: stage, role, department, source, rating,
  owner, last activity. `Rating` (the five-star cell renderer) moved out of `candidate-
  columns.tsx` into its own `components/rating.tsx` so the sheet and the grid cell render a
  score identically rather than two copies drifting apart.
- **`Advance stage`** and **`Reject`** call two new `data/candidates.ts` mutators,
  `advanceStage(id)` / `rejectCandidate(id)`, same in-place-mutation-plus-`version`-bump shape
  every other write in this feature already uses. Advancing follows a new `STAGE_PROGRESSION`
  map, deliberately separate from the full `PIPELINE_STAGES` list: `Rejected` is a branch off
  the path, not the stage that comes after `Hired`, so `PIPELINE_STAGES[index + 1]` would have
  been wrong for exactly one case. Both menu items disable themselves once a candidate is
  already `Hired` or `Rejected` — there's nothing left to advance to, and re-rejecting an
  already-rejected application is a no-op worth hiding rather than offering.
- **`Schedule interview`** navigates to `/admin/interviews/new` with
  `{ state: { candidateId } }`. `NewInterviewPage` now reads `useLocation().state` to seed the
  Candidate `Select`'s default value (falling back to empty if the id doesn't resolve to an
  `eligibleCandidates` entry) — the same page the sidebar's own "Schedule interview" button
  already opens, just pre-filled. Disabled on rows already `Hired`/`Rejected`, matching that
  page's own `eligibleCandidates` filter so the menu never offers something the form would
  reject anyway.

**Fix, same day — "Advance stage" silently did nothing** (2026-09-20). Verified with
`npm run build` + `eslint`. Root cause, found by reading TanStack Table v9's actual source
(`createCoreRowModel.js`): the core row model is memoized on `table.options.data` with a
strict `newDeps[i] !== deps[i]` reference check. `advanceStage`/`rejectCandidate` mutate a
candidate object's `stage` field in place; on the default **All** tab, `visibleCandidates`
returned `candidates` itself (same array reference before and after the mutation), so the
memo never invalidated and the grid kept showing whatever `stage` it had cached from the last
real rebuild. Fixed with one line in `candidates-page.tsx`: the `'All'` branch now returns
`[...candidates]`, a fresh reference every time `version` bumps, so every stage-specific tab
and the `'All'` tab now rebuild identically.

**This is a latent bug in the other four grids too**, not just candidates — `jobs-page.tsx`,
`interviews-page.tsx`, `offers-page.tsx`, and `onboarding-page.tsx` all return the raw,
un-copied array for their `'All'`/no-filter view (`jobs`, `interviews`, `offers`, `hires`).
Today it's latent rather than visible because nothing in those four features yet *mutates* an
existing row (`addJob`/`addInterview`/`addOffer`/`addHire` only `push()`, and a pushed row
does get picked up — `data.length` changing is enough to make the row list itself grow even
though `_createCoreRowModel` iterates fresh `data` each recompute; it's specifically an
in-place field mutation on an *existing* row's object that the reference-equality memo hides).
Worth applying the same one-line fix pre-emptively before any of those four grids gets its own
row-action mutations (e.g. Jobs' "Edit"/"Duplicate", once wired).

**Fix, same day — Reject now confirms first.** Added the `alert-dialog` shadcn primitive
(`npx shadcn add alert-dialog`, same unified `radix-ui` package, no new dependency) and
`RejectCandidateDialog`. `CandidatesPage`'s `onReject` handler now only opens the dialog
(`setRejectTarget`); the mutation itself moved into the dialog's confirm button. This is the
one action on the grid that's actually hard to undo from the UI — `Advance stage` and `Add
candidate` are additive/reversible-by-advancing-further, so neither needed the same treatment.

**M6 — Multi-tenant pivot, phase 1** (2026-09-20). Verified with `npm run build` + `eslint`
on every touched/new file, plus a standalone `npx tsx` script confirming the scoping logic
actually produces two non-empty, different job lists (same verification technique M3l used
for Hybrid Matching's scoring). **Reverses this session's own earlier "Decided: single-tenant
by design, no Company entity" note** (see the Open questions history) — asked directly
whether the built-so-far flow made sense for a real multi-tenant product (hiring managers
posting jobs for their own company, candidates applying into that company's pipeline), the
answer was no, and this is phase 1 of correcting it.

**Scope was deliberately narrowed twice during planning**, both worth remembering for phase 2:
first to "UI flow, not data correctness" (explicit instruction — the switcher needs to look
and navigate right, it does not need airtight per-row scoping everywhere), then broadened
back out to also include a Platform Admin surface in the same pass. The result scopes exactly
**one entity, `Job`**, end to end, and adds Platform Admin as a real (if shallow) screen —
Candidates/Interviews/Offers/Onboarding/Dashboard/Analytics are still global reads across all
companies, on purpose, not by oversight.

**The `Company` entity** lives in `features/admin/settings/data/companies.ts`, replacing the
old singleton `companyProfile`/`CompanyProfile`/`CAREERS_URL_PREFIX` in `workspace.ts`
outright. Field names (`companyName`, `careersSlug`, `website`, `headquarters`,
`supportEmail`, `about`) are unchanged from the old singleton on purpose, so
`CompanyProfileForm`'s existing Zod schema needed no changes — it just now reads
`companies.find(c => c.id === companyId) ?? companies[0]` instead of one hardcoded object.
Two companies seeded: `CO-1` (Career Hub, carrying the original singleton's real values) and
`CO-2` (Nova Robotics, new) — reassigning existing `jobs.ts` rows rather than only adding new
ones to `CO-2` (5 of the 24 reassigned) keeps the mock data volume unchanged and was confirmed
safe: every other consumer of `jobs.ts` (`dashboard.ts`, `matching.ts`,
`add-candidate-sheet.tsx`) filters by `status` or matches by `title` string, never by count,
index, or id range. `updateCompany`/`updateCompanyStatus` mutate in place, the same convention
`addJob`/`addCandidate` already set.

**"Current company" is a session stand-in, sharing state via `useOutletContext`, not a new
Context.** No `createContext` exists anywhere in the app outside vendored shadcn chart code —
introducing one felt like more permanent-looking infrastructure than a value auth (M4) will
eventually own outright deserves. Every `/admin` page is already an `<Outlet/>` descendant of
`AdminLayout`, which is exactly the shape `useOutletContext` exists for: `AdminLayout` holds
`companyId` in `useState`, passes it to `<AdminSidebar/>` **at both its render sites** (the
desktop `<aside>` and the mobile `<Sheet>` — easy to miss one), and hands `{ companyId,
setCompanyId }` to `<Outlet context={...}/>`. `admin-outlet-context.ts` exports a typed
`useCurrentCompany()` wrapper so call sites don't repeat `useOutletContext<...>()`'s generic.
Seeded from `location.state.companyId` when present — the same `navigate(..., { state })`
trick the candidate grid's "Schedule interview" row action already uses — else `companies[0]`.
That's what lets Platform Admin's "View as this company" button
(`navigate('/admin', { state: { companyId } })`) actually hand off into a scoped `/admin`.

**The switcher itself replaces `AdminSidebar`'s old static "Account — placeholder until auth
lands" footer** with a `Select` over `companies` — `Select`, not `DropdownMenu`, because this
codebase reserves `DropdownMenu` for per-row grid actions (a real, checked distinction, not a
guess). In the collapsed icon rail, it falls back to a plain static initial (matching how nav
labels already hide when collapsed) rather than building a second compact variant.

**Job Management is the one scoped screen.** `Job` gained `companyId`; `JobsPage` filters by
it as the outermost step, before the existing status `ViewTabs`/faceted filters; `addJob`
gained an explicit second `companyId` parameter rather than a form field — a real app derives
this from the session server-side and never trusts a client-supplied company id, and the
new-job form doesn't ask "which company." **Known, deliberate gap:** the `ViewTabs` counts and
the `departments` facet-filter options still derive from the full, unscoped `jobs` array —
switching to `CO-2` shows the right five jobs, but the status tabs still show counts across
all 24. Fine for a UI-flow pass; would need fixing before this reads as correct, not just
navigable.

**Platform Admin (`/platform`)** — a fourth top-level branch, `PlatformLayout`. First built as
a lightweight top-nav shell (mirroring `SeekerLayout`), then explicitly redone to structurally
match `AdminLayout` instead (collapsible sidebar rail, mobile `Sheet` drawer, sticky header)
once asked for it — the two admin-shaped surfaces should read as one product, not a lighter
side-tool bolted on. `PlatformSidebar`/`PlatformHeader`/`platform-nav.ts` are small, separate
copies of `AdminSidebar`/`AdminHeader`/`admin-nav.ts`'s shapes rather than a shared factory —
two nav configs isn't yet enough repetition to justify generalizing, and reuses
`AdminSidebar`'s exported `SIDEBAR_WIDTH`/`SIDEBAR_WIDTH_COLLAPSED` constants directly so the
rail doesn't change size crossing between the two shells. `PlatformSidebar` has no company
switcher — Platform Admin isn't scoped to one company, it's the view *of* every company.

Two screens: **Companies** (`/platform` at the time — moved to `/platform/companies` in M10
once a Dashboard needed the bare `/platform` route, see below) — a plain `ui/table` list (same
"a handful of rows doesn't earn `DataTable` chrome" reasoning as Settings' Team section; there
are only two mock companies), showing plan, a `StatusBadge` for Active/Suspended, mock team
size, and a *real* open-jobs count (`jobs.filter(companyId, status === 'Open').length` — this
one isn't decorative, since `Job.companyId` now genuinely exists). **Company detail**
(`/platform/:companyId` at the time, now `/platform/companies/:companyId`) — profile fields
read-only, the same stats, and Suspend/Activate
gated behind the `alert-dialog` primitive already added for `RejectCandidateDialog` (same
reasoning: suspending a company is the one hard-to-undo-feeling action on this screen), plus
"View as this company."

Reachable via a new line in the public footer ("Platform team? Platform admin."), mirroring
its existing "Staff sign-in lands on the admin portal." line — same discreet, no-icon style.
No auth guard, same as everywhere else.

**M7 — Multi-tenant pivot, phase 2: scope Candidates** (2026-09-20). Verified with
`npm run build` + `eslint` on every touched file, plus a standalone `npx tsx` script (same
technique M6 and M3l used) confirming both companies get non-empty, different candidate
lists and that every mock row's `companyId` actually agrees with the `companyId` of the job
its `role` names.

`Candidate` gained `companyId`, the same shape `Job` gained in M6. Each of the 30 mock rows
was assigned by looking up the `Job` whose `title` equals the row's `role` and copying that
job's `companyId` — the same role-equals-job-title convention `dashboard.ts` and
`matching.ts` already rely on — rather than inventing a second, independent assignment that
could disagree with which job a row is actually for. Split: 23 rows on `CO-1`, 7 on `CO-2`
(the same four roles M6 moved to `CO-2` for jobs: Mobile Engineer (iOS), QA Automation
Engineer, Security Engineer, Solutions Architect).

`CandidatesPage` follows `JobsPage`'s exact shape: `useCurrentCompany()` filters `candidates`
by `companyId` as the outermost step, before the stage `ViewTabs`/faceted filters. **Unlike**
M6's Job Management pass, this pass does **not** leave the `ViewTabs` counts or the
role/source/owner faceted-filter options global — they're now derived from the
company-filtered list too. Two consequences worth knowing:

- `pipelineRoles`/`pipelineOwners` (the module-level, computed-once-at-load exports M3h
  flagged as stale — a role or owner new since the last full page reload wouldn't appear as a
  facet option) are **gone**. `roleOptions`/`ownerOptions` are now derived inline from the
  company-scoped list inside a `useMemo` keyed on that list, which incidentally fixes the
  M3h staleness gap for this screen as a side effect of the rescoping, not as a separate fix.
- `companyCandidates` (the new outermost-filter memo) intentionally lists `version` as a
  `useMemo` dependency even though the callback body doesn't reference it — same "the
  in-place-mutated array has no reactivity of its own" reasoning `visibleCandidates` already
  used, and it trips the identical `react-hooks/exhaustive-deps` **warning** (not error)
  `onboarding-page.tsx`'s four `version`-keyed memos already carry. Pre-existing, tolerated
  pattern, not something newly introduced by this pass.

`addCandidate` gained a `companyId` second parameter, same as `addJob` — derived from the
session server-side in a real app, never a form field. `AddCandidateSheet` (opened from the
now-scoped `CandidatesPage`) changed to match: its Role `Select` now offers only the
**current company's** open requisitions (`jobs.filter(status === 'Open' && companyId ===
companyId)`) instead of every open requisition platform-wide, and the `companyId` passed to
`addCandidate` is read off the **picked job**, not threaded straight through from the sheet's
own prop — the same "derive from the thing actually chosen, don't trust a second copy of the
same fact" reasoning `role`/`department` already followed for this form. Verified both
companies have a non-empty open-jobs list (11 for `CO-1`, 4 for `CO-2`), so the sheet doesn't
hit the "empty on load" dead end M3k's Add Hire drawer hit for a different reason.

**Deliberately left global, matching M6's own scope discipline of only touching the entity
actually being scoped:** `dashboard.ts`, `matching.ts`, `activity-panel.tsx`, and the
candidate `Select`s on `new-interview-page.tsx`/`new-offer-page.tsx` all still read the full,
unscoped `candidates` array. Interviews and Offers aren't scoped yet either, so a candidate
picker on either of those forms showing every company's applicants is consistent with those
screens' own current state, not a gap unique to this pass — revisit each when that screen's
own phase lands.

**M8 — Row-actions wiring for Jobs, Interviews, Offers, Onboarding** (2026-09-20). Verified
with `npm run build` + `eslint` on every touched/new file, plus a standalone `npx tsx` script
exercising every new mutator (duplicate/close a job, cancel/reschedule an interview, request
approval/withdraw an offer, retry sync/cancel onboarding, including each one's no-op guard).
Requested directly: "finish the Admin portal frontend" before any backend work, after a
project-wide gap audit turned up that Candidates was the only grid (M5d) whose row-actions
dropdown actually did anything — Jobs, Interviews, Offers, and Onboarding all still carried
the inert `// TODO: wire these to real mutations once the API exists.` stub from M1–M3c.

**Same factory conversion `candidate-columns.tsx` set in M5d, applied to all four remaining
grids:** `job-columns.tsx` → `createJobColumns(handlers)`, `interview-columns.tsx` →
`createInterviewColumns(handlers)`, `offer-columns.tsx` → `createOfferColumns(handlers)`,
`hire-columns.tsx` → `createHireColumns(handlers)`. Each status-tone map that used to live
inline in its columns file moved out to its own `*-status-tone.ts` (`job-status-tone.ts`,
`interview-status-tone.ts`, `offer-status-tone.ts`, `onboarding-status-tone.ts`), following
the precedent `stage-tone.ts`/`hris-tone.ts` already set — each grid's new read-only summary
sheet (below) is a second consumer, so the tone map can't stay private to the columns file.

**Also applied the M5d latent-bug fix** flagged at the time but not yet fixed: the
`'All'`/no-filter branch on all four pages returned the raw, un-copied array reference
(`jobs`, `interviews`, `offers`, `hires`), which hides an in-place field mutation from
TanStack's reference-equality-memoized core row model on that tab. All four now spread a
fresh array (`[...jobs]` etc.) on the `'All'` branch, and `jobs-page.tsx`/`offers-page.tsx`
gained the `version`-counter pattern from scratch (`interviews-page.tsx` too);
`onboarding-page.tsx` already had `version` wired for `AddHireSheet` and only needed the
one-line spread.

**One real, if minor, `react-refresh/only-export-components` lint error surfaced and fixed
per grid, pre-existing and unrelated to this pass** — confirmed via an isolated repro that a
plain non-component top-level binding (an icon lookup `Record`, or a small local component)
sitting in a file that also exports a non-component trips the rule regardless of whether that
export is a factory function or (as before this session) a static array; M3a/M3c were never
checked with `eslint`, only `npm run build`, so this sat undetected. Fixed by extraction, not
suppression: `interview-columns.tsx`'s `MODE_ICON` → `interview-mode-icon.ts`;
`hire-columns.tsx`'s local `Progress` component → `onboarding/components/progress-cell.tsx`
(now a second consumer via `HireSummarySheet`, same "shared across two call sites" reasoning
as everything else promoted to its own file in this codebase).

**Per grid, what got wired and what stayed `TODO(api)`** — deciding which per grid rather than
defaulting all four the same way, since some items have real backing data and others don't:

- **Jobs** — `Duplicate` (`duplicateJob`) copies a requisition into a new `Draft` with
  `candidates`/`candidateNames` reset to zero/empty and `title` suffixed `" (Copy)"`, so a
  duplicate never silently goes live or inherits applicants that aren't its own. `Close job`
  (`closeJob`) behind a new `CloseJobDialog` (`AlertDialog`, same shape as
  `RejectCandidateDialog`), disabled once already `Closed`. `View job` opens a new read-only
  `JobSummarySheet`. `Edit` stays inert (`TODO(api)`) — there's no job-edit form, only the
  create flow at `/admin/jobs/new`; building one is a form-building task, not a mutator-wiring
  one, and `Duplicate` is the closest working substitute for now.
- **Interviews** — `Cancel interview` (`cancelInterview`) behind `CancelInterviewDialog`,
  disabled once `Cancelled`/`Completed`. `Reschedule` opens a new **`RescheduleInterviewSheet`**
  (a `Sheet`, not the `AlertDialog`s the other three grids use — it needs a small form, not
  just a confirm) with `DatePicker`/`TimePicker` fields pre-filled from the interview's current
  slot via `reset()` in a `useEffect`, since — unlike `AddCandidateSheet` — the entity being
  edited is already known before the sheet opens, not picked inside it. `rescheduleInterview`
  resets `status` to `Scheduled` and `scorecardsSubmitted` to 0, the same "a new slot means the
  prior panel hasn't met yet" reasoning `addInterview` already follows; it's also how a
  `Cancelled`/`No-show` round gets recovered into a new one, not just how a `Scheduled` one
  moves. `View scorecards` opens a new `InterviewSummarySheet` — named "summary" on purpose,
  since `scorecardsSubmitted` is only ever a count in this data model, never per-panelist
  content, so it can't actually show what a scorecard says. `Remind panel` stays inert — no
  notification system of any kind exists anywhere in this app.
- **Offers** — `OFFER_STATUSES` gained **`'Withdrawn'`**, a real schema addition rather than
  reusing `'Expired'`: an employer pulling an offer is a different fact than nobody acting in
  time, and grepping confirmed nothing outside `features/admin/offers/` imports `OfferStatus`
  (the seeker portal has its own separate `SeekerOfferStatus` per M5d), so the blast radius was
  low. `Request approval` (`requestApproval`) only fires from `Draft`; flagged explicitly that
  nothing in this app has an approver-facing screen, so `approvalsReceived` stays static after
  this action regardless — it starts the chain, it doesn't simulate anyone signing off.
  `Withdraw offer` behind `WithdrawOfferDialog`, disabled once already
  `Declined`/`Expired`/`Withdrawn`. `View offer letter` opens a new `OfferSummarySheet` — a
  field summary, not an actual rendered letter, since no letter body/template exists in the
  data model. `Resend to candidate` stays inert — same "no delivery system exists" reasoning as
  Interviews' `Remind panel`.
- **Onboarding** — `ONBOARDING_STATUSES` gained **`'Cancelled'`**, deliberately not a reuse of
  `Blocked` — `Blocked` means "stuck on something external, still trying" and has its own
  dashboard "needs attention" meaning, so folding a deliberate cancellation into it would
  misreport a closed-out record as one still needing rescue. `Retry HRIS sync` (`retryHrisSync`)
  only fires when `hrisSync === 'Failed'`, and is an **optimistic** retry straight to `'Synced'`
  — there's no async/polling layer to simulate a `'Pending'` in-between state. Flagged a
  cross-screen gap this surfaces rather than causes: Settings → HRIS Integration
  (`integrations-page.tsx`) seeds its *own* `useState` copy of sync state once at mount from
  `hires` (per M3e), so a retry from this new grid action updates the real `hires` array (and
  this grid, via `version`) but won't show up on an already-mounted Integrations screen until
  it remounts — M3e's "one source of truth" claim isn't fully delivered on; worth a real fix if
  that screen and this grid are ever open side by side. `Cancel onboarding` behind
  `CancelOnboardingDialog`, disabled once already `Completed`/`Cancelled`. `View checklist`
  opens a new `HireSummarySheet` — a progress summary (tasks/documents as totals), not an
  itemized checklist, since `Hire` has no per-task list in its data model (the same gap M3k
  flagged: "no onboarding-checklist-template concept yet"). `Request documents` stays inert —
  same "no system to represent this action's effect" reasoning as the other two grids' dead
  buttons; `documentsReceived` is a "we got it" counter, not a "we asked for it" flag.

**Multi-tenant scoping (phase 3+) was explicitly deferred, not forgotten** — asked directly,
the plan is to wire company-scoping together with the real API once the backend lands, rather
than doing another mock-data-only scoping pass on Interviews/Offers/Onboarding now. `Interview`,
`Offer`, and `Hire` still have no `companyId`; see the Next section below.

**Fix — `AdminSidebar` brand mark reconciled with the rest of the app** (2026-09-20). Closes
the exact gap M3l flagged and left open: `AdminSidebar` was still rendering a `Sparkles` icon
in a `bg-primary` square, the original mark every shell used before `LogoMark` (the gradient
briefcase SVG) replaced it on the public/seeker headers in M3l. `PlatformSidebar` was already
built on `LogoMark` from the start (it's new in M6), so `AdminSidebar` was the one shell still
inconsistent with the rest — including with `PlatformSidebar`, despite the two being explicitly
built to "read as one product" (M6). Fixed by matching `PlatformSidebar`'s brand block exactly:
`<LogoMark className="size-6 shrink-0" />`, no colour-square wrapper, `gap-2` instead of
`gap-2.5`. All four shells (public, seeker, admin, platform) now render the same mark.

**M9 — Candidate Pipeline kanban-by-stage toggle** (2026-09-21). Verified with `npm run build`
and `eslint`, plus a standalone `npx tsx` script confirming every company-scoped candidate
lands in exactly one of the six stage columns (counts sum back to the scoped total, for both
companies). Closes the gap M2 flagged as deliberately not built and §3.4 called out as planned
("a kanban-by-stage toggle shares the same data").

**Click-based, not drag-and-drop — asked directly, on purpose.** `Advance stage` and `Reject`
on each card's own dropdown menu already perform the identical mutation a drag between columns
would; adding `dnd-kit` (or similar — nothing in `package.json` does drag-and-drop today) for a
second path to the same effect wasn't judged worth the new dependency and drop-zone-validation
logic for this project's scope. `CandidateKanbanBoard` (new,
`candidates/components/candidate-kanban-board.tsx`) takes the same `CandidateColumnActions`
handlers `createCandidateColumns` already takes — `CandidatesPage` builds one
`candidateActions` object and passes it to both, so the grid's row-actions column and the
kanban card's menu can never drift into offering different actions for the same candidate.

**`ViewToggleGroup`/`ViewToggleOption` promoted to `components/view-toggle.tsx`**, out of
`charts/chart-card.tsx`'s local chart/table toggle — same "second consumer → shared home" rule
that already promoted `SectionCard`, `PeoplePicker`, and `JobCard`. `chart-card.tsx` now
imports the shared version instead of its own local `ViewToggle`; visually and behaviourally
identical, just no longer a private copy. The Candidate Pipeline page reuses it for its own
Grid/Kanban switch in `PageHeader`'s actions row.

**Kanban view intentionally doesn't share the grid's filter UI.** The stage `ViewTabs` and the
toolbar's faceted filters (role/source/owner) are grid-only and hidden in kanban mode — every
stage is already its own column, so a stage filter would be redundant, and wiring the faceted
filters into a non-`DataTable` view was judged more machinery than this pass's scope earns.
Kanban gets its own small text search instead (reusing the grid's `matchesQuery`), filtering
`companyCandidates` before grouping — a real, if smaller, search rather than no search at all.

Column order follows `PIPELINE_STAGES` (`Applied → Screening → Interview → Offer → Hired →
Rejected`), so `Rejected` — a branch off the happy path, not `PIPELINE_STAGES`'s final rung —
still gets its own column rather than being hidden or folded into `Hired`'s. Each card shows
avatar + name + role (matching the grid's candidate cell), rating (`Rating`, reused as-is),
source (`TagPill`), owner, and last activity — the same fields the grid's columns already
surface, just card-shaped instead of row-shaped.

**M10 — Platform Dashboard** (2026-09-21). Verified with `npm run build` + `eslint`, plus a
standalone `npx tsx` script cross-checking every number (`totalCompanies`/`openJobs`/
`headcount` sums, `openJobsByCompany` shares summing to 1, sort order) against a direct read of
`companies`/`jobs`. Requested after being asked to look specifically at the Platform Admin
side for more UI-flow work — `/platform` jumped straight into the Companies table with nothing
to orient against first, unlike `/admin`, whose Dashboard is the first thing a session sees.
**Billing/plan management was explicitly ruled out for this pass** (asked directly) — `plan`
still just displays as an existing field (Companies table, Company detail, and this new
screen's "needs attention" captions already showed it before M10), nothing here manages it.

**Same "no mock data of its own" rule the admin Dashboard set in M3f**, now with its own home:
`features/platform/data/platform-dashboard.ts` holds only selectors
(`summarisePlatform`, `openJobsByCompany`, `suspendedCompanies`) reading `companies` and `jobs`
directly — a stat tile here and the Companies table can never disagree, because they're the
same read.

**Routing changed to make room for it.** `/platform` used to *be* the Companies list; it's now
the Dashboard, and Companies moved to `/platform/companies` (detail: `/platform/companies/
:companyId`). Every internal link (`companies-page.tsx`, `company-detail-page.tsx`'s two "Back
to companies" links, the new panels below) was updated to the new path;
`platform-nav.ts`'s `getPlatformBreadcrumb` needed no logic change — it already picks the
longest matching nav url first, so `/platform/companies/CO-1` still resolves to the
"Companies" breadcrumb even though company detail isn't its own nav item. The public footer's
"Platform team? Platform admin." link still points at bare `/platform`, which now lands on the
more useful Dashboard instead of straight into a table.

**`ViewToggleGroup`'s sibling promotion pattern repeated once more**, this time the other
direction: `PipelinePanel`'s "share bar per row" treatment (admin Dashboard, M3f) is reused
inline in the new `OpenJobsPanel` (companies instead of pipeline stages) rather than promoted
to a shared component — two call sites with different row shapes (a `StatusBadge` label vs. an
`EntityLogo` + company name) didn't clear the "actually identical, not just similar-looking"
bar `ViewToggleGroup` cleared. Same restraint for `PlatformAttentionPanel`: it copies the admin
dashboard's `AttentionPanel` shape (always-rendered card, explicit empty state, never
disappears at zero) rather than generalizing a component that has exactly one real difference
(what "attention" means) between its two current users.

Four stat tiles, same plain-`Card` shape the admin Dashboard uses (not `StatTile` — no
previous-period figure exists here either, identical reasoning to M3f's own tiles and the M3e
HRIS health tiles): **Companies** (count + active/suspended caption), **Open jobs** (platform-
wide), **Platform headcount** (sum of each company's mock `teamSize`), **New this month**
(companies whose `createdAt` falls in the current calendar month). That last one reads `0`
against the current two-company mock (both were seeded well before September 2026) — that's
the mock being honest about its own small size, not a bug, same stance M3l took when Hybrid
Matching came up sparse against its own snapshot.

**M11 — Employer signup** (2026-09-21). Verified with `npm run build` + `eslint`, plus a
standalone `npx tsx` script confirming `addCompany` produces the next sequential id, seeds the
right defaults (`Active`, `teamSize: 1`, blank `about`), and that `slugTaken` correctly flags
both existing seed slugs and clears once a new one is taken. Closes the gap M6 reopened and M10
reiterated: `companies.ts` had two hardcoded companies and no flow that produces a third one.

New `features/auth/employer-signup-page.tsx` (`/signup/employer`) — same React Hook Form + Zod
shape as `/login`/`/signup`, the reference pattern, but noticeably more fields (company profile
*and* the first admin's own account), so it's laid out as two labelled sections in one `Card`
rather than the single flat list `/signup` uses. `companies.ts` gained `addCompany` (same
one-array-push convention as every other `add*`) and `slugTaken`, checked in the submit handler
rather than the Zod schema — identical "uniqueness depends on the live list" reasoning Settings'
pipeline-stage add field already established in M3e.

**Two existing flows now connect to this one instead of dead-ending:**

- **`/employers`'s "Post a job"** (hero, Starter/Growth pricing tiers, closing banner) used to
  link straight to `/admin/jobs/new` — the M6-era stand-in noted at the time as "'post a job'
  stands in for [signup]" because there was nothing else to link to. All four now go to
  `/signup/employer` instead; Enterprise's "Talk to sales" still goes to the demo-request anchor,
  unchanged, since that's a real different action (talk to a human first, not self-serve).
  Starter/Growth also pass `state: { plan: tier.name }` on the `Link` — the same
  `location.state` hand-off `NewInterviewPage` already uses for a pre-selected candidate — so
  the signup form's Plan field defaults to whichever tier was actually clicked.
- **`/signup` (candidate) now cross-links to `/signup/employer`** ("Hiring team? Set up your
  company instead.") rather than only stating hiring-team accounts aren't self-served, which
  was true before this milestone and is no longer the whole picture — a company's *first* admin
  now is self-served; only joining an *existing* company's team stays invite-only from Settings.

**On submit, the new admin lands straight in `/admin` scoped to the company they just
created** — `navigate('/admin', { state: { companyId: company.id } })`, the exact same hand-off
Platform Admin's "View as this company" button already uses, so a brand-new company and an
operator jumping into an existing one arrive the same way. `about` starts blank rather than
asked for as a field — it's editable afterward from Settings → Company profile, the same form
that already reads/writes this record, so asking for it twice (once at signup, once in Settings)
would just be a second place it could drift.

**Deliberately not built, same restraint as everywhere else this session:** no account/session
is actually created (`TODO(auth)`, same as `/login`/`/signup`) — this milestone creates the
`Company` record, not a real login. No plan/billing enforcement — `plan` is stored and shown,
never billed against, matching the explicit "skip plan/billing" instruction this session.

**M12 — Settings: invite/template editing** (2026-09-21). Verified with `npm run build` +
`eslint`, plus a standalone `npx tsx` script exercising `addTeamMember`, `setTeamMemberRole`,
and `updateTemplate` directly (id generation, invite defaults, in-place mutation, `updatedAt`
bump) — same technique every mutator-adding milestone this project has used. Closes the last
pure-UI-flow gap the "Next" section called out: Team's "Invite member" button and Templates'
row-level "Edit" action were both still inert (`TODO(api)`), the two exceptions M3e originally
carved out ("Not built, deliberately: … invite/template editing").

**`data/workspace.ts` gained three mutators**, following the exact one-array-mutation
convention `addJob`/`addCandidate`/`addCompany` already set:

- `addTeamMember(input)` — pushes a new `TeamMember` (next sequential `USR-###` id, same
  `Math.max` scheme `addCompany` uses for `CO-#`), seeded `status: 'Invited'`,
  `lastActive: 'Never'` — matching every other `Invited` row already in the mock, not a new
  status shape.
- `setTeamMemberRole(id, role)` — mutates a member's `role` in place.
- `updateTemplate(id, edits)` — `Object.assign`s the metadata fields onto the existing
  template and stamps `updatedAt` to today (`todayLocal()`, copied from `companies.ts` rather
  than promoted to a shared util — two three-line copies didn't clear the "second real
  consumer" bar the rest of this codebase's promotions have used).

**`TeamSection` converted from a local `useState` copy to the shared-array-plus-version
pattern**, not just given an add flow bolted on top. Before this milestone, `setRole` mutated a
component-local array that started as a copy of `teamMembers` and never wrote back to it — a
new invite pushed onto the real module array would have been invisible to that stale local
copy, and a role edit would have been lost on remount. Now `members` is
`useMemo(() => [...teamMembers], [version])`, `setRole` calls the new `setTeamMemberRole`
mutator, and both it and `InviteMemberSheet`'s submit bump `version` — the identical shape
`candidates-page.tsx` and the other four grids already use. This table renders with a plain
`.map()`, not TanStack, so unlike the grids there's no reference-equality memo to defeat; the
version bump (which forces the re-render) would have been enough on its own, and the `[...]`
spread is kept anyway only for consistency with the rest of the codebase's version-keyed reads.

**`InviteMemberSheet`** (`settings/components/invite-member-sheet.tsx`) — three fields (name,
email, role), so the drawer treatment, same weight class as `AddCandidateSheet`/`AddHireSheet`.
Role is a `Select` over `TEAM_ROLES`, not free text, continuing this project's own
"who owns/runs this is a `Select`, not `Input`" rule from M3k/M3l. No email is actually sent —
`TODO(api)` on the mock, same restraint as `/login`/`/signup`'s own auth `TODO`s.

**`EditTemplateSheet`** (`settings/components/edit-template-sheet.tsx`) — four fields (name,
kind, applies-to, published), pre-filled via `reset()` in an effect since the template being
edited is already known before the sheet opens, the same shape `RescheduleInterviewSheet` (M8)
established for "edit an existing row" rather than "create a new one." `published` is the first
`Switch` field in this codebase driven by `Controller` outside of the HRIS sync-settings form —
same "controlled component" reasoning M3e gave for that one. Edits metadata only: there is no
template *body* field anywhere in the data model to edit alongside it, so this isn't a rich-text
editor, just the same fields the table's own columns already show.

**Deliberately left inert, matching the milestone's own scope, not oversight:** Team's row
actions (`Edit profile`, `Resend invite`, `Deactivate`) and Templates' `New template`,
`Duplicate`, and `Archive`. The ask was specifically "invite" (a create action) and "template
editing" (an edit action) — the symmetric one-per-section reading, not "wire every remaining
button on both screens." `Resend invite`/`Deactivate` and `Duplicate`/`Archive` would each be as
easy to wire as what shipped here, but weren't asked for; flag if the next pass should just
finish both screens' row actions outright now that the pattern exists for both shapes (create
and edit).

**M13 — Wire FE auth to the real API** (2026-09-21). Verified with `npm run build` +
`npx eslint <changed files>` on the FE side, `npm run build`/`lint`/`test:e2e` on the backend
side (see `context/02_backend_architecture.md`'s own M2 entry for the backend half of this —
this entry covers what changed in `web/`). Manually exercised with both dev servers running:
register a candidate → lands on `/portal`; log out → `/admin` now actually redirects to
`/login` instead of being reachable with no session; log in as a seeded staff account → lands
on `/admin` scoped to the right company; log in as the seeded platform operator → lands on
`/platform`; a signed-in `CANDIDATE` hitting `/admin` → redirected to `/portal`, not stuck.

**The first real `createContext` in this app, and on purpose.** `AuthProvider`
(`web/src/lib/auth.tsx` + `web/src/lib/auth-context.ts`, split across two files — the same
`react-refresh/only-export-components` rule M8 already hit forced it, a file exporting a
component can't also export plain hooks/constants) wraps `<RouterProvider>` in `main.tsx` and
holds the session: access token in memory only (never `localStorage`), user identity, and a
`status` that starts `'loading'` while a silent `POST /auth/refresh` (the httpOnly cookie
travels automatically) tries to rehydrate a session across a hard reload before any route
guard commits to a redirect. This is exactly the moment M6's own note about *not* building a
`createContext` for "current company" was waiting for — that note called inventing one "more
permanent-looking machinery than a value auth will eventually own outright deserves," and
auth now owning it for real is precisely that trigger.

**`/portal`, `/admin`, `/platform` are no longer reachable with no session.**
`components/auth/require-session.tsx` wraps each branch root in `routes/index.tsx`: no
session → `/login`; wrong `type` → that type's own home (`homeForUser`). `/admin` allows both
`STAFF` (their own company) and `PLATFORM_OPERATOR` (previewing via "View as this company",
which still hands off `companyId` through `location.state` exactly as before — that mechanic
is untouched). `/login`, `/signup`, `/signup/employer` each redirect away immediately if
already signed in, so a logged-in user can't land back on a form that would just re-auth them.

**Every `TODO(auth)` on the three auth pages is gone.** `/login` calls the real endpoint and
redirects by whatever `type` the response returns — the exact "staff to /admin, candidates to
/portal" behavior its own comment promised since M0, now actually true, plus
`PLATFORM_OPERATOR → /platform`. `/signup` (candidate) and `/signup/employer` both call their
real endpoints before their existing post-submit `navigate()`. All three get a generic
form-level error banner on failure (wrong password, 409 conflict, etc.) rather than silently
doing nothing — `EmployerSignupPage`'s two uniqueness checks (`careersSlug`, `adminEmail`) are
now server-side 409s routed back to the same field-level `setError` calls the form already had,
not a new UX, just a real source of truth behind it. Closes the `EmployerSignupPage`
`state: { companyId }` hand-off into `/admin` too — `AdminLayout` now reads `companyId` off the
session `registerEmployer` just created, the same way it reads a normal staff login's.

**`AdminLayout`'s `companyId` seed changed** from always-`companies[0].id` to
`location.state.companyId ?? user.companyId ?? companies[0].id` — a signed-in `STAFF` user's
own company wins over the old always-Career-Hub fallback, which now only matters for a
`PLATFORM_OPERATOR` landing on `/admin` directly rather than through "View as this company."

**A `LogOut` icon button was added** to `AdminHeader`, `PlatformHeader`, and `SeekerLayout`'s
header row — there was nowhere to actually log out before this pass, since nothing needed one.

**`companies.ts`'s `addCompany`/`slugTaken` deleted, not left as dead code "just in case."**
`EmployerSignupPage` calls the real `/auth/register/employer` endpoint now, so the in-memory
pre-check `slugTaken()` existed for would just be wrong — a real signup doesn't land in that
mock array at all anymore.

**What still stays mocked, called out on purpose, not silently inconsistent:**

- A newly self-registered company **won't appear in Platform Admin's Companies list** or
  Settings' Company profile — both still read the static `companies` mock array, unwired
  until resource endpoints exist on the backend.
- A newly self-registered candidate **still sees the hardcoded "Thandar Kyaw" seeker-portal
  mock data** on `/portal` — that mock was never tied to any user identity in the first place
  (M5d), so a real candidate identity existing now doesn't connect to it yet.
- The `AdminSidebar` company switcher is **untouched** — a `STAFF` session can still manually
  switch to a company they don't actually belong to. Real per-company data authorization only
  starts to matter once resource endpoints exist to enforce it against.
- No proactive token refresh before the access token's 15-minute expiry, and no 401-retry
  queue — nothing on `/admin`/`/portal`/`/platform` calls a real resource endpoint yet for an
  expired token to actually break against.

**A real backend bug was caught in the middle of this pass, not shipped**: the employer-signup
form's `plan` field (`'Starter'`/`'Growth'`/`'Enterprise'`, this app's own long-standing
literal) didn't match what the API actually accepted (`'STARTER'`, etc.) — a `@map` on the
Prisma enum was assumed to fix this and didn't, since `@map` only renames the DB-stored label,
not what `@prisma/client` serializes over JSON. Fixed at the schema root, no FE-side
translation shim needed for `plan`; see `context/02_backend_architecture.md`'s M2 entry for
the full story. `staffRole` still needs one (kept SCREAMING_SNAKE backend-side, since
`"Hiring manager"` can't be a Prisma identifier) — not yet, since nothing in the FE reads a
signed-in session's `staffRole` against `TEAM_ROLES` today.

**M14 — Job Management: first real resource module** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (new `test/jobs.e2e-spec.ts` — cross-company access denial,
platform-operator `?companyId` requirement, enum validation), FE `npm run build`/`eslint`,
plus a live pass with both dev servers running exercising create/edit/duplicate/close through
the real endpoints. Requested as "go module by module on the admin side, starting with Jobs,
full CRUD in one pass" — confirmed to include the edit form (didn't exist before this; M8 had
left "Edit" `disabled`), and confirmed to introduce **TanStack Query** as the FE's
data-fetching pattern for this and every module after it, not hand-rolled
`useState`/`useEffect` per screen. See `context/02_backend_architecture.md`'s own entry for
the backend half (schema, endpoints, enum-wire-format handling, seed).

**"Jobs module" turned out to mean six other files, not just `/admin/jobs`.**
`add-candidate-sheet.tsx`'s role picker, `dashboard.ts`, `matching.ts`, and three Platform
Admin files (`companies-page.tsx`, `company-detail-page.tsx`, `platform-dashboard.ts`) all
read the old mock `jobs` array directly. Once `/admin/jobs` moved to a real, independent
backend, leaving those six on the mock would have created exactly the two-sources-of-truth
split this project's own history (M3f, M3l, M6, M7, M10) has always refused to ship — so
all six were rewired in the same pass, not left as a known gap. `data/jobs.ts` (the mock
array itself) is deleted, not kept around unused.

**`features/admin/jobs/api.ts` replaces `data/jobs.ts`** — `useJobs(companyId)`, `useJob(id)`,
and `useCreateJob`/`useUpdateJob`/`useDuplicateJob`/`useCloseJob` mutations (each invalidating
the relevant query on success — TanStack Query's cache invalidation is the real-backend
equivalent of every grid's old `version`-counter-plus-`useMemo` pattern, which this feature no
longer needs). A `useJobsForCompanies(companyIds)` hook (`useQueries` under the hood) covers
Platform Admin's per-company reads — there's no cross-company "all jobs" endpoint (a `STAFF`
session is always forced server-side to its own company, so nothing exposes one a client
could misuse), so Platform Admin fans out one query per company instead. Fine at 2 seeded
companies; worth reconsidering if the platform ever has many more.

**A second enum-wire-format bug, same root cause as M13's, caught before it shipped.**
`WorkMode`/`EmploymentType` both contain a hyphenated value (`On-site`, `Full-time`,
`Part-time`) that can't be a Prisma enum identifier — unlike M13's fix (rename the identifier
to match the FE literal directly, since `Starter`/`Active` had no punctuation problem), these
two enums keep a real SCREAMING_SNAKE-to-FE-literal translation, applied *consistently to
every value in the enum* (even `Remote`/`Hybrid`/`Contract`/`Internship`, which technically
could've been direct) rather than mixing direct and translated values within one enum — a
half-translated enum is exactly the shape that produced M13's bug in the first place. One
shared `createEnumMap` (`web/src/lib/enum-map.ts`) does this translation for `StaffRole`,
`WorkMode`, and `EmploymentType` alike, applied at exactly one boundary
(`features/admin/jobs/api.ts`) — nothing past that file ever sees `ON_SITE`.

**A real, separate bug found by the user manually testing, not by any automated check**:
`apiFetch` never actually attached the access token to a request — only `logout()` in
`auth.tsx` had ever manually added an `Authorization` header. Every `useJobs`/mutation call
went out with no token, so the backend correctly 401'd them, which only showed up once a
real screen (`/admin`, via `useJobs`) tried to call a token-guarded endpoint for the first
time — `auth.e2e-spec.ts`/`jobs.e2e-spec.ts` never caught it because supertest calls set the
header explicitly per-request, the way the FE now should but wasn't. Fixed once, at the
`apiFetch` level (`web/src/lib/api-client.ts` keeps a module-level token mirror that
`AuthProvider` updates on every login/refresh/logout, since `apiFetch` is a plain function
every feature's `api.ts` calls directly, not a hook that could read `useAuth()` itself) —
this was going to bite every future module identically, so it's fixed at the shared layer,
not patched into `jobs/api.ts` alone. **Worth remembering:** this class of bug (backend
guard correctly rejecting, FE silently not sending what it needs to) won't show up in a
build or lint pass — only in an actual authenticated request, which is exactly why manual
testing against the real running app still matters even with e2e coverage.

**A new pattern this module sets for every one after it:** `JobForm`
(`components/job-form.tsx`) is shared between `NewJobPage` and the new `EditJobPage`, prefilled
via `reset()` in an effect when `defaultValues` changes — same "prefill once data arrives
after mount" shape `RescheduleInterviewSheet`/`EditTemplateSheet` already established, just
the first time it's paired with an async fetch (`useJob(id)`) rather than a value already in
hand from a grid row. `job-form-schema.ts` (schema, types, `jobToFormInput`/
`emptyJobFormInput`) had to split out of `job-form.tsx` for the same
`react-refresh/only-export-components` reason M8/M13 already hit.

**"Department" changed from a `Select` over a derived list to plain free-text `Input`.**
The mock's department list was only ever `Array.from(new Set(jobs.map(...)))` — a derived
convenience, not a real enumeration — and there's no equivalent always-available synchronous
list to derive it from anymore now that jobs are fetched per company. Rather than inventing a
new canonical department list (which could drift from what `JobsPage`'s own facet filter
independently derives), the field became free text, matching how "Location" already worked.

**What still stays mocked / deliberately not done, called out on purpose:**

- Bulk actions on the Jobs grid toolbar — already a no-op before this pass, unchanged.
- `candidates`/`candidateNames` on `Job` are still plain stored fields, not derived from a
  real relation — flagged in a `schema.prisma` comment for whichever pass builds Candidates
  next, not solved here.
- No proactive token refresh before the access token's 15-minute expiry — still true, and
  now the first pass where it's theoretically reachable (a `/admin` session open past 15
  minutes will genuinely start getting 401s on jobs calls); not fixed in this pass, flagged
  as the thing to revisit once it's actually reported rather than pre-built speculatively.

**M15 — `Job.requirements` field** (2026-09-21). Verified: backend `npm run build`/`lint`/
`test:e2e` (11/11 passing, `jobs.e2e-spec.ts`'s create fixture updated to include the new
required field), FE `npm run build`/`npx eslint <changed files>`, plus a live `curl` pass
against the real running dev API (create → get → patch → duplicate, confirming `requirements`
round-trips and survives duplication the same way `tags` does) since no browser tooling was
available in this session either — see doc 2's own M15 entry for the backend half.

**Confirmed with the user before building**: display is **summary sheet only, no grid
column** — unlike `tags`, which has both. `JobSummarySheet` gained a stacked "Requirements"
block (label above a `<ul className="list-disc">`, not the label-left/value-right row every
other field uses — a list of full sentences doesn't fit that row shape) rendered only when
`job.requirements.length > 0`, same "don't show an empty section" rule the dashboard already
follows.

**FE input is a real list-builder, not a comma-separated `Input`** — confirmed explicitly by
the user, since a requirement is a full sentence (e.g. "Bachelor's degree in Accounting,
Finance, or a related field"), not a short tag-style keyword. New component:
`jobs/components/requirement-list-input.tsx` (`RequirementListInput`) — an `Input` + Add
button that appends to a list, each row removable via an inline `X` button, Enter submits the
same as clicking Add. Scoped to `jobs/` rather than promoted to `components/`, following this
project's own promotion discipline (`PeoplePicker`/`SectionCard` were both promoted only once
a second consumer showed up) — worth promoting once another feature needs the same "add one
string at a time" shape.

Wired into `JobForm` via `Controller` (the value is a real `string[]`, not text needing
`register`), and into `job-form-schema.ts` as `z.array(z.string().trim().min(1))` — no
input/output split needed here since, unlike `openings`, nothing about this field is coerced
from a different on-the-wire type.

**Backend**: `requirements String[] @default([])` on `Job`, same shape as `tags`/
`candidateNames`; `CreateJobDto`/`UpdateJobDto` reuse `tags`'s exact validators
(`@IsArray() @IsString({ each: true }) @ArrayMaxSize(20)`); `JobsService.duplicate` copies
`source.requirements` the same way it already copies `source.tags`. No enum-wire-format
question here — plain strings need no translation, unlike `workMode`/`employmentType`.

**Seed data backfilled without a destructive reset.** `prisma/seed.ts`'s guard
(`prisma.job.count() === 0`) means the 24 already-seeded rows didn't pick up the new
`requirements` values from a plain `prisma db seed` re-run — and a full `migrate reset` was
ruled out because the dev DB also held a manually-created row from earlier app testing
(`"Senior Ryan Developer"`) that a reset would have destroyed. Backfilled the 24 seed rows by
title match with a one-off script instead (deleted after use, not committed) — worth
remembering as the pattern for any future "seed data changed shape but the DB already has
rows" situation: match-and-update, not reset, once real (non-seed) rows might exist alongside
the seed data. 3 of the 24 (the `Draft`-status rows) were deliberately left with an empty
`requirements` array so the summary sheet's empty-state (the block not rendering at all) has
something to demonstrate against.

**M16 — Candidates: second resource module** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (17/17 across 4 spec files — new `test/candidates.e2e-spec.ts`
covers cross-company denial, `?companyId` requirement, invalid-enum rejection, and PATCH
advancing stage while bumping `lastActivity`), FE `npm run build`/`eslint`, plus a live `curl`
pass against the running dev server exercising list/create/advance-stage/reject with the exact
wire shapes `candidates/api.ts` sends. Requested as "Candidates as the second resource module,"
the explicit next step both docs' own "Next" sections had been pointing at since M3/M14. See
`context/02_backend_architecture.md`'s M5 for the backend half.

**"The candidates module" turned out to mean thirteen other files, an even bigger fan-out than
Jobs' six (M14).** A dependency-mapping pass before touching anything found every consumer of
the old mock `data/candidates.ts`: the ATS page and all five of its own components
(`candidate-columns`, `candidate-kanban-board`, `candidate-profile-sheet`,
`reject-candidate-dialog`, `stage-tone`), `AddCandidateSheet` (already half-migrated — its role
picker used `useJobs` since M14, only its candidate-side `addCandidate` call was still on the
mock), Hybrid Matching's `data/matching.ts` + `matching-page.tsx`, the Dashboard's
`data/dashboard.ts` + `dashboard-page.tsx` + `activity-panel.tsx`, and — new consumers Jobs
never had — the Schedule Interview and Create Offer pages, each with their own module-level
`eligibleCandidates` filter. All thirteen were rewired in the same pass, `data/candidates.ts`
deleted, not left half-migrated — same discipline M14 set. One contrast worth noting: unlike
Jobs, **no Platform Admin file touches candidates at all** — a dependency-mapping pass found
zero coupling there, so this pass didn't need M14's "rewire 3 Platform files" step.

**`features/admin/candidates/api.ts` replaces `data/candidates.ts`** — `useCandidates(companyId)`
plus `useCreateCandidate`/`useUpdateCandidate` mutations (invalidating on success, the real-
backend equivalent of the mock's `version`-counter pattern, which every rewired file could now
drop entirely — including the `useMemo` comment explaining why `visibleCandidates` needed a
defensive array copy for TanStack's row-model memoization, since that copy existed only to
work around in-place mutation, which a real fetch-and-invalidate cycle doesn't do). `nextStage`/
`PIPELINE_STAGES` moved here unchanged (pure client-side lookups, no request). Two thin wrapper
mutations, `useAdvanceStage`/`useRejectCandidate`, sit over `useUpdateCandidate` the same way
`useCloseJob` already sits over `useUpdateJob` — callers don't need to know the patch shape or
recompute `nextStage` themselves.

**`CandidateSource`'s wire format needed the M14 treatment; `PipelineStage`'s didn't** — two of
`Source`'s five values (`Careers page`, `Job board`) have a space, so every value is translated
consistently via `createEnumMap`, the same "half-translated is the bug" reasoning
`WorkMode`/`EmploymentType` established. `PipelineStage`'s six values have no punctuation, so
they're zero-translation, same as `JobStatus`.

**`matchesForJob` and every `dashboard.ts` selector (`summarise`, `pipelineByStage`,
`needsAttention`, `recentActivity`) now take `candidates: Candidate[]` as a parameter** instead
of importing the mock array at module scope — the same shift these functions' own `jobs`
parameter already went through when Jobs went real (M14), applied consistently rather than
leaving `candidates` as the one remaining synchronous global import. `dashboard-page.tsx` and
`matching-page.tsx` now call `useCandidates(companyId)` alongside their existing `useJobs` call
and thread the result through.

**Two forms gained a `useCurrentCompany()`/`useCandidates()` call they didn't have before**:
`new-offer-page.tsx` and `new-interview-page.tsx` each had a module-level `eligibleCandidates`
filter reading the mock array directly, with no company scoping at all (Offers/Interviews are
still globally-scoped screens, per M8). Both needed `companyId` purely as a mechanical
requirement of the `useCandidates(companyId)` hook signature — this doesn't newly scope Offers
or Interviews themselves, only the candidate picker each form shows.

**What still stays mocked, called out on purpose:**

- Interviews/Offers/Onboarding, Dashboard's interview/offer stats, and Analytics are all still
  exactly as before — their own resource modules, not this one.
- `Candidate.role`/`department` are still plain strings matching a `Job.title` by convention,
  not a real `jobId` foreign key — flagged again in `schema.prisma` (M5), not solved here;
  building it would have meant redesigning `Job`'s denormalized `candidates`/`candidateNames`
  fields in the same pass, a bigger scope than "reuse the Jobs shape" asked for.
- `rating` has no editable UI anywhere in this app (display-only, seed values only) — exposed
  on `UpdateCandidateDto` for symmetry anyway, matching how `UpdateJobDto` exposes fields
  without a dedicated action.

**Fix — Add candidate drawer's Owner field was still free text** (2026-09-21). Caught by the
user asking directly, right after M16 landed. `AddCandidateSheet`'s Owner was the one field
M16 carried over unchanged from the mock era — a plain `Input`, not a `Select` over the roster
like Owner already is on the offer/interview/hire forms (M3k). Fixed to match: `Select` over
`teamMembers`, active members, no role restriction (same as those three forms' Owner field,
unlike their role-restricted Approvers/Panel fields). No backend change — `owner` was already
a plain string field on `CreateCandidateDto`; only which values the FE lets you commit changed.

**M17 — Interviews: third resource module** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (23/23 across 5 spec files — new `test/interviews.e2e-spec.ts`
covers cross-company denial, `?companyId` requirement, invalid-enum rejection, and PATCH
rescheduling that resets status + scorecards), FE `npm run build`/`eslint`, plus a live `curl`
pass against the running dev server exercising list/create/reschedule/cancel with the exact
wire shapes `interviews/api.ts` sends. Requested by name, after the user asked whether to do
Settings' Team/Roles first instead (a fair point — `teamMembers` backs Owner/Approvers/Panel/
Hiring-manager across five forms already) and, once talked through the trade-off, chose to
stick with the order both docs' "Next" sections had already committed to. See
`context/02_backend_architecture.md`'s M6 for the backend half.

**Ten consumer files, the smallest fan-out of the three resource modules so far** — the ATS
page and grid own six components (`interview-columns`, `interview-summary-sheet`,
`cancel-interview-dialog`, `reschedule-interview-sheet`, `interview-status-tone`,
`interview-mode-icon`), plus `new-interview-page.tsx`, and the Dashboard's
`data/dashboard.ts` + `dashboard-page.tsx` + `interviews-panel.tsx`. Smaller than Candidates'
thirteen because nothing outside Interviews/Dashboard ever read the interviews mock directly —
Matching, Offers, and Platform Admin have no coupling to it at all. All ten rewired in the same
pass, `data/interviews.ts` deleted.

**`Interview Management` (`/admin/interviews`) becomes company-scoped for the first time** —
the mock array had no `companyId` at all (Interviews was still globally scoped, per M8), so
this is a new `useCurrentCompany()` call on the page, not just a swap of the same scoping it
already had. Matches what M6/M7's own multi-tenant order always said would happen once
Interviews got a real backend.

**`features/admin/interviews/api.ts` replaces `data/interviews.ts`** — `useInterviews(companyId)`
plus `useCreateInterview`/`useUpdateInterview`, and two thin wrappers over `useUpdateInterview`
following the `useCloseJob`/`useAdvanceStage` shape: `useCancelInterview` (a no-op once already
`Cancelled`/`Completed`, matching the mock's own guard) and `useRescheduleInterview` (sends the
full "starts fresh" end state — new slot, `Scheduled`, scorecards reset to `0` — in one
`PATCH`, since the backend has no special-case reschedule logic of its own; the FE owns that
rule, the same way `useAdvanceStage` owns `nextStage` client-side).

**All three of `Interview`'s enums needed translation, the first resource module with none
exempt** — `InterviewStatus`/`InterviewType`/`InterviewMode` each have at least one multi-word
value, so every member in all three (even `Technical`/`Video`/`Phone`, which technically
didn't need it) is translated consistently via `createEnumMap`, same rule `WorkMode`/
`EmploymentType`/`CandidateSource` already established.

**`dashboard.ts`'s `interviews` joined `jobs`/`candidates` as a function parameter** —
`summarise`, `upcomingInterviews`, `needsAttention` all take `interviews: Interview[]` now
instead of importing the mock array at module scope, the same shift each of those functions'
`jobs`/`candidates` parameters already went through. `dashboard-page.tsx` calls
`useInterviews(companyId)` alongside its existing `useJobs`/`useCandidates` calls.

**What still stays mocked, called out on purpose:**

- Offers/Onboarding, and Analytics, are all still exactly as before — their own resource
  modules, not this one.
- `candidateName`/`role`/`panel` are still plain strings/string-arrays, not real foreign keys
  to `Candidate`/`User` — same "not solved here" call `Candidate.role` already made for `Job`.
- **A real timezone gap, surfaced but not fixed.** The FE sends `scheduledAt` as a naive
  string with no offset (`${date}T${time}:00`); the backend's `new Date(...)` parses it in
  **the server's own local timezone**, not the browser's. Works correctly today only because
  the dev API and dev FE run on the same machine — a real deployed environment with the API
  and its users in different timezones would show the wrong clock time. Not new: the mock
  already called this field a "local" date-time without ever saying whose local, so the
  ambiguity existed before this pass too, just had no real client/server boundary to expose it
  until now.

**M18 — Offers: fourth resource module** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (29/29 across 6 spec files — new `test/offers.e2e-spec.ts`
covers cross-company denial, `?companyId` requirement, invalid-enum rejection, and PATCH moving
an offer through the approval chain), FE `npm run build`/`eslint`, plus a live `curl` pass
against the running dev server exercising list/create/request-approval/withdraw with the exact
wire shapes `offers/api.ts` sends. Requested by name, following the module order both docs' own
"Next" sections had committed to since M6/M7 (Job → Candidate → Interviews → Offers →
Onboarding). See `context/02_backend_architecture.md`'s M7 for the backend half. **No browser
tooling was available in this session either** — same caveat as every prior resource module;
verified with the build/lint/e2e/curl bar, not opened in an actual browser.

**Nine consumer files** — `offers-page.tsx` and its five own components (`offer-columns`,
`offer-summary-sheet`, `withdraw-offer-dialog`, `offer-status-tone`), `new-offer-page.tsx`, the
Dashboard's `data/dashboard.ts` + `dashboard-page.tsx`, and Onboarding's `add-hire-sheet.tsx` —
the one consumer outside Offers/Dashboard, since the accepted-offer picker on the Add Hire
drawer reads offers directly. All nine rewired in the same pass, `data/offers.ts` deleted.

**`Offer Management` (`/admin/offers`) becomes company-scoped for the first time** — same story
as Interviews in M17: the mock array had no `companyId` at all (Offers was still globally
scoped, per M8), so this is a new `useCurrentCompany()` call on the page, not a rescope of
existing scoping.

**`features/admin/offers/api.ts` replaces `data/offers.ts`** — `useOffers(companyId)` plus
`useCreateOffer`/`useUpdateOffer`, and two thin wrappers over `useUpdateOffer` following the
`useCloseJob`/`useCancelInterview` shape: `useRequestApproval` (moves a `Draft` offer into the
approval chain; a no-op guard once it isn't `Draft`, matching the mock's own guard) and
`useWithdrawOffer` (a no-op once already `Declined`/`Expired`/`Withdrawn`). No dedicated
approve/withdraw endpoints on the backend — both wrappers send a plain `{ status: ... }` through
the same generic `PATCH` every other resource module uses for its one-field actions.

**`OfferStatus`'s wire format needed the M14 treatment, same as every enum since Interviews** —
only `Pending approval` has a space, but following the WorkMode/EmploymentType rule, every value
in the enum is translated consistently via `createEnumMap`, not just the one that strictly needs
it.

**`Offer.currency` is a real field, always `"USD"`** — kept as a stored column (defaulting
server-side) rather than a hardcoded FE display string, so a second currency is a data change,
not a schema change, if that's ever asked for. Not client-settable on create or update.

**`dashboard.ts`'s `offers` joined `jobs`/`candidates`/`interviews` as a function parameter** —
`summarise` and `needsAttention` both take `offers: Offer[]` now instead of importing the mock
array at module scope, closing the one gap M17's own version of this note left open ("offers
stay a deliberately global mock read until its own module lands"). `dashboard-page.tsx` calls
`useOffers(companyId)` alongside its existing `useJobs`/`useCandidates`/`useInterviews` calls.

**`add-hire-sheet.tsx` gained a `useCurrentCompany()`/`useOffers()` call it didn't have
before** — same mechanical reason `new-offer-page.tsx`/`new-interview-page.tsx` needed one in
M16: the component's own accepted-offer picker now reads a company-scoped query instead of the
mock array, even though Onboarding itself (which owns this component) isn't a resource module
yet. `OnboardingPage` itself was not touched — the hook call lives entirely inside the one
component that needed it, via `useOutletContext`'s usual "works from any Outlet descendant"
reach, not threaded down as a prop.

**What still stays mocked, called out on purpose:**

- Onboarding and Analytics are still exactly as before — Onboarding is the one entity left in
  the module-by-module plan; Analytics keeps its own separate mock dataset regardless (see the
  Open questions entry on that).
- `candidateName`/`role`/`department` are still plain strings, not real foreign keys to
  `Candidate`/`Job` — same "not solved here" call every prior module made.
- `approvers` stays a plain string array, not a relation to `User`/`teamMembers` — same
  denormalized-strings convention `Interview.panel` already established.

**M19 — Onboarding: fifth and final resource module** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (35/35 across 7 spec files — new `test/hires.e2e-spec.ts`
covers cross-company denial, `?companyId` requirement, invalid-enum rejection, and PATCH
retrying HRIS sync and cancelling onboarding), FE `npm run build`/`eslint`, plus a live `curl`
pass against the running dev server exercising list/create/retry-hris-sync/cancel with the
exact wire shapes `onboarding/api.ts` sends. Requested by name, closing out the module order
both docs' own "Next" sections had committed to since M6/M7 (Job → Candidate → Interviews →
Offers → Onboarding). See `context/02_backend_architecture.md`'s M8 for the backend half.
**Every entity in this doc's own §4 data model sketch now has a real, company-scoped
backend** — the module-by-module plan started at M14 is complete.

**Fifteen consumer files, the largest fan-out of the five modules** — bigger than Candidates'
thirteen (M16) because this is the first module to reach outside its own feature folder and
Dashboard into a third area: Settings' HRIS Integration screens. `onboarding-page.tsx` and its
six own components (`hire-columns`, `hire-summary-sheet`, `cancel-onboarding-dialog`,
`hris-tone`, `onboarding-status-tone`; `progress-cell.tsx` needed no change, it's pure
presentation with no data import), `add-hire-sheet.tsx`, the Dashboard's `data/dashboard.ts` +
`dashboard-page.tsx`, and four Settings files that read `hrisSync` off onboarding records
(`integrations-page.tsx`, `integrations-summary.tsx`, `sync-log.tsx`, `sync-health.tsx`) plus
`settings/data/connectors.ts`, which held the one cross-feature function (`initialSyncStates`)
that needed to stop reading the mock array. All fifteen rewired in the same pass, `data/hires.ts`
deleted.

**`Onboarding` (`/admin/onboarding`) becomes company-scoped for the first time** — same story
as Interviews (M17) and Offers (M18): the mock array had no `companyId` at all, so this is a
new `useCurrentCompany()` call on the page, not a rescope of existing scoping.

**`features/admin/onboarding/api.ts` replaces `data/hires.ts`** — `useHires(companyId)` plus
`useCreateHire`/`useUpdateHire`, and two thin wrappers over `useUpdateHire` following the
`useCloseJob`/`useCancelInterview` shape: `useRetryHrisSync` (a no-op unless `hrisSync ===
'Failed'`, matching the mock's own guard and its "optimistic retry succeeded" reasoning — there's
still no async/polling layer to simulate a real pending-then-resolved push) and
`useCancelOnboarding` (a no-op once already `Completed`/`Cancelled`).

**Both `OnboardingStatus` and `HrisSync` needed the full enum-translation treatment** —
`OnboardingStatus` has three of six values with a space or hyphen (`Pre-boarding`, `In
progress`, `Ready for day one`), `HrisSync` has one (`Not started`). Following the
WorkMode/EmploymentType rule, every value in both enums is translated consistently via
`createEnumMap`, including the ones that technically didn't need it.

**The Settings → HRIS Integration screen keeps its `TODO(api)` retry simulation, but now reads
real data underneath it.** `IntegrationsPage`'s "retry" button was always a page-local
simulation, never a real mutation (the mock's own comment said so). Rather than replace that
simulation with a real `useUpdateHire` PATCH — a bigger, unrequested behavior change — this
pass only swapped what it reads: `useHires(companyId)` instead of the mock array. That surfaced
a real subtlety the mock's single `useState(initialSyncStates)` never had to handle:
`companyHires` now arrives *asynchronously*, so a lazy `useState` initializer seeded once on
mount would freeze on an empty array. Fixed with a small `overrides: Record<string, HrisSync>`
state holding only the ids the user has retried this session, layered on top of
`initialSyncStates(companyHires)` on every render (`{ ...initialSyncStates(companyHires),
...overrides }`) — this is also more correct than a full local copy would have been, since it
survives a background refetch of the underlying query without silently discarding an
in-progress "Pending" retry. `connectors.ts`'s `initialSyncStates()` and `SyncLog`'s `hires`
both changed from module-scope mock reads to parameters/props for this, the same "becomes a
function parameter" shift every other cross-feature consumer went through in M14 onward.
`IntegrationsSummary` (rendered from the plain Settings page, not the dedicated Integration
screen) gained its own `useCurrentCompany()`/`useHires()` call for the same reason — it reads
the same counts and needed the same real data underneath them.

**`AddHireSheet` dropped its `onAdded` callback** — the `version`-counter refresh prop
`OnboardingPage` passed it (to force a re-read after a mutate-in-place add) is no longer needed
now that `useCreateHire`'s `onSuccess` invalidates the query itself, the same simplification
every prior module's create flow went through once it stopped mutating a shared in-memory array.

**What still stays mocked, called out on purpose:**

- Analytics keeps its own separate mock dataset by deliberate design (see the Open questions
  entry on it) — not an unbuilt resource module, unlike everything above it ever was.
- `name`/`role`/`department` are still plain strings, not real foreign keys — same "not solved
  here" call every prior module made.
- The HRIS Integration screen's retry action is still not a real mutation (see above) — flagged
  again in doc 2's M8, not fixed, since replacing a UI simulation that was never asked to become
  real wasn't part of this request.

**M20 — Settings → Team and roles: real, built on the existing `User` table** (2026-09-21).
Verified: backend `npm run build`/`lint`/`test:e2e` (43/43 across 8 spec files — new
`test/users.e2e-spec.ts` covers cross-company denial, a non-admin's invite/update rejected with
403, invalid-enum rejection, platform-operator `?companyId` requirement, and an integration test
proving deactivation blocks the next login), FE `npm run build`/`eslint`, plus a live `curl`
pass against the running dev server exercising list/invite/role-change/deactivate/non-admin-
rejection with the exact wire shapes `settings/team-api.ts` sends. Requested by name, the
natural next step once the five-entity module-by-module plan (M14–M19) was done. See
`context/02_backend_architecture.md`'s M9 for the backend half.

**Not a new resource module in the M14–M19 sense — no new Prisma model.** A company's staff
roster is already the `User` rows with `type: STAFF` created back in M1's auth pass; this pass
exposes them over HTTP for the first time (`UsersModule` existed but had no controller) rather
than inventing a `TeamMember` table alongside a `User` table that would've duplicated it.

**Nine consumer files** — smaller than any of the five prior modules, as anticipated: the Team
section itself (`team-section.tsx`, `invite-member-sheet.tsx`) plus five picker forms across
four other features that read the roster for an Owner/Approvers/Panel/Hiring-manager field
(`add-candidate-sheet.tsx`, `new-offer-page.tsx`, `job-form.tsx`, `new-interview-page.tsx`,
`add-hire-sheet.tsx`) and `data/workspace.ts` itself, which lost its Team/roles section
entirely (Pipeline stages and Templates stay in it, untouched — not part of this request). All
nine rewired in the same pass.

**`features/admin/settings/team-api.ts` is new, replacing the Team/roles half of
`data/workspace.ts`** — `useTeamMembers(companyId)` plus `useInviteTeamMember`, and two thin
wrappers over a shared (unexported) generic update following the `useCloseJob`/
`useCancelInterview` shape: `useUpdateTeamMemberRole` and `useDeactivateTeamMember`.

**The FE field renamed `role` → `staffRole` to match the backend 1:1** — every prior module
kept its FE field names identical to the backend's own field names, translating only enum
*values* at the boundary; the mock's `TeamMember.role` would have been the first exception to
that rule. Renamed instead, touching the three places that actually filtered on it
(`team-section.tsx`'s role `Select`, `job-form.tsx`'s hiring-manager filter, `new-offer-page.tsx`'s
approver filter) — the other three pickers (`add-candidate-sheet.tsx`/`add-hire-sheet.tsx`/
`new-interview-page.tsx`) only ever filtered on `.status`, never `.role`, so they needed no
field-name change, just the data-source swap.

**`StaffRole`'s wire format needed real translation for the first time** — flagged as a gap
since M2, never closed because nothing displayed a staff member's role anywhere until now.
`team-api.ts` translates it via the same `createEnumMap` helper every other module uses.
`MemberStatus`/`AccountStatus` needed none — zero-translation since the M2 fix.

**`lastActive` is now formatted from a real timestamp, not a hardcoded label.** The mock's own
comment already anticipated this ("a real API would send a timestamp"); the backend's new
`User.lastLoginAt` column (set on every login) is exactly that timestamp, formatted into the
same loose relative labels (`'Today'`, `'3 days ago'`, `'Never'`, …) by a small local formatter
in `team-section.tsx` — the same "format in the component, not at the API boundary" convention
every date field in this app already follows.

**Real `ADMIN`-only enforcement on invite/role-change/deactivate — the FE doesn't pre-check its
own user's role before showing the controls.** A non-admin `STAFF` session sees the Invite
button, the role `Select`, and Deactivate exactly as an admin does; using any of them now gets a
real `403` from the backend rather than a UI-only block. This matches an existing, accepted gap
in this codebase (the `AdminSidebar` company switcher lets a `STAFF` session switch to a company
it doesn't belong to, relying on the backend to actually enforce scope) rather than introducing
a new one — worth a follow-up pass if it's ever raised, not fixed preemptively here.

**Deactivating a teammate now has real teeth.** `AuthService.login` already rejected a
`Deactivated` account (since M1) — what's new is that something can set that status for real,
and doing so also ends any of that person's live sessions immediately (a `tokenVersion` bump,
the same mechanism the account's own logout button uses).

**What still stays mocked, called out on purpose:**

- Pipeline stages and Templates, `data/workspace.ts`'s other two sections, are untouched.
- **Superseded by M21 below.** No accept-invite flow existed at the end of this pass; M21, the
  very next pass, built one, together with real mail delivery.
- "Edit profile" on the Team row-actions menu is `disabled` — no extended profile fields exist
  to edit. "Resend invite" is real as of M21.

**M21 — Mail via Resend, and a real accept-invite flow** (2026-09-21). Verified: backend
`npm run build`/`lint`/`test:e2e` (47/47 across 8 spec files — `test/users.e2e-spec.ts` gained 4
specs covering the full invite → email → accept → login loop, a rejected garbage token,
`resend-invite` token rotation, and its `ADMIN`-only/`Invited`-only guards), FE `npm run
build`/`eslint`, plus a live `curl` pass that read a real accept-invite link straight out of the
dev-mail console log (no `RESEND_API_KEY` configured locally) and walked the whole loop by hand.
Requested by name, directly closing the gap M20 had just flagged.

**`features/auth/accept-invite-page.tsx` is new** — same React Hook Form + Zod
password/confirm shape as `SignupPage`, minus name/email (already set by whoever invited this
person), reached at `/accept-invite?token=...` under the public layout (no session required,
same branch `/login`/`/signup` live in). A missing or rejected token shows an inline message
rather than a broken form. On success it signs the invitee straight in via the same
`acceptInvite` context method `registerCandidate`/`registerEmployer` already pattern-match —
ending in a real session, not a redirect back to `/login`.

**`useAuth()` gained `acceptInvite(token, password)`**, implemented in `lib/auth.tsx` identically
to the two register methods it sits beside: calls `POST /auth/accept-invite`, applies the
returned access token, sets the session user, done.

**"Resend invite" on the Team row-actions menu is real now** — `team-api.ts` gained
`useResendInvite()`, enabled only while a member's `status` is still `'Invited'` (matching the
backend's own guard, which rejects it otherwise). No FE change was needed for "Edit profile";
that item stays `disabled`, unrelated to this pass.

**What still stays mocked, called out on purpose:**

- Password reset — same bucket accept-invite used to share, now the one thing left in it.
- "Edit profile" on the Team row-actions menu, unrelated to mail/invites.

**M22 — A real password-reset flow** (2026-09-21). Verified: backend `npm run build`/`lint`/
`test:e2e` (50/50 across 8 spec files — `test/auth.e2e-spec.ts` gained 3 more specs covering the
full forgot-password → reset-password → log-in-with-the-new-password loop, confirming the old
password is rejected and a pre-reset refresh cookie stops working, plus a not-found email and a
garbage token both handled correctly), FE `npm run build`/`eslint`, plus a live `curl` pass that
read a real reset link straight out of the dev-mail console log and walked the whole loop by
hand — then reset the seeded admin account back to its documented `Password123!` afterward.
Requested by name, picked from the punch list M21 left open.

**`features/auth/forgot-password-page.tsx` and `reset-password-page.tsx` are new**, reached at
`/forgot-password` and `/reset-password?token=...` under the public layout, same branch as
`/login`/`/accept-invite`. `forgot-password-page.tsx` shows the same "check your email" message
whether or not the submitted address has an account — the API itself never reveals that either
(see doc 2's M11), so nothing upstream of this page could leak it even if the page tried.
`reset-password-page.tsx` is close to `accept-invite-page.tsx`'s own shape: the same
password/confirm React Hook Form + Zod pair, a missing/invalid token shown as an inline message,
and on success it signs the user straight in — ending in a real session, not a redirect to
`/login`. `login-page.tsx` gained a "Forgot password?" link next to the password field pointing
at `/forgot-password`.

**`useAuth()` gained `forgotPassword(email)` and `resetPassword(token, password)`**, implemented
in `lib/auth.tsx` the same way `acceptInvite` already is: `forgotPassword` calls `POST
/auth/forgot-password` and resolves — nothing to apply, since the API never returns a session
for it; `resetPassword` calls `POST /auth/reset-password`, applies the returned access token, and
sets the session user, identical to `acceptInvite`'s three lines.

**What still stays mocked, called out on purpose:**

- "Edit profile" on the Team row-actions menu — still the only thing left in that original
  bucket, unrelated to auth.

**M23 — The HRIS Integration screen's retry action is real now** (2026-09-21). Verified: FE
`npm run build`/`eslint` only — no backend change, so no new e2e coverage; the mutation this
pass wired up (`PATCH /hires/:id`) was already exercised by `test/hires.e2e-spec.ts` and by
Onboarding's own retry action. Requested by name, picked from the punch list M21/M22 left open.

**Turned out to need no new backend endpoint at all.** `IntegrationsPage`'s "retry" button was a
page-local simulation since before the backend existed (M19's own note explains why that pass
left it alone rather than fold it into the same request as everything else). Investigating it
this time found `PATCH /hires/:id` already handles `hrisSync` updates, and `useRetryHrisSync` —
the same hook Onboarding's own grid action already calls — already wraps it correctly (a no-op
unless `hrisSync === 'Failed'`, an optimistic push straight to `'Synced'`, matching the label's
own "optimistic retry" behavior since the mock days). The fix was swapping what
`IntegrationsPage` already had wired to a local `overrides` state for that same hook: `retry`
now looks the hire up in `companyHires` and calls `retryHrisSync.mutate(hire)`; `retryAllFailed`
loops the same way. `syncStates` no longer needs an overlay at all — it reads `companyHires`
directly through `data/connectors.ts`'s renamed `syncStatesByHire` (was `initialSyncStates`; the
old name implied a seed something else overrode, which is no longer true now that the real
mutation's refetch is the only thing that ever changes it). `integrations-summary.tsx` picked up
the same rename since it called the same function.

**What still stays mocked, called out on purpose:**

- Nothing new — this closes the last "what still stays mocked" item M19 flagged for this screen.
  Which HRIS to integrate first (Workday / BambooHR / Gusto) remains open, unrelated to this pass.

**M24 — Analytics reads real data now** (2026-09-21). Verified: backend `npm run build`/`lint`/
`test:e2e` (50/50, unaffected — this pass is schema-plus-seed, not new API surface, see doc 2's
M12 for the backend half), FE `npm run build`/`eslint`, and — since there is no e2e coverage for
client-side aggregation math — a parallel Python re-implementation of `computeAnalyticsSlice`,
run against real CO-1 data fetched via `curl`, to sanity-check every KPI/funnel/source/duration
number before trusting the TS (funnel monotonically decreasing in both ranges, no `NaN`s, sensible
magnitudes). Requested by name; the user picked "add real timestamps and backdate the seed" over
leaving date-based charts mocked, and "drop the target line" over a fabricated placeholder, when
asked directly (`AnalyticsPage`'s "Hires vs target" panel had no backend concept of a target to
read).

**No dedicated backend endpoint — `computeAnalyticsSlice` (`data/analytics.ts`) is a pure function
over `Candidate[]`/`Offer[]`/`Hire[]`**, the same real, already-fetched arrays `useCandidates`/
`useOffers`/`useHires` give every other admin screen. This is the same "compute a derived view
over real entities, no new backend surface" precedent `features/admin/matching/data/matching.ts`
already established — Analytics needed no new resource, just three arrays already being fetched
elsewhere. `AnalyticsPage` now calls all three hooks itself, with a `Skeleton` loading state and
an error state matching `OnboardingPage`'s own pattern (this screen never had either before, since
the mock was synchronous).

**None of the five resource models tracked *history* — only a current `stage`/`status` plus a
timestamp or two — so every metric is an honest derivation from what's actually there, not a
simulation of data that was never real.** The funnel counts candidates *currently* at or past each
stage (a single `stage` field implies every earlier one was already passed through), which is a
real cumulative funnel, just not a historical cohort funnel. "Average time in stage" is each
stage's candidates' *current* dwell time (`lastActivity` → now), not a completed historical
average — there's no stage-transition log to compute that from. "Median time to hire" uses
`Hired`-stage candidates' `createdAt` → `lastActivity`. See doc 2's M12 for why every resource
needed a real `createdAt` at all before any of this could work, and for a real bug that pass
caught (a backfill script silently clobbering `Offer.updatedAt` via Prisma's `@updatedAt`
auto-stamping) before it reached this FE code.

**The old "Hires vs target" panel is gone, not faked.** No hiring-target feature exists anywhere
in this app, so `HiresOverTimeChart` dropped its second `target` series entirely rather than
invent a number with nothing behind it — the panel (retitled "Hires over time") now shows hires
per month on their own. `MonthlyHires` lost its `target` field to match.

**`Candidate`/`Offer`/`Hire`'s FE types all gained `createdAt: string`** (a plain ISO passthrough,
no enum translation needed) — `Job`/`Interview` deliberately did not, since `postedAt`/
`scheduledAt` already serve that purpose for those two and nothing consumes a separate `createdAt`
on either.

**What still stays mocked, called out on purpose:**

- Nothing new on Analytics itself — this closes the standing "Analytics keeps its own separate
  mock dataset" open question both docs have carried since M13. Every entity in this doc's §4
  data model sketch (`Job`, `Candidate`, `Interview`, `Offer`, `Hire`) now has exactly one real
  source of truth, read by every screen that shows it, Analytics included.
- Unrelated to this pass, still genuinely mock: Settings' Company profile / Pipeline stages /
  Templates sections (`settings/data/companies.ts`/`workspace.ts` — only Team and roles, M20,
  was ever carved out of that file), the seeker portal's hardcoded persona, and the public job
  board. None of these were ever in Analytics' scope. **Company profile specifically closed in
  the very next pass (M25) — see there for why `settings/data/companies.ts` above is now gone,
  not just unwired.**

**M25 — Settings → Company profile is real, and so is the rest of `Company`** (2026-09-21).
Verified: backend `npm run build`/`lint`/`test:e2e` (58/58, `test/companies.e2e-spec.ts` new —
see doc 2's M13 for the full list), FE `npm run build`/`eslint`, and a live `curl` pass exercising
every path (admin edit, cross-company rejection, non-admin rejection, plan/status rejection, slug
conflict, operator list/suspend/reactivate) against the running dev server, each write undone
afterward. Requested by name, then widened once investigating turned up how many other screens
were reading the exact same static two-company mock array this pass was about to make redundant.

**`settings/data/companies.ts` is deleted, not just unwired — moved to
`features/admin/companies/api.ts`, matching the top-level `features/admin/<resource>/api.ts`
shape every other real resource already has** (`Company` never got one at M13/M19 time because
the module-by-module plan was about the FE's five *entities*, not the tenant record itself).
`Company`, `CompanyPlan`, `CompanyStatus`, `COMPANY_PLANS`, `COMPANY_STATUSES`,
`CAREERS_URL_PREFIX` all moved as-is; `companyById`/`updateCompany`/`updateCompanyStatus` (the
mock's mutators) are gone, replaced by `useCompany`/`useCompanies`/`useUpdateCompany`.

**Nine consumer files, once counted — this mock array reached further than "Settings" ever
suggested.** `CompanyProfileForm` was the actual ask; investigating what else imported
`settings/data/companies.ts` turned up the entire Platform Admin surface reading the same static
array (`companies-page.tsx`'s list, `company-detail-page.tsx`'s detail + suspend/activate,
`platform-dashboard-page.tsx` and `data/platform-dashboard.ts`'s stat tiles,
`platform-attention-panel.tsx`'s type), plus both `AdminLayout` and `AdminSidebar` for the
company switcher, plus two type-only imports (`employer-signup-page.tsx`, `auth-context.ts`) that
just needed their path updated. `platform-dashboard.ts`'s three selectors
(`summarisePlatform`/`openJobsByCompany`/`suspendedCompanies`) picked up `companies: Company[]`
as an explicit parameter, the same "becomes a function parameter" shift every prior module's
selectors went through once their data stopped being a synchronous global array.

**The company switcher in `AdminSidebar` turned out to be a UI illusion for `STAFF`, worth
fixing while touching it.** The dropdown always listed every company and looked interactive for
any signed-in user, but the backend has always forced a `STAFF` caller to their own `companyId`
regardless of what the FE sends (every service's own `resolveCompanyId` note says so) — so a
`STAFF` "switching" companies via this dropdown never actually changed what any request returned,
just what the URL-adjacent state claimed. Not a security hole (the backend was always the real
guard), but a confusing, do-nothing control. Fixed by branching on session type: a
`PLATFORM_OPERATOR` still gets the real `Select`, now populated by `useCompanies()`; a `STAFF`
session gets a static, non-interactive label naming its own company instead.

**`AdminLayout`'s "no company yet" fallback for an operator landing on `/admin` directly (not via
"View as this company") is now a derived value, not an effect.** The first version called
`setCompanyId` inside a `useEffect` once the real companies list loaded — React's own lint
(`react-hooks/set-state-in-effect`) flagged the cascading-render risk immediately. Rewritten as
`effectiveCompanyId = companyId || operatorCompanies?.[0]?.id || ''`, computed during render:
the underlying `companyId` state stays empty until the operator actually picks one through the
switcher, so there's nothing to keep synchronized after the fact, just a fallback value to read.

**What still stays mocked, called out on purpose:**

- Settings' Pipeline stages and Templates sections, and the seeker portal's hardcoded persona and
  the public job board — unrelated to `Company`, never touched by this pass.

**M26 — Settings → Pipeline stages is real, with labels/order propagated across the app** (2026-09-22).
Verified: backend `npm run build`/`lint`/`test:e2e` (64/64, `test/pipeline-stages.e2e-spec.ts`
new — see doc 2's M14 for the full list), FE `npm run build`/`eslint`, and a live `curl` pass
exercising GET/PATCH as an admin and a non-admin `STAFF` against the running dev server, each write
undone afterward. Requested by name; two design questions were resolved with the user before
building (see the plan this pass worked from) rather than assumed.

**`Candidate.stage` turned out to already be a separate, real system from the Settings mock — the
first thing investigating this surfaced.** The mock (`{id, name, core}`, in local `useState`) had
never been reconciled with the FE's own already-live, zero-translation 6-value `PipelineStage`
union (`candidates/api.ts`) that drives `/candidates`, the kanban board, `STAGE_PROGRESSION`/
`nextStage`, and Analytics' funnel — the mock even had a 7th, non-core "Take-home review" entry
with no counterpart anywhere in the real union. Two designs were possible: make `PipelineStage`
genuinely per-company configurable (a FK replacing the enum, touching DTOs/kanban/progression/
funnel), or keep the fixed 6-value enum and add a small per-company label/order overlay. **The user
chose the fixed-enum design** — see doc 2's M14 for the new `PipelineStageConfig` model this
produced. A second question followed from that choice: should a renamed/reordered stage only show
up on the Settings page itself, or propagate everywhere a stage name is displayed? **The user chose
full propagation.**

**Settings → Pipeline stages, rewritten to match what's actually possible now.** Nothing is
addable or removable any more (all 6 rows are permanent, unlike the mock's add-stage form/remove
button) — only rename (commits on blur, not per-keystroke) and reorder (swaps two rows' `order` via
two `PATCH`es) remain, both now real mutations against `pipeline-stage-config-api.ts`'s
`useUpdateStageLabel`/`useUpdateStageOrder`. `data/workspace.ts`'s `PipelineStage`/`pipelineStages`
are gone, same as Team's and Company's own exports were before it.

**Label/order propagation touched the candidates kanban board, candidate grid, candidate profile
sheet, Matching, the dashboard's activity/pipeline panels, and every Analytics chart/table that
shows a stage name** — `candidate-kanban-board.tsx`'s column order, `candidate-columns.tsx`'s Stage
cell (extracted into its own `StageBadge` component so it could call the hook — a plain cell
renderer inside `createCandidateColumns` can't), `candidates-page.tsx`'s stage tabs/faceted filter
(a small addition to the shared `ViewTabs` component: an optional `label` distinct from the
tab's `value`, since it previously rendered `value` as its own display text), `dashboard/data/
dashboard.ts`'s `pipelineByStage` (now takes the company's stage config as a second, optional
parameter), and `analytics/data/analytics.ts`'s `computeFunnel`/`computeTimeInStage` (same shape —
an added `label` field alongside the existing `stage` key, threaded into the funnel/time-in-stage
chart's axis and tooltip). Every one of these follows the same rule: **matching and iteration order
for real logic stays keyed to the canonical `PipelineStage` enum; only the string shown to a user
changes.**

**Deliberately not propagated, because real logic depends on the fixed order, not just display:**
`STAGE_PROGRESSION`/`nextStage` (the advance-stage button always follows the canonical happy path,
regardless of a company's display customization) and `FUNNEL_STAGES` in `analytics/data/
analytics.ts` (the cumulative "reached this stage or further" calculation indexes into this fixed
array — reordering in Settings must never silently corrupt it). `matching/data/matching.ts`'s
`ELIGIBLE_STAGES` and the seeker portal's entirely separate, still fully-mock stage system
(`features/seeker/**`) were untouched for the same reason (the first two) or because they're simply
out of scope (the last).

**What still stays mocked, called out on purpose:**

- Settings' Templates section is now the only mock admin surface left (`data/workspace.ts`'s last
  remaining export) — Pipeline stages, Team and roles, and Company profile are all real now. The
  seeker portal's hardcoded persona and the public job board are unrelated, still mock, deliberately
  larger design questions (see Open questions).

**M27 — Settings → Templates removed from the UI entirely, not left mocked** (2026-09-22).
Asked directly: nothing in the app actually reuses a template (`offer-summary-sheet.tsx`'s own
comment already noted "there's no letter body/template in this flow"; no candidate-email or
interview-scorecard flow reads one either) — it was a management screen with no consumer, not a
feature with a backend gap. Rather than leave a section that edits data nothing reads, the user
chose full removal over hiding it behind a flag. `TemplatesSection`/`EditTemplateSheet` deleted;
`data/workspace.ts` deleted outright (Templates was its last remaining export — Company/Team/
Pipeline stages had already moved out of it in M20/M25/M26); `'templates'` dropped from
`SettingsSectionId` and the Settings nav. Verified: FE `npm run build`/`eslint` clean. **If
Templates is ever rebuilt, it should start from "what flow would actually read this" (sending a
candidate email, generating an offer letter, scoring an interview) rather than a standalone CRUD
screen** — that's the gap that made removal the right call here.

**What still stays mocked, called out on purpose:**

- Nothing — the seeker portal's hardcoded persona and the public job board are the only mock
  pieces left anywhere in the app, both unrelated to Settings.

**M28 — the public job board reads the real `Job` table now, filters included** (2026-09-22).
Verified: backend `npm run build`/`lint`/`test:e2e` (67/67, `test/public-jobs.e2e-spec.ts` new —
see doc 2's M15 for the full list) plus a live `curl` pass with no `Authorization` header, FE
`npm run build`/`eslint`. Requested by name, specifically flagging suspicion that the admin side
was missing fields the public site's filters need — confirmed and resolved with the user before
building (see below), rather than assumed.

**Two real gaps confirmed, resolved with the user, one non-gap confirmed.** `location` and
`type` (employment type + work mode) already matched exactly at the *field* level — no gap
there. **A real bug slipped through in the first pass, though**: the location *dropdown*'s
options (`SEARCH_LOCATIONS` in `data/jobs.ts`) were still a hardcoded list of US cities (San
Francisco, New York, Austin) left over from the old mock — real seeded locations are things like
"Yangon, MM"/"Singapore"/"Bangkok, TH", so none of the dropdown's options ever matched any real
posting. Caught by the user immediately after the first pass shipped, fixed the same session:
`locationOptions(jobs)` now derives the list from real distinct `job.location` values, keeping
only "Any location" and "Remote" as fixed entries (the latter matches any location containing
"remote" by substring — real remote postings are strings like "Remote — APAC", which a plain
substring match already catches, so no special-casing on `workMode` was needed). `category` (the
mock's
fixed Engineering/Design/Product/Marketing/Sales/Data taxonomy) had no real equivalent — the
closest thing, `department`, is open-ended free text with no fixed set. **Decided: reuse
`department` directly, dynamic list, no new schema/admin-form work**, rather than adding a new
fixed enum. Two further gaps the user hadn't asked about: `experienceLevel` and
`salaryMin`/`salaryMax` don't exist on `Job` at all. **Decided: drop both from the public site
entirely** rather than add them as real fields — they were mock-only decoration with no backend
concept. The landing page's stat banners (open roles / companies hiring / candidates hired) were
also decided on: the first two are free to make real (computed from the same fetch), the third
stays decorative (a real number needs a new public aggregate-hires endpoint, and the seed data's
real count would read oddly small for a marketing banner).

**`features/marketing/data/jobs.ts` went from a static mock file to a real API module** — same
shape shift `candidates/api.ts` went through at its own M16. `usePublicJobs()` backs
`FeaturedJobs`, `PublicJobsPage`, `CategoryGrid`, `LandingHero`'s stats, and `EmployersPage`'s
"Trusted by" strip — one fetch, cached, read by every one of them. `formatSalary`/
`CATEGORY_REQUIREMENTS`/`jobRequirements`/the static `publicJobs` array are gone; `job.requirements`
(the real per-job stored field) replaced the old category-keyed fake lookup — a genuine accuracy
improvement, not just a data-source swap.

**`components/job-card.tsx` stopped importing `PublicJob` and took a small decoupled prop type
instead (`JobCardData`), because it turned out to have two different data shapes to serve once
this pass landed** — the real marketing flow (no salary) and the seeker portal's still-mock data
(salary intact). Each caller maps its own job into this shape now (`toJobCardData` in marketing,
`toSeekerJobCardData` in the seeker fork below) rather than the shared card knowing about either
source.

**The seeker portal turned out to depend on the marketing mock directly, not just `JobCard`** — a
real complication found mid-build, not anticipated up front. `features/seeker/data/seeker.ts` and
four page files were built directly on `publicJobs`/`PublicJob` from the marketing file. Since the
seeker portal is a separately-flagged, deliberately-still-mock design question (see Open
questions), this pass forked a verbatim copy to `features/seeker/data/mock-jobs.ts` (same 21
listings, same fields including the salary/`experienceLevel` the real flow dropped) and repointed
every seeker consumer to it — the portal renders identically to before, just no longer coupled to
a module that now fetches real data.

**What still stays mocked, called out on purpose:**

- The seeker portal (`features/seeker/**`) — untouched behaviorally, now explicitly decoupled from
  the marketing site rather than implicitly sharing its mock. Still the one deliberately-deferred
  design question left (see Open questions) — joining it to real data means deciding how a
  `Candidate` record and a browsing seeker session relate, which this pass didn't touch.

**M29 — the public job board gets a real detail page (2026-09-22).** `JobCard`'s "Details"
link went to every job that ever existed: `/jobs` (the list itself), on both the home page's
teaser grid and the full board — never a per-job page. New `features/marketing/job-detail-page.tsx`
at `jobs/:jobId`, reusing `usePublicJobs()` (same "no dedicated endpoint" pattern Analytics
already uses) rather than adding `GET /public/jobs/:id` — the list call already returns every
field a single job needs. Only real `Job` fields shown; no `description` column exists on the
backend model, so none is fabricated. `JobCard` gained a `href` prop (now required — every call
site passes `/jobs/${job.id}`, so the old `/jobs`-default fallback had no remaining caller and
was dropped) so the "Details" link could differ per card without the component knowing about
routing. Verified: FE `npm run build`/`eslint`.

**M30 — the seeker portal goes from mock to real: apply, save, interview self-scheduling, offer
response (2026-09-22).** Requested directly, in stages: "add an Apply button" surfaced that the
whole seeker portal was still the one deliberately-mock surface left in the app (see this doc's
own Open questions); asked directly, the user confirmed the larger scope — rewire the *whole*
portal, including a real "candidate picks one of several proposed interview times" flow that had
no backend counterpart at all. Full backend design in doc 2's own M16 (new `Candidate.jobId`/
`userId`, `SavedJob`, `Interview.candidateId`/`proposedSlots`, `Offer.candidateId`, the new
`src/portal/` module) — this entry covers the FE side.

**New `features/seeker/data/api.ts`** — real `/portal/*` hooks (`useMyApplications`,
`useApplyToJob`, `useSavedJobIds`/`useSaveJob`/`useUnsaveJob`, `useMyInterviews`/
`useScheduleInterview`, `useMyOffers`/`useRespondToOffer`), with its own enum translation maps —
same "every module owns its own wire↔FE translation independently" convention `marketing/data/
jobs.ts` already follows, not an import of another module's private map. `PublicJob`/
`toJobCardData` *are* imported (type + a couple of pure functions) from `marketing/data/jobs.ts`
though, since `/portal/*`'s job payloads are the exact same public-safe shape `/public/jobs`
already returns (confirmed backend-side in doc 2's M16 — a narrow `select`, not the full `Job`
row) — reusing the real shape, not redeclaring it.

**Every seeker page rewired onto real data, one deliberate exception:**

- `jobs-page.tsx` — same real board marketing already built, plus real saved/applied state.
- `applications-page.tsx`/`application-detail-page.tsx` — from `/portal/applications`. **No
  per-stage timeline** — the old mock's multi-step history UI implied dates the real `Candidate`
  row doesn't have (only the *current* `stage` plus `createdAt`/`lastActivity`, no stage-change
  log), so the detail page shows a plain "current stage / applied / last updated" summary instead
  of fabricating a history that doesn't exist.
- `interviews-page.tsx` — a `Needs scheduling` interview's `proposedSlots` are now real, pickable
  buttons that call `PATCH /portal/interviews/:id/schedule`, a real backend-validated write (only
  an offered slot is accepted) — not the old mock's local-only `useState` that never touched a
  writer function.
- `offers-page.tsx` — Accept/Decline call `PATCH /portal/offers/:id/respond`, real. No expiry
  countdown shown anymore — the real `Offer` model has no deadline field, unlike the old mock.
- `overview-page.tsx` — composed client-side from the same real hooks (same "no dedicated
  endpoint" convention Analytics established), not a separate summary-only mock.
- **`profile-page.tsx` stays mock, deliberately** — none of its fields
  (phone/location/headline/workAuthorization/résumé/links) exist on `User`; a résumé/profile
  schema is a separate, not-yet-scoped design question, explicitly not assumed into this pass.
- **Stage labels show the canonical `PipelineStage` enum, not each company's `PipelineStageConfig`
  relabeling** — `GET /pipeline-stages` is `STAFF`-only, and one candidate's applications can span
  multiple companies, so there's no single per-company label config to apply anyway; matches M26's
  own rule that the canonical enum stays pinned everywhere outside one company's admin UI.

**`features/seeker/data/mock-jobs.ts` deleted outright**; `data/seeker.ts` stripped down to just
the still-mock `seekerProfile` export. `JobCard` lost its now-dead `salaryLabel` prop — once the
seeker portal stopped having its own mock salary data, no caller anywhere in the app ever set it.

**Admin side: `NewInterviewPage`/`NewOfferPage` already had a *required* candidate picker doing
nothing but autofilling `candidateName`/`role` — wiring it through was smaller than building a new
one.** Both now send the `candidateId` they already had selected. `NewInterviewPage` gained a
"Schedule now" / "Propose times to candidate" toggle (`react-hook-form`'s `useFieldArray` for the
repeatable slot rows) — the latter requires a linked candidate and submits `proposedSlots`
instead of `scheduledAt`. Adding `Needs scheduling` to `InterviewStatus` meant TypeScript refused
to build until every `Record<InterviewStatus, …>` exhaustive map got a matching entry (the
admin interviews grid's tone map and the dashboard's own copy) — exactly the intended way to find
every affected call site, not a bug hunt.

**A real layout bug shipped in the first pass, caught by the user from a screenshot immediately
after**: the "Propose times" row's `DatePicker` has a hardcoded `w-full` on its trigger button;
inside an unconstrained `flex` row it expanded to fill the whole row, squeezing the time picker
and remove button to the far edge. `DatePicker`/`TimePicker` had never been placed side-by-side
anywhere else in this codebase before (every existing usage stacks them in separate grid cells),
so there was no existing pattern to copy. Fixed by wrapping the date picker in its own
`min-w-40 flex-1` container so the percentage width resolves against that instead of the whole
row.

**What still stays mocked, called out on purpose:**

- `features/seeker/profile-page.tsx` — see above.
- Nothing else — this was the last deliberately-mock surface anywhere in the app (see this doc's
  own Open questions, now resolved below).

**M31 — `Hire` gets a real link to `Offer`/`Candidate` (2026-09-22).** Verified:
`npm run build`/`npx eslint <changed files>` clean. See doc 2's M17 for the backend half —
`Hire.offerId`/`candidateId` are new, optional FK columns, same "not solved here for the
denormalized fields" convention `Interview.candidateId`/`Offer.candidateId` already set in M17/
doc 2's M16.

`AddHireSheet` (`features/admin/onboarding/components/add-hire-sheet.tsx`) used to find "which
accepted offers aren't onboarded yet" by comparing `hire.name === offer.candidateName` — its own
comment already flagged this as fragile ("good enough today, worth an explicit offerId link").
Two candidates sharing a name would have broken it. Now it checks
`hire.offerId === offer.id` instead, and the create payload sends `offerId` (the accepted offer
the user picked) so the backend can derive and store `candidateId` for real. `NewHireInput`
gained a required `offerId`; `Hire` gained an `offerId: string | null` field.

**What still stays mocked/denormalized, called out on purpose:** `Interview`/`Offer`/`Hire`
still carry their own denormalized `candidateName`/`role`/`department` strings rather than
reading through the relation — same "not solved here" call every prior module made, unchanged
by this pass. The 22 pre-existing seeded `Hire` rows keep `offerId`/`candidateId` null — no
backfill, same precedent M16/doc 2 set for `Interview`/`Offer.candidateId`; only new hires
created from now on carry the link.

**M32 — the seeker profile page goes from mock to real, résumé upload included (2026-09-22).**
Verified: `npm run build`/`npx eslint <changed files>` clean. See doc 2's M18 for the backend
half — `User` gained `phone`/`location`/`headline`/`workAuthorization`/`links`/`resumeKey`/
`resumeFileName`, and a new `StorageModule` wraps Cloudflare R2 (S3-compatible) behind
`/portal/profile*`. Confirmed with the user directly (`AskUserQuestion`) before starting: a real
file upload to R2, not a metadata-only stand-in, and the new fields sit directly on `User` rather
than a separate profile table — same shape `lastLoginAt` already used to extend `User` for a
candidate-adjacent need.

`features/seeker/profile-page.tsx` now reads/writes `/portal/profile` (`features/seeker/data/
api.ts`'s new `useMyProfile`/`useUpdateProfile`/`useUploadResume`) instead of the
`seekerProfile` mock — `features/seeker/data/seeker.ts` is deleted outright, the same way every
other mock array was once its last reader went real. Two deliberate shape changes from the old
mock UI, both to fit the new real data rather than to add anything unasked-for:

- **Full name and email are now read-only display fields**, not editable — sourced straight
  from `User.name`/`email`. Editing `email` intersects with login uniqueness/auth invariants
  that are a separate, bigger feature; not asked for here, safer left alone.
- **Links moved from their own static card into "About you"'s single form**, as a real
  `react-hook-form` `useFieldArray` (add/remove rows, same pattern `NewInterviewPage`'s
  "Propose times" slot list already established in M30) — one `PATCH` now covers every profile
  field, links included, rather than three separately-scoped save actions.

**Résumé upload is a three-step direct-to-R2 flow, none of it through `apiFetch` for the actual
file** (`useUploadResume`): 1) `POST /portal/profile/resume-upload-url` asks the backend for a
presigned `PUT` URL and object key; 2) the browser `PUT`s the raw file straight to R2 with a
plain `fetch` — no auth header, no JSON, not our API; 3) `PATCH /portal/profile` persists the new
`resumeKey`/`resumeFileName` once the upload succeeds. Uploading auto-triggers on file selection
(no separate "confirm" step) — a hidden `<input type="file">` behind the visible "Upload"/
"Replace" button, the standard select-then-upload pattern, not gated behind the "About you"
form's own Save button since a résumé isn't part of that form's dirty-tracking.

**A real security bug caught in review before it shipped, not by any automated check**: the
backend's first-draft `updateProfile` returned the raw `User` row straight from `prisma.user.
update(...)` — which carries `passwordHash`/`tokenVersion`/`inviteTokenHash`/`resetTokenHash`.
Fixed before merge by returning through the same narrow, hand-built projection `getProfile`
already used — see doc 2's M18 for the full note; flagged here too since it's exactly the kind
of mistake worth remembering next time a mutation's return value is "just return what Prisma
gave back."

**What still stays mocked/out of scope, called out on purpose:** résumé viewing isn't surfaced
anywhere on the admin/recruiter side yet (the Candidate grid/drawer has no résumé column or
link) — this pass is seeker-self-service only. R2 credentials (`R2_ACCOUNT_ID`/
`R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`/`R2_BUCKET`) are unset in this dev environment (see
`.env.example`), so the upload/download legs are verified only up through a live `503` from
`getUploadUrl` — the actual R2 round trip needs real Cloudflare credentials to test past that
point. **This closes out the app's last deliberately-mock surface** — nothing left anywhere in
Career Hub reads from a hardcoded mock array or object.

**M33 — the admin Candidate drawer surfaces real interview/offer/profile data (2026-09-22).**
Verified: `npm run build`/`npx eslint <changed files>` clean. See doc 2's M19 for the backend
half — one new `GET /candidates/:id/profile` endpoint; everything else reuses data the FE
already fetches elsewhere in `/admin`. Requested directly after M31/M32 shipped, scoped down via
`AskUserQuestion` (asked which of three candidate pieces of info to add, all three picked) rather
than assumed.

`CandidateProfileSheet` (`features/admin/candidates/components/candidate-profile-sheet.tsx`)
gained four new sections, all conditional on there being something to show: **Applied job**
(`candidate.jobId` looked up against the already-fetched `useJobs(companyId)` list — `Candidate`
carries `jobId` on the wire since M16, just never typed on the FE before this pass), **Interviews**
and **Offers** (`useInterviews`/`useOffers`, filtered client-side by `candidateId === candidate.id`
— the same "dashboard reads every other feature's data, owns none" precedent this doc already
established, not a new server-side join), and **Profile & résumé** (the new
`useCandidateProfile` hook, only fetched when `candidate.userId` is set — an HR-added candidate
has nothing here, a self-applied one gets the same phone/location/headline/workAuthorization/
links/résumé M32 just built for the seeker's own view of it). The drawer's existing flat `dl`
also gained an "Applied" row (`candidate.createdAt`, already on the wire, just never shown).

**What still stays out of scope:** R2 isn't configured in this dev environment, so "Download
résumé" genuinely has nothing to link to for any candidate here — same caveat M32 already
carried, unchanged by this pass.

**Fix — the public job detail page's "Apply now" gave no visible confirmation (2026-09-22).**
Verified: `npm run build`/`npx eslint <changed files>` clean, plus a live `curl` pass proving
`POST /portal/jobs/:jobId/apply` itself was never the problem (201, a real `Candidate` row,
correct `jobId`/`userId`) — this was a pure FE gap, not a backend bug. Reported by the user
testing `/jobs/:jobId` directly in a browser.

**Root cause: the only feedback was the button's own text silently swapping to "Applied — view
application" once `useMyApplications`'s query refetched after invalidation** — no toast, no
checkmark, no acknowledgment in the gap between click and that refetch landing, and (the bigger
gap) **no error handling at all** — `applyToJob.mutate(job.id)` had no `onError`, so a failed
request would have looked identical to a successful one from the user's side: nothing visibly
happens either way. Fixed with two small, local-state additions to
`features/marketing/job-detail-page.tsx`, matching this app's existing no-toast-library
convention (the same inline-checkmark pattern `profile-page.tsx`'s "Saved" already uses, not a
new dependency): an immediate "✓ Application submitted" line on success (bridges the gap before
the button itself swaps), and a visible error message on failure instead of silence.

**M34 — `/employers`' demo-request form goes real, read by a new Platform Admin screen
(2026-09-22).** Verified: `npm run build`/`npx eslint <changed files>` clean, plus a live `curl`
pass through the whole loop (submit with no auth → a platform operator lists it → marks it
Contacted → a `STAFF` session still gets `403`). See doc 2's M20 for the backend half — a new
`DemoRequest` model, deliberately not scoped to any `Company`, the one resource only a
`PLATFORM_OPERATOR` ever reads. Requested directly — the user's own hunch that `/employers`
"ought to connect to Platform Admin somehow," turned into concrete scope via `AskUserQuestion`
(a real backend + a dedicated Platform Admin page to manage leads, not just a stats tile).

`EmployersPage`'s `DemoRequestSection` (`features/marketing/employers-page.tsx`) now calls a
new `features/marketing/data/demo-requests.ts`'s `useCreateDemoRequest()` instead of just
flipping local state — same "never fail silently" lesson the Apply-button fix right above this
one just taught, so this got an error message from the start rather than needing a second pass.
A new `features/platform/demo-requests-page.tsx` at `/platform/demo-requests` (added to
`platform-nav.ts`) is a plain `ui/table` — same "a handful of rows doesn't earn grid chrome"
shape Settings' Team section and Companies already use — with a status badge and a row-action
dropdown ("Mark contacted"/"Mark resolved").

**Worth knowing for next time a migration is hand-written**: building this surfaced a real,
pre-existing migration-history ordering bug (not introduced by this pass) that would have kept
breaking every future `prisma migrate dev` run — see doc 2's M20 for the full diagnosis and fix.
Nothing FE-visible about it; noted here only so a future session doesn't have to rediscover it.

> **M35–M38 below were written by a second developer (git author `aunghtetnay`, 2026-09-27),
> pushed to `origin` (`github.com/Soccer-MM/ahn-web`), and pulled into this checkout afterwards.**
> They're documented here after the fact from the diffs, not from a session that built them —
> each entry says what was re-verified locally and what wasn't. Both repos now have a remote;
> "nothing has ever been pushed" is no longer true.

**M35 — deployment: a production Docker image for the SPA (2026-09-27).** Commit `6559fe9`.
Verified locally: `npm run build` clean. The image itself was **not** built or run locally. See
doc 2's M22 for the backend half and the server-side compose file that ties both images together.

- **`Dockerfile`** — two stages: `build` (`node:22.23.2-bookworm-slim`, `npm ci`, `npm run build`)
  and `prod` (`caddy:2-alpine` serving `dist/` from `/srv`; no Node in the final image).
  **`VITE_API_URL` is a build arg, not a run-time env var** — Vite inlines it into the bundle, so
  changing it means rebuilding the image. It defaults to `/api` (same-origin).
- **`Caddyfile`** — serves the SPA with a `try_files {path} /index.html` fallback (react-router
  owns client routes) and reverse-proxies `/api/*` to `{$API_UPSTREAM:http://api:3000}` via
  `handle_path`. `handle_path` **strips** the `/api` prefix, so `/api/auth/login` reaches Nest as
  `/auth/login` — the API has no global prefix. Same-origin is the point: `api-client.ts` sends
  `credentials: 'include'` for the httpOnly refresh cookie, and one origin keeps that cookie
  first-party with no CORS preflight. Site address is `{$APP_DOMAIN::80}` (plain HTTP by default;
  the server's own outer Caddy terminates TLS).
- **`.github/workflows/docker-publish.yml`** — builds `target: prod` for `linux/amd64` and pushes
  to Docker Hub on `main` (`:main`, `:main-<sha>`) and on `v*.*.*` tags (semver + `:latest`). PRs
  build without pushing. It needs repo secrets `DOCKERHUB_USERNAME`/`DOCKERHUB_TOKEN`; the image
  name defaults to `<user>/ahn-web`, overridable with Actions variable `DOCKERHUB_IMAGE` (the
  server compose file defaults to `linkedhubs/ahn-web`).
- `.dockerignore` excludes `.env*`, `node_modules`, `dist`, `.git`. `package-lock.json`'s diff is
  metadata only (`peer` flags reshuffled, an optional `ajv` entry dropped) — no dependency was
  added, removed, or re-versioned.

**M36 — seeker in-app notifications: a bell in the portal header (2026-09-27).** Part of commit
`2b8ae21`. Verified locally: `npm run build`/`eslint` clean; backend half covered by the e2e
suite (doc 2's M23). **Not opened in a browser.**

- **`features/seeker/notifications/api.ts`** — `useNotifications()`/`useUnreadCount()` poll
  `GET /portal/notifications` and `GET /portal/notifications/unread-count` every **30 s** (no
  socket on the API; `refetchInterval`, not push). `useMarkRead()` (`PATCH
  /portal/notifications/:id/read`) and `useMarkAllRead()` (`POST /portal/notifications/read-all`)
  invalidate the `['portal-notifications']` prefix, which also covers the unread-count key.
  `NotificationKind` is a plain string union matching the Prisma enum identifiers 1:1 (no
  `@map`, so no `createEnumMap` translation needed here — unlike most FE `api.ts` modules).
- **`notification-bell.tsx`** — a `Popover` with a badge (caps at `9+`), one icon per kind
  (`Record<NotificationKind, …>`, so a new kind fails the build until it gets an icon), relative
  "time ago" labels, and "Mark all read". Clicking a row marks it read and navigates to its
  `link` (e.g. `/portal/interviews`).
- `SeekerLayout` mounts `<NotificationBell />` just before the Profile button; the bell now owns
  the `ml-auto` that used to sit on Profile.

**This resolves one of the two "notification systems" `TODO(api)` markers this doc has carried,
seeker-side only.** The admin side still has none: `interview-columns.tsx`'s "Remind panel" and
`hire-columns.tsx`'s document-request action are still inert `TODO(api)` items. The
`Notification` table is keyed on `User`, not `Candidate`, so staff notifications could reuse it
later.

**M37 — interview times fixed end to end, and two "double filter" bugs removed (2026-09-27).**
Commits `2b8ae21` + `564664e` (FE), plus the seed half in doc 2's M24. Verified locally: build/lint
clean, API e2e 101/101. **Not verified in a browser.**

- **The `scheduledAt` timezone gap flagged since M17 is fixed FE-side** — new `lib/datetime.ts`:
  `toInstant(date, time)` turns the form's two local fields into a real ISO instant
  (`new Date('YYYY-MM-DDTHH:mm:00').toISOString()` — offset-less date-times parse as *local*).
  `splitInstant(iso)` is the exact inverse, for prefilling. Used by `NewInterviewPage` (schedule
  now **and** proposed slots) and `InterviewsPage`'s reschedule. `RescheduleInterviewSheet`'s old
  `scheduledAt.split('T')` prefill (which read the UTC halves as local — off by the offset before
  the recruiter touched anything) now aliases `splitInstant`. Why it surfaced now: the API
  container runs in UTC (M35/doc 2's M22), so the naive `…T10:00:00` string the FE used to send
  was stored as 10:00 **UTC** and rendered back as 16:30 in Yangon.
- **`useUpdateInterview` now translates `status` to its wire value too**, and builds the body
  unconditionally. Before this, only `type`/`mode` were translated. Cancel (`Cancelled`) and
  reschedule (`Scheduled`), which send a status and nothing else, shipped the FE label, and the
  API rejected the whole PATCH with a 400. **Interview cancel and reschedule were broken since
  M17** and nothing caught it — a textbook case of the "every boundary owns its enum translation"
  rule.
- **Duplicate filters removed**: `InterviewsPage` dropped its Status faceted filter, and
  `CandidatesPage` dropped its Stage faceted filter. On both screens the tabs above the grid
  already narrow the rows before TanStack sees them, so a second control for the same column
  filtered the already-filtered set and emptied the grid whenever the two disagreed. Type (Interviews) and
  Role/Source/Owner (Candidates) facets stay.
- **Still wrong, found while documenting this — not touched by M37:** the Dashboard's
  "Upcoming interviews" panel (`dashboard/components/interviews-panel.tsx`) and `dashboard.ts`'s
  today/next-7-days bucketing still run `parseLocal(interview.scheduledAt)`. `parseLocal` treats
  the `T…` part as local wall-clock time, but `scheduledAt` comes off the wire as a UTC instant
  (`…T03:30:00.000Z`). So a 10:00 Yangon interview shows as **3:30 AM** there (and can land on
  the wrong day near midnight), while the Interviews grid (`new Date(...)`) shows it correctly.
  Fix: `new Date(interview.scheduledAt)` at those three call sites. `parseLocal` is still right
  for genuinely date-only strings (e.g. a `startDate`).

**M38 — Location combobox on the job form; search + filters on the seeker Jobs page
(2026-09-27).** Commits `d62f919` (location) and `030db30` (seeker filters), FE-only. Verified
locally: build/lint clean. **Not opened in a browser.**

- **`components/location-combobox.tsx`** replaces the job form's free-text Location `Input` (now
  a `Controller`). It's a `Popover` + `Input` search over a curated list
  (`features/admin/jobs/data/locations.ts`): ~110 cities grouped by region, each with its
  country, `Remote` first. **It is deliberately not a closed vocabulary**: any typed value that
  doesn't match exactly is offered as "Use “…”" and saved verbatim. The list exists for
  consistent spelling, not validation — backend `Job.location` is still a plain string, and
  nothing server-side changed. No command-palette dependency was added. It imports `cn` straight
  from the `cn` package rather than `@/lib/utils`. Same function (`utils.ts` just re-exports it),
  but it's the only file that does.
- **`features/seeker/jobs-page.tsx`**: "Recommended for you" (the first six open roles you hadn't
  saved or applied to — never a real recommendation) is replaced by **"Browse open roles"**. That
  section has a text search (title/company/location) plus the **same `JobFilters` component** the
  public `/jobs` board uses (category from live `department` values, employment type, work mode).
  A signed-in candidate no longer has to leave the portal to search. Applied-to roles stay in the
  list but sort last. Cards now show the real saved state (`saved={savedJobIds.has(...)}`, where
  the old list hardcoded `false`). There's a load-error state and a "Clear search and filters"
  empty state. The public board link was relabelled "Public board". **Not a shared predicate**:
  the filter logic is re-implemented inline here rather than imported from the public board, so
  the two can drift even though the doc comment says "the same predicate". *(Fixed in M39: both
  pages now send the same server-side query.)*

**M39 — candidate account menu, Job preferences + recommendations, Settings, profile photo,
and a server-side job board (2026-09-27).** Requested by the user in one session, with scope
confirmed via `AskUserQuestion` (all four: menu + settings, preferences + matching, date-posted
filter + sort, server-side paging). Backend half: doc 2's M25. Verified: `npm run build` clean,
`eslint` clean on every changed file (the only remaining errors are pre-existing
`react-refresh` ones in untouched shadcn `ui/badge|button|tabs.tsx`), API e2e 113/113, and the
live dev API serves the new routes. **Not opened in a browser.**

- **Header**: `PublicLayout` hides "For employers" for a signed-in `CANDIDATE` (`employerOnly`
  flag on `navLinks`; the route stays public). The landing page's CTA still links to
  `/employers` — not touched.
- **`components/layout/account-menu.tsx`** (new) replaces both the public header's old
  name/email/Sign-out dropdown and the seeker header's Profile + Log-out icon buttons. For a
  candidate it shows the avatar (the real photo if uploaded), name/email, and a **profile
  strength** bar. The bar counts 7 checks (headline, phone, location, work authorisation,
  résumé, photo, any job preference). The items are My profile, Résumé
  (`/portal/profile#resume`, which the profile page scrolls to), Job preferences (with a count
  hint), Saved jobs, Settings, and Sign out. Staff/operators get "Admin dashboard"/"Platform
  admin" + Sign out. `useMyProfile(enabled)` gained an `enabled` flag so shared chrome only
  fetches for candidates.
- **`/portal/preferences`** (new, `preferences-page.tsx`) covers roles (free-text chips, ≤10),
  categories (toggle pills from live `department` facets), locations (`LocationCombobox` →
  chips, ≤10; "Remote" matches any remote job), employment type, and work mode. It has a
  sticky save bar (Save / Reset / Clear all) and a "See your matches" link after saving.
  Hooks: `features/seeker/data/preferences.ts`.
- **"Recommended for you"** (`features/seeker/components/recommended-jobs.tsx`) appears at the
  top of `/portal/jobs` (6) and, for a signed-in candidate, on public `/jobs` (3). Each card
  shows **why** it matched (reason chips from the API). The empty state asks the candidate to
  set preferences, or to widen them if they're set but nothing matches. Applying invalidates
  it, so an applied job drops out.
- **`/portal/settings`** (new) has an Account summary, an "Also email me" `Switch` (in-app
  notifications always stay on), and a change-password form (`useAuth().changePassword`,
  which swaps in the fresh access token the API returns; other devices are signed out).
- **Profile photo**: a Photo card at the top of `/portal/profile` (Upload/Change/Remove;
  JPG/PNG/WebP ≤ 2 MB checked client-side before any request). `PersonAvatar` gained
  `imageUrl` (falls back to initials on load error, since presigned URLs expire), used by the
  account menu and the **admin Candidate drawer** header. **R2 is still unconfigured in dev**,
  so a real upload shows "Photo upload isn't available right now" (the API's 503).
- **Job board is server-side now**: `usePublicJobs()` (fetch every job, filter in the browser)
  is **gone**. It's replaced by `usePublicJobsPage(query)` (one page, `keepPreviousData` so the
  list dims instead of flashing), `usePublicJob(id)` (detail page; closed/unknown → "not
  found"), and `usePublicJobFacets()` (category/location options with counts, totals,
  company names — used by the hero stats, category grid, employers page, and filter panel).
  `/jobs` keeps **all state in the URL** (`q`, `location`, `category`, `type`, `mode`,
  `posted`, `sort`, `page`), so a filtered board is shareable and Back undoes a change. The
  search box is debounced (350 ms), and any filter change resets to page 1. `JobFilters` gained
  a single-select **Date posted** group (Any time / 24 h / 7 days / 30 days) and category
  counts. A **Newest/Oldest** sort sits above the results, and the new `components/pagination.tsx`
  sits below (10 per page). `JobFiltersState`/`EMPTY_JOB_FILTERS`/`activeFilterCount` live in
  `data/jobs.ts` (the react-refresh rule). `/portal/jobs` uses the identical query (local state
  rather than the URL). **Behaviour change**: M38's "applied-to roles sort last" is gone,
  because server-side paging can't reorder by per-user state.

**M40 — "Hiring manager" dropped from jobs; role-based permissions in `/admin` (2026-09-27).**
Requested directly. Backend half: doc 2's M26. Verified: `npm run build` clean, `eslint` clean on
changed files (the 3 remaining warnings are pre-existing `react-hooks/incompatible-library` ones
in untouched files), API e2e 119/119. **Not opened in a browser.** Try it with the seeded
`yu.yu@careerhub.io` (INTERVIEWER) against `ei.phyu@` (ADMIN) and `nay.lin@` (HIRING_MANAGER).

- **Hiring manager is gone** from the job form (the field and its roster lookup),
  `jobFormSchema`, the `Job`/`NewJobInput` types, the grid column, the summary sheet, and grid
  search. The *role* "Hiring manager" still exists; only the per-job field went.
- **`lib/permissions.ts`** (new) is the FE mirror of the API's `HIRING_WRITE_ROLES` (ADMIN,
  RECRUITER, HIRING_MANAGER). `usePermissions()` returns `canWriteHiring`, `isAdmin`, and
  `canSeeNav(roles)`. **It's UX only**, never the enforcement. A platform operator viewing
  `/admin` sees everything but writes nothing.
- **Sidebar scoping**: `NavItem.roles`. Matching, Offers, Onboarding, Analytics, Settings, and
  HRIS are `HIRING_WRITE_ROLES`-only, so an INTERVIEWER sees Dashboard, Job Management,
  Candidate Pipeline, and Interviews. `visibleNav()` drops empty groups. **`AdminLayout`
  redirects** to `/admin` on a direct visit to a hidden module, or to a `/new` / `/jobs/:id/edit`
  route without write access.
- **Write controls hidden for read-only roles**: the column/kanban factories' write handlers
  (`onEdit`/`onDuplicate`/`onCloseJob`, `onAdvanceStage`/`onScheduleInterview`/`onReject`,
  `onReschedule`/`onCancelInterview`) are now **optional**. A menu item renders only when its
  handler is passed, and pages pass them only when `canWriteHiring`. New job, Add candidate,
  Schedule interview, and Bulk actions are hidden. The Dashboard drops the Offers tile and the
  Analytics link for roles that can't open them.
- **Settings for RECRUITER/HIRING_MANAGER**: Company profile, Team, and Pipeline stages render
  inside a `<fieldset disabled>` with an "Only admins can change this section" note. The API
  was already ADMIN-only there; before this pass the FE showed live controls that just 403'd.
  Integrations stays usable (its retry is a hire write). The role legend
  (`ROLE_PERMISSIONS`) was rewritten to describe what's actually enforced.
- **Not done / worth knowing**: "things related to them" was implemented as equal write
  access for ADMIN/RECRUITER/HIRING_MANAGER on every hiring resource. There's **no
  per-record ownership** (e.g. a hiring manager editing only their own jobs). An INTERVIEWER
  still reads *every* interview and candidate in the company, not just rounds they're on the
  panel for (`Interview.panel` is a free-text name list, not a `User` relation, so "mine"
  can't be derived reliably yet). Scorecard submission by interviewers isn't a feature yet.

**M41 — Job field length limits, and a job card that survives hostile input (2026-09-27).**
Reported from UAT: a tester posted a job whose title was ~500 unbroken `T` characters and the
public board's card layout ran off the page sideways. Backend half: doc 2's M27. Verified:
`npm run build` clean; the API rejects the exact tester payload with
`title must be shorter than or equal to 120 characters` while a normal job still saves (201).
**Not opened in a browser.**

- **The card was the real layout bug.** `components/job-card.tsx` had no wrapping or overflow
  control on any user-controlled string. A single unbroken token can't wrap, so it pushed the
  card — and the whole grid row — wider than the viewport. Both layouts now carry
  `break-words` on the title (the tall card also clamps it to two lines, so one long posting
  can't shove the card's own controls off the bottom), and `truncate` on company name, location
  and tag pills. This is the half that must hold regardless of validation: the rows already in
  the database are not going to re-validate themselves, and `location`/`tags` come from
  free-text fields either way.
- **Length limits, which did not exist at all.** `title` 120, `department` 60, `location` 120,
  each tag 40, each requirement 200 — added to `CreateJobDto` *and* `UpdateJobDto`, since an
  edit must not be a way around them. `jobFormSchema` mirrors the same five numbers and exports
  them, so a recruiter gets an inline message as they type instead of a 400 on save. The
  existing `@ArrayMaxSize(20)` on tags/requirements was already there and is unchanged.
- **Not done / worth knowing**: the XSS-titled row the same tester created
  (`XSS <img src=x onerror=alert(1)>`) renders as literal text — React escapes it, and that is
  the correct result, so no sanitising was added. Markup is *not* rejected at the DTO either:
  a title is free text and a legitimate one can contain `<` or `&`. The junk rows from the UAT
  run (`Dup Check …`, `Delete Me …`, the XSS one, department `ttt`) are **still live on the
  public board** and need clearing separately — validation is not retroactive. Other resources
  (`Candidate`, `Interview`, `Offer`, `Company`) still have **no** max-length bounds on their
  own free-text fields; only `Job` was covered here.


**M42 — Backend field bounds; no FE change beyond M41's card (2026-09-28).**
Backend-only pass, documented here because the FE is the half that *displays* whatever gets
through. Detail: doc 2's M28. In short, 27 of 34 DTOs had no `MaxLength`, including the three
endpoints reachable without auth — a 20,000-character name on `POST /auth/register` was accepted
before this. All of them are bounded now, with the numbers in one shared
`api/src/common/field-limits.ts`.

- **Nothing in `web/` changed.** `jobFormSchema`'s five job limits (M41) still mirror the API by
  hand; the other newly-bounded fields have **no matching client-side message yet**, so a
  candidate typing a 200-character headline, or a recruiter typing an over-long candidate name,
  sees a `400` from the server rather than an inline error as they type. Worth closing for the
  fields a person actually types into: the seeker Profile page, Add candidate, Schedule
  interview, New offer.
- **The card fix from M41 is what protects the existing rows.** Validation is not retroactive —
  the UAT junk (`Dup Check …`, `Delete Me …`, the XSS title, department `ttt`) is still live on
  the public board and still needs clearing.

**M43 — Salary + deadline on job postings, skills, scorecards, candidate notes (2026-09-28).**
Backend half: doc 2's M29. Verified: `tsc -b && vite build` clean throughout. **Not opened in a
browser** — worth a pass with `yu.yu@careerhub.io` (INTERVIEWER), who now has something to do.

- **Job form** gains Salary from / Salary to / Currency / Applications close. Salary is optional
  on purpose: plenty of postings here quote nothing, and forcing a number produces invented ones.
  `jobFormSchema` maps an empty number input to `null` rather than `NaN`, and a cross-field
  `.refine` mirrors `JobsService.assertSalaryRange` (the real enforcement).
- **`formatSalary`** renders a band, a floor ("From 800,000 MMK"), a ceiling, or nothing — one
  formatter per module so the grid, the sheet and the public card can't disagree. `formatClosing`
  does the same for "Closes in 5 days" / "Closes today" / "Closed". `JobCardData` gained
  `salaryLabel`/`closingLabel`, both pre-formatted by the caller and **hidden when null** —
  printing "Salary not specified" reads worse than saying nothing.
- **Skills**: a comma-separated field on the seeker's Profile page (same shape the job form's
  `tags` uses), shown as pills in the recruiter's candidate drawer. `matching.ts`'s
  `inferredSkills()` now prefers a candidate's real skills and only falls back to the applied
  job's tags for rows predating the field — the weakness flagged when Hybrid Matching was first
  reviewed.
- **`InterviewScorecards`** (new) sits at the bottom of the interview summary sheet: other
  people's verdicts listed, then your own form, pre-filled from your existing card so "Update"
  reads as an edit rather than a silent replace. 1–5 stars, a four-way recommendation, notes,
  and Withdraw for your own.
- **`CandidateNotes`** (new) closes the candidate drawer: a composer with a live character count,
  then the thread newest-first, with Delete only on your own.
- **Not done**: no stage history, so the drawer still has no true activity timeline — it shows
  application date, interviews, offers and notes, which is what exists. Salary is displayed but
  is not yet a filter or sort on the public board.

**M44 — Per-job pipeline, and stage movement that isn't a one-way chain (2026-09-28).**
Requested after a review of why the pipeline "wouldn't survive real use". Backend half: doc 2's
M30. Verified: 13 probes against locally-registered copies of the reviewer's own accounts
(`support@godplan.com` employer, `ahnay.cloud@gmail.com` seeker), `tsc -b && vite build` clean,
API e2e 119/119, lint clean. **Not opened in a browser.**

- **`/admin/jobs/:jobId/pipeline`** (new `JobPipelinePage`) is one requisition's own board. The
  company-wide board at `/admin/candidates` mixes every open role into one set of six columns,
  which stops being workable past a handful of requisitions — a recruiter works *a job*. Same
  board component, same handlers, same cards; scoped **server-side** by `?jobId=`, not filtered
  in the browser, so the columns only ever hold that job's applicants.
- **The count is now the door.** The Candidates cell in the jobs grid and the "Candidates in
  pipeline" row in the summary sheet were dead text; both link into the job's board. The grid
  cell stops row-click propagation so it opens the pipeline rather than the summary sheet.
- **Movement is unconstrained**: drag a card to any column, or "Move to →" on its menu. Real
  screening goes backwards (a technical screen that raises doubts) and skips (a strong referral
  straight to Interview), and `Advance stage` could express neither. It stays, since one click
  is the common case, but it is no longer the only path. **The API always allowed any stage** —
  this was an FE-only restriction in `STAGE_PROGRESSION`.
- **Drag-and-drop is HTML5**, no library: one card, one drop target, no reordering within a
  column, so a dependency would buy nothing. The drop column highlights; the dragged card fades.
  `onMoveToStage` is optional and gated on `canWriteHiring`, so a read-only role gets no drag
  affordance and no "Move to" — same gate as every other write handler.
- **Not done**: no stage history, so still no time-in-stage or ageing (the single most
  actionable number on a real board); rejection still captures no reason; "Bulk actions" is
  still inert; and one person applying to three jobs is still three unrelated rows.

**M45 — Stage stepper, destinations named, toast + Undo (2026-09-28).**
Requested after "advance stage က သိပ်မသိသာဘူး". Three separate failures behind that, all
confirmed in the code first: the menu item said `Advance stage` without naming where; **nothing
in the app confirmed a write** (no toast system existed at all); and in the grid — filtered by a
stage tab — the row *vanishes* the moment it moves, which reads as "deleted" or "nothing
happened". Frontend-only; no API change. Verified: `tsc -b && vite build` clean, lint back to the
3 pre-existing `react-refresh/only-export-components` errors in untouched shadcn files, prod
bundle carries every new string, API e2e 119/119. **Not opened in a browser** — the stepper and
the toast are both things to actually look at.

- **`StageStepper`** (new) in two sizes. `full` — a numbered rail with a label under each step,
  ticks behind the current position, and **every step is a button when `onMove` is given**, so
  clicking a stage *is* the move (backwards included). `compact` — the bare rail plus the stage
  name, which replaced the lone `StageBadge` in the grid's Stage column: a badge says where
  someone is but not how far along that is, which is the question a recruiter scanning is
  actually asking. `Rejected` never sits on the rail (it is a branch, not the last rung) and
  instead renders its own line with a **"Reopen at Applied"** action.
- **`StageBadge` was deleted** — the stepper is its only remaining caller's replacement and
  nothing else used it. `STAGE_TONE` stays; nine other files read it.
- **The menu names its destination**: `Move to Interview` rather than `Advance stage`, in both
  the grid and the kanban card. It falls back to the old wording only at a terminal stage, where
  there is no destination to name.
- **`sonner` added** (the app had no toast host) and mounted once in `main.tsx`.
  `useMoveToStage` now raises `"<name> moved to <stage>" · From <stage>` with an **Undo** action
  that patches the stage back, and an error toast on failure. Undo matters here: a stage move had
  no confirmation step and no way back short of finding the row again under a different tab.
- **`interview-scorecards.tsx`** pre-fill moved out of a `useEffect` that set state
  synchronously (a lint error this session introduced) into a render-time adjustment keyed on the
  scorecard id — React's own guidance, and it avoids a second render pass.
- **Not done**: the drawer's stepper is the only place a move is undoable *and* visible at once;
  the kanban still relies on the card physically moving. No stage history behind the rail, so the
  ticks show progress but not *when* each step happened.

**M46 — Screening questions on jobs; Apply opens a dialog (CV choice + questions) (2026-09-29).**
Requested as "LinkedIn-style questions when you apply" — years of experience, expected salary —
plus a choice between the profile CV and a new one. Backend half: doc 2's M31. Verified:
`tsc -b && vite build` clean, eslint clean on every changed file, API e2e **131/131** (12 new),
and a live curl round trip against the dev API (create job with questions → missing-answer 400 →
valid apply → recruiter profile route), rows deleted afterwards. **Not opened in a browser** —
the dialog and the question builder are both things to look at.

- **Job form → "Screening questions"** (`screening-questions-input.tsx`, new; wired into the
  shared `JobForm`, so `/admin/jobs/new` and edit both get it). Each question is a small card:
  prompt, answer type (`Short text` / `Number` / `Yes / No` / `Multiple choice`), a Required
  switch, and an option list for multiple choice (two blank options are seeded the first time a
  question switches to it). Four one-click suggestions — years of experience, expected salary,
  notice period, work authorisation — add ordinary editable questions and hide once used. Cap of
  10, mirrored from the API.
- **`jobFormSchema.questions`** drops blank/duplicate options and strips options from any
  non-choice question on the way out, so flipping a question's type back and forth never sends
  stray options; a choice question needs two distinct options. `jobToFormInput` copies questions
  field by field — a loaded question carries `id`/`order`/`jobId`, which the API's
  `forbidNonWhitelisted` DTO would reject on save.
- **Types live in `features/admin/jobs/api.ts`**: `SCREENING_QUESTION_TYPES` (zero-translation
  — `TEXT`/`NUMBER`/`YES_NO`/`CHOICE` go over the wire as-is), display labels, `JobQuestion`,
  `JobQuestionInput`, `ScreeningAnswer`. `PublicJob` gained `questions`; the portal's
  `fromWireJob` defaults it to `[]` because `PortalService.jobSummary` doesn't send it.
- **`/jobs/:jobId` → Apply now opens `ApplyDialog`** (`features/marketing/components/`,
  new) instead of firing the `POST`. Step 1: *Use my profile CV* (named) or *Upload a new CV for
  this job* — when the profile has no CV the first option reads *Apply without a CV*, since
  uploads 503 in dev (no R2) and a hard CV requirement would make applying impossible locally.
  Step 2, only if the job has questions: Yes/No and multiple choice as radio lists, Number as a
  numeric input, Short text as a textarea; required/number checks mirror the API's so errors
  land on the question. No questions → step 1 submits directly. The new CV is uploaded **on
  submit, not on pick**, so backing out never orphans a file; state survives closing the dialog.
- **`components/ui/dialog.tsx`** (new) — the app only had `AlertDialog`. Standard shadcn
  `Dialog` on `radix-ui`, same `cn` import and animation classes as its sibling.
- **Dialog layout fix (same day, from a user screenshot):** the first version scrolled
  sideways and cut off `Next`. Cause: a `<fieldset>` defaults to `min-width: min-content`, so
  the one `truncate`d line widened the whole dialog. Fixed with `min-w-0` on both fieldsets and
  wrapping (not truncating) the option detail. The dialog is also wider now (`sm:max-w-xl`) and
  split into three rows: header, a body that is the **only** scrolling part, and a bordered
  footer that stays put, so the buttons are always reachable however many questions a job has.
  **Worth remembering for any future form in a dialog.**
- **Seeker API**: `useApplyToJob` now takes `{ jobId, resume?, answers }`. The R2 PUT half of
  `useUploadResume` was split out as `uploadResumeFile()` so the dialog can upload without
  touching the profile; the profile page's copy now says the profile CV is the default, not the
  only one.
- **Candidate drawer** shows **Screening answers** (prompt as asked at apply time, numbers
  grouped) and prefers the CV *sent with this application* over the profile's current one,
  labelled as such. `useApplicationResume` shares `useCandidateProfile`'s query key via
  `select`, so it's still one request.
- **Not done**: no answer-based filtering or auto-reject ("< 2 years → reject") — answers are
  shown, not acted on. The grid/kanban don't surface answers; only the drawer does. A CV
  uploaded for an application whose apply then fails is left in R2. The candidate can't see
  their own answers on `/portal/applications/:id` yet (the API returns them).


**M47 — Job preferences moved onto Profile; position + expected salary (2026-09-29).**
Requested straight after M46: hide `/portal/preferences`, put its sections on
`/portal/profile`, and add *position* and *expected salary* to the profile. Backend half: doc 2's
M32. Verified: `tsc -b && vite build` clean, eslint clean on every changed file, API e2e
**132/132**. **Not opened in a browser.**

- **`preferences-page.tsx` → `components/job-preferences-section.tsx`** (`git mv`, so history
  follows). Same form and sticky save bar, rendered as a `#preferences` section at the bottom of
  the profile page instead of its own page. It still saves on its own
  (`PATCH /portal/preferences`) — separate from "About you" (`PATCH /portal/profile`) — because
  they are different resources with different save semantics, and merging the two forms would
  have meant one save button writing two endpoints.
- **`/portal/preferences` is now a `<Navigate replace>` to `/portal/profile#preferences`**, so
  old links and bookmarks land on the section. The account menu's "Job preferences" item and
  `RecommendedJobs`' two "Edit/Set preferences" links point there directly. The profile page's
  existing hash-scroll effect (built for `#resume`) handles `#preferences` too.
- **"About you" gains Position** (free text, optional) **and Expected salary** (whole number +
  currency select, optional, monthly). Both are strings in the form and sent as `null` when
  blank, so clearing them really clears them.
- **Candidate drawer** shows both under "Profile & résumé" (`1,500,000 MMK / month`).
- **Not done**: expected salary isn't compared against a job's advertised range anywhere (an
  obvious match signal), and it isn't snapshotted onto the application the way skills and the CV
  are, so the drawer shows the candidate's *current* figure.

**M48 — AI-matched job recommendations, with a "% match" look on both job boards (2026-09-29).**
Requested: on `/jobs` and `/portal/jobs`, show a signed-in candidate the jobs that fit their
position and preferences first, make those cards feel like a match, and use AI so that a
recruiter's "Senior Frontend Developer" still matches a candidate's "frontend develper". Visitors
who aren't signed in see the board exactly as before. Backend half: doc 2's M33. Verified:
`tsc -b && vite build` clean, eslint clean, API e2e **133/133**, live checks against the real
Gemini model (below). **Not opened in a browser.**

- **"Recommended for you" stays at the top of both pages** (3 on `/jobs`, 6 on the portal) and
  now carries the match: a `92%` pill, a violet→fuchsia bar showing how much of what the
  candidate asked for the job meets, a violet ring, and the reasons (`Role: frontend develper`,
  `Similar to …`, `Remote`, …). A subtitle says "Matched by AI …" when Gemini judged it
  (`matchedBy: 'ai'`), plainer wording when the API used its local fallback.
- **The main lists badge the same jobs.** `JobCard` gained an optional `match` prop — ring, a
  "✨ 92% match" pill, reason chips — in both the `card` and `row` layouts. `useJobMatches` turns
  the recommendations into an id → match map; `/jobs` passes it only when `isCandidate`, so a
  visitor's map is empty and every card renders as before. The portal also badges saved jobs.
- **One request feeds both.** `useRecommendedJobs` always fetches the API's maximum (20) under
  one key; the strip slices, the lists look up. `staleTime` 5 minutes, since the first call can
  wait ~2 s on the AI. Saving the profile now invalidates recommendations (position feeds them).
- **Not done**: the main list's *order* is still the server's (newest/oldest) — matches are
  highlighted, not moved, because the list is paginated server-side and re-sorting one page
  would be misleading. A "Best match" sort would need the public list endpoint to know the
  viewer. Only the top 20 matches get badges.

**M49 — One job board for `/jobs` and `/portal/jobs`; tabs; a neutral, professional card (2026-09-29).**
Three requests in a row: make `/portal/jobs` look like `/jobs`; split "Recommended for you" into
its own paginated tab because the strip wouldn't scale; and drop the colourful cards system-wide
for something professional — single column, taller, requirements one per line. Backend half:
doc 2's M34. Verified: `tsc -b && vite build` clean, eslint clean, API e2e 133/133. **Not
opened in a browser.**

- **`features/marketing/components/job-board.tsx`** (new) is the whole board — search hero,
  filters, sort, server-side paging, URL state — lifted out of `PublicJobsPage`.
  `PublicJobsPage` and `SeekerJobsPage` are now one line each (`variant="public" | "portal"`;
  the portal variant rounds the hero and titles it "Jobs"). The two pages had drifted into two
  different layouts (a 2-column grid vs rows); they can't now.
- **Tabs (signed-in candidates only; visitors see no tabs, no badges):** *All jobs* ·
  *✨ Recommended for you (N)* · on the portal *Saved (N)*, with counts, kept in `?tab=` with
  their own page params (`page`, `rpage`, `spage`). A candidate with matches **lands on
  Recommended** unless the URL says otherwise; the board shows a skeleton until that's known
  rather than flashing the wrong tab. Searching or filtering switches to All.
- **Recommended is paged server-side** (10 per page, "best first"). *All jobs* still badges
  matching cards using the light `matches` index that comes with page 1, so there's no extra
  request. `RecommendedJobs` (the strip) is deleted. Saved is paged in the browser; the list is
  small.
- **`GRADIENT_TONES` is now a single neutral tone** (card surface, hairline border, muted
  pills, foreground accent). One edit repainted every consumer: category tiles, how-it-works,
  the employers page, the job detail header. The accent circles lost their hardcoded
  `text-white`, which would have been invisible on the dark-mode accent.
- **`JobCard` rewritten.** `row` (the boards): a single-column card with company mark, title
  (a link), company · posted, a meta line (location, salary, closing date with icons), neutral
  tags, then **Requirements as a bulleted list, one per line** (first 4, "+N more"), and View
  details. A match adds only a quiet "✨ 92% match" badge and a reasons line. Violet is the only
  colour on the card, and it means "this fits you". A violet left edge was tried and removed at
  the user's request ("too AI-looking").
- **Surface (same day, follow-up):** cards and tiles are **off-white** (`neutral-50`,
  `neutral-200` hairline, no shadow; dark mode keeps `card`), with white company mark, tags and
  bookmark sitting on top. **No hover effects**: the card border change and the category/
  employers tiles' lift-on-hover are gone. The title and buttons are the click targets. `card` (the home page
  grid, portal overview) got the same neutral treatment with two requirements. `toneIndex`
  stays optional for old call sites.
- **Not done**: "Best match" as a sort order in *All jobs* (would need `/public/jobs` to know
  the viewer); the portal overview page still has its own small job grid, not the board.

### Next

- **The module-by-module plan (Job → Candidate → Interviews → Offers → Onboarding, M14–M19),
  Settings → Team and roles (M20), its accept-invite/mail flow (M21), password reset (M22), the
  HRIS Integration screen's retry action (M23), Analytics (M24), Company profile / the rest of
  `Company` (M25), Pipeline stages (M26), and the public job board (M28) are all done.** Every
  entity in this doc's §4 data model sketch, the staff roster, the full account-recovery loop, the
  tenant record itself, and the public-facing job listing flow all have a real backend.
  **Settings' Templates section is gone, not deferred (M27)** — removed outright once it turned
  out nothing in the app actually reads a template.
- **The public job board has a real detail page (M29), and the seeker portal is fully real now
  too (M30)** — apply, save, interview self-scheduling, and offer response are all real,
  backend-validated writes. **`Hire` now links to `Offer`/`Candidate` for real too (M31), and
  the seeker profile page is real (M32)** — résumé upload included, via Cloudflare R2. Nothing
  anywhere in the app reads from a hardcoded mock array or object anymore.
- **The `scheduledAt` timezone gap from M17 is fixed for the forms (M37)** — the FE now sends
  real instants. **Still open, one leftover**: the Dashboard's Upcoming-interviews panel and
  `dashboard.ts` bucketing still `parseLocal()` a UTC instant, so they show UTC wall-clock time
  (see M37's last bullet; a three-call-site fix). Emails render times in explicit UTC (doc 2's
  M23), which is honest but not the candidate's local time; there's no per-company or
  per-candidate timezone anywhere yet.
- **Deployment exists now (M35, doc 2's M22)** — Docker images for both repos, CI publishing to
  Docker Hub, and a server compose file (target domain `careerhub.nexifylab.net`). Nobody has
  verified from this checkout that the published images or the server stack actually run.
- **Seeker notifications are real (M36, doc 2's M23)**; staff-side notifications ("Remind
  panel", onboarding document requests) are still inert `TODO(api)` markers.
- **Browser pass owed for M35–M38 too**: the notification bell, the location combobox, the new
  seeker Jobs filters, and the fixed interview cancel/reschedule have all been verified by
  build/lint/e2e only.
- **M4 — Auth + route guards is done (M13).** Session, real login/signup, and redirects at
  the three protected branch roots (`/portal`, `/admin`, `/platform`) all exist now, and every
  `TODO(auth)` on the three auth pages is gone. What's left isn't FE route-guard work anymore:
  the sidebar switcher `AdminLayout` uses is still the mechanism for picking `companyId` (now
  seeded from the session, not replaced by it), and *enforcing* "a session can only touch its
  own company's data" is a backend concern (resource endpoints checking `req.user.companyId`
  server-side) — see `context/02_backend_architecture.md`'s "Next" section.
- **Settings invite/template editing is done (M12).** That closes the last pure-UI-flow item
  this section was tracking — the only two admin flows still not started are both explicitly
  backend-dependent (below), so the agreed next phase is backend/API build-out, not another
  mock-data pass.
- Still not started, both explicitly deferred to backend time (not next steps without
  re-confirming): the field-mapping editor + OAuth/API-key flows on HRIS Integration — OAuth
  specifically needs a real server-side token exchange to be more than a fake "connected"
  button — and linking `/admin/jobs/new` postings to the public job board (see above).
  M12 also flagged, but did not pick up, finishing Team's/Templates' remaining row actions
  (`Resend invite`/`Deactivate`, `Duplicate`/`Archive`, `New template`) — those weren't part of
  the ask, not blocked on anything technical, so they're a candidate for a quick follow-up pass
  rather than a phase-gated item.
- **Owed:** every admin screen since M3d (Analytics, Settings, HRIS Integration, Dashboard),
  the marketing site (M5a–M5c), the seeker portal (M5d), and the M6–M9 work have only ever been
  verified with `npm run build` (plus `eslint`, and standalone `tsx` scripts for the scoring/
  scoping/mutator logic) — none has been opened in an actual browser. That is one visual pass
  across the whole app, not one per screen. M13's real login/session flow was the same story
  when it shipped — verified with `curl` against real CORS/cookie behavior, no browser
  click-through (no browser tooling has been available in any session on this project). **M14
  is the first exception**: the user manually tested `/admin` in a real browser after login and
  caught a real bug (`apiFetch` never attaching the access token — see M14) that no automated
  check surfaced, since e2e specs set the header explicitly per-request the way the FE now
  should but wasn't. Worth remembering going forward: this class of bug (a correctly-rejecting
  backend guard plus a FE that silently isn't sending what it needs to) only shows up in an
  actual authenticated request against the real app, not in a build/lint/e2e pass — manual
  browser testing caught something the whole rest of this project's verification bar couldn't.
  **M30 is a second exception, from a screenshot rather than a click-through**: the user sent a
  screenshot of `NewInterviewPage`'s new "Propose times" row with the date picker stretched full
  width, squeezing the time picker and remove button to the edge — a real CSS layout bug (a
  hardcoded `w-full` on `DatePicker`'s button, unconstrained in a new flex row with no existing
  pattern to copy) that a build/lint/e2e pass has no way to catch. No browser tooling was
  available to reproduce it directly (installing Playwright's browser binaries for one screenshot
  was judged more invasive than this warranted); fixed by reasoning through the Tailwind flexbox
  mechanics and cross-checking against how `DatePicker`/`TimePicker` are used everywhere else in
  this codebase, not by re-rendering it. **M31/M32 are back to the un-exceptional case** — no
  browser tooling was available in this session either, so both were verified via
  build/lint/e2e/curl only. The new seeker profile page in particular (a rewritten form, a new
  editable `useFieldArray` links list, and a file-upload button) is a real gap worth a browser
  pass before trusting it further — say so explicitly rather than claiming a visual check that
  didn't happen.

### Open questions

- **Superseded (see M6, M7):** an earlier session-local decision said there was no `Company`
  entity and none was planned, with `/admin` single-tenant by design. That's reversed —
  `Company` now exists (`settings/data/companies.ts`) and `/admin` is scoped by it — as of M19,
  for every entity (`Job`, `Candidate`, `Interview`, `Offer`, `Hire`). Two things this note
  originally flagged as still-lead-gen-only are both resolved by now, just at different times:
  "Post a job" has linked to `/signup/employer` (a real `Company`-creating flow), not
  `/admin/jobs/new`, since M11 — and **the `/employers` demo-request form is real too as of
  M34** (see below), a lead a `PLATFORM_OPERATOR` can actually see and act on now, not a
  dead-end local-state flip.
- **Superseded:** backend work has started — see `context/02_backend_architecture.md`.
  NestJS + Prisma/Postgres, auth foundation (register/login/refresh/logout across the 3
  principal types this FE already implies — candidate/staff/platform-operator) is built and
  verified, and **the FE is now wired to it (M13)** — real sessions, real route guards, every
  auth-page `TODO(auth)` gone. **Every entity — `Job`, `Candidate`, `Interview`, `Offer`, and
  `Hire` — is now a real resource (M14, M16, M17, M18, M19)** — real CRUD endpoints, every FE
  consumer rewired off the mock. **Analytics reads real data too now (M24)** — computed
  client-side from those same real entities, closing what used to be the last "own separate mock
  dataset" screen (see the note replacing the old open question a few lines below).
- Which HRIS to integrate first (Workday / BambooHR / Gusto). The integration screen ships
  with BambooHR as the connected placeholder; changing it is a one-line edit in
  `settings/data/connectors.ts`.
- Whether the ATS kanban is a toggle on the same route or a separate route.
- Whether settings sections should be deep-linkable (`?section=team`) — worth it once a
  save can fail and the user needs to be returned to the panel that failed.
- **Superseded (see M24):** Analytics used to keep its own mock dataset, disagreeing with the
  Dashboard's numbers by construction. It now computes from the same real `Candidate`/`Offer`/
  `Hire` data Dashboard and every other admin screen read already, so the two can no longer
  structurally disagree — though see M24's own note on why its funnel/time-in-stage/time-to-hire
  numbers are honest *derivations* (current-state snapshots), not historical cohort tracking.
- The mock data is anchored to September 2026. As real time passes it, the dashboard's
  "upcoming" panels and "today" counts will quietly empty out — that's the mocks going
  stale, not a bug. Worth knowing before demoing this without a fresh `npm run dev`.
  Analytics' seeded `createdAt` spread (doc 2's M12) is anchored the same way — its "Last 6/12
  months" windows will quietly drift away from where the seeded history actually sits as real
  time passes, same caveat, not a new one.
- **Resolved (see M30, doc 2's M16):** whether the seeker portal should ever join the admin ATS
  data once a backend exists. It now does — real `Candidate.jobId`/`userId` link a self-applied
  candidate to their own `Job`/`User` rows, and `Interview.candidateId`/`Offer.candidateId` link
  a scheduled round or a sent offer back to that same `Candidate`. **`Hire` joined the same
  pattern in M31** (`offerId`/`candidateId`, doc 2's M17). Still not a *full* join, though:
  `Interview`/`Offer`/`Hire` still carry their own denormalized `candidateName`/`role`/
  `department` strings alongside the real links, everywhere outside the specific relations these
  passes needed — retrofitting the rest is a much larger pass, not started, not asked for.
- **Resolved (see M32, doc 2's M18):** the seeker profile page's résumé/phone/location/headline/
  workAuthorization/links fields, previously flagged as "a separate, not-yet-scoped design
  question." Resolved directly with the user (`AskUserQuestion`): the fields live on `User`
  (not a separate table), and résumé upload is a real file upload to Cloudflare R2, not a
  metadata-only placeholder. Not resolved by this pass: surfacing a candidate's résumé anywhere
  on the admin/recruiter side — the Candidate grid/drawer still has no résumé column or link.

**M50 — Sign-in is case-insensitive; account input is trimmed (2026-09-30).**
Backend-only; see doc 2's M50 for the reasoning and the rejected alternative. No FE change
was needed — the login form already sends what was typed, and the API now normalises it.

**M51 — Résumé uploads are restricted by type and size (2026-09-30).**
API half: doc 2's M51. `resumeFileProblem(file)` in `features/seeker/data/api.ts` is the
client-side mirror of the API's new check, in the same shape as the existing
`avatarFileProblem`: `.pdf`/`.doc`/`.docx`, 5 MB. It runs in three places — inside
`uploadResumeFile` (so nothing can skip it), in the profile page's `ResumeCard` on file pick,
and in the apply dialog's `cvProblem`, so a wrong file is named on the CV step rather than
after the screening questions are answered.

**The content type is derived from the extension, not read off `file.type`.** Browsers report
Word documents inconsistently and sometimes hand back an empty string, but the API signs the
declared type into the R2 URL, so the value sent here and the `Content-Type` header on the
PUT have to match exactly or R2 rejects the upload. `RESUME_CONTENT_TYPE` maps the three
extensions to the three types and both call sites use it.

`ResumeCard`'s error handler also surfaced only `ApiError` messages, so a thrown validation
message would have been replaced by the generic "Couldn't upload your résumé." It now shows
any `Error`'s message. The `accept=".pdf,.doc,.docx"` attributes on both inputs were already
correct — they were a hint, never enforcement; that is what changed.

**Verified:** `npm run build` clean (`tsc -b` + vite). Lint unchanged at 3 pre-existing
errors and 3 warnings, all in `ui/badge`, `ui/button`, `ui/tabs` and three admin forms —
none in files this touched.

**M52 — Email verification on signup (2026-09-30).**
API half: doc 2's M52, which explains why no such mail was ever sent (the feature did not
exist; it was not a Resend misconfiguration).

`SessionUser` gains `emailVerified`, so every screen reading `useAuth()` knows. Two new
context methods: `verifyEmail(token)` and `resendVerification()`.

`/verify-email` (`features/auth/verify-email-page.tsx`) is new. Unlike `/reset-password` and
`/accept-invite` there is no form — the token in the URL is the whole submission — so it
verifies on mount and reports the outcome. Two decisions worth keeping:

- **It does not redirect on success.** Someone who opened the link on their phone, or in a
  second browser, should not be dropped into a portal they did not ask for. There is a button
  when they want it.
- **A `useRef` guard around the effect.** React 18 mounts effects twice in development, and
  verification is single-use — the second call would 401 against the token the first one just
  consumed and report failure for a link that actually worked.

`VerifyEmailBanner` sits in `SeekerLayout` above `<Outlet />` and returns null once verified,
so it needs no conditional mounting. It names what is actually blocked — applying — rather
than implying the account is frozen, because everything else still works.

The apply dialog states the same thing at the top and disables Submit when
`user && !user.emailVerified`. Stated up front, not after the screening questions are
answered: the API returns 403 and discovering that at the end would waste the whole form.
`user` is null on the public board before sign-in, where the apply button routes to login
first, so an unknown verification state is not the dialog's problem.

**Verified:** `npm run build` clean. Lint unchanged at the same 3 pre-existing errors and 3
warnings, none in files this touched. Not yet exercised in a browser — that needs the
verified sender domain to be live.

**M53 — Stage history, time-in-stage, and rejection reasons (2026-09-30).**
API half: doc 2's M53.

Three surfaces, one new idea: how long has this candidate been where they are.

- **Grid** gets an "In stage" column beside "Last activity". They answer different questions —
  last activity is when anything changed, in-stage is how long they have been stuck — and
  the second is what decides who to pick up next.
- **Kanban cards** swap the last-activity date for the same number. On a board, "12d" is the
  whole point; the date it last changed is not.
- **Drawer** gets a Stage history timeline above Notes: every stage, oldest first, with who
  moved them, how long it took, and the rejection reason when there is one.

`StageAge` reads `Date.now()` **once on mount** via a lazy `useState` initializer. Calling it
in a render body is impure and lint rejects it, but the real reason is that a value drifting
between re-renders would make the same card show different ages for no reason the user did.

`stage-age-format.ts` holds `formatDuration` and the tone thresholds, separate from the
component, because a file that exports both components and constants breaks Fast Refresh.
The tones are thresholds, not a gradient — 7 days amber, 14 days red — and Applied, Hired and
Rejected are exempt: a full Applied inbox is normal and colouring it would make the first
column shout, while the two terminal stages are finished so their age means nothing.

**The reject dialog now requires a reason** and offers an optional note. It was a bare confirm
that stored nothing. State resets **during render** keyed on the candidate id, not in an
effect, so the dialog never paints with the previous candidate's answer — pre-filling there
is the quickest way to end up with a pipeline full of reasons nobody chose.

**Verified:** `npm run build` clean; lint back to the same 3 pre-existing errors and 3
warnings after fixing four of my own (setState-in-effect, impure `Date.now()` in render, and
two Fast Refresh export splits). Not yet exercised in a browser.

**M54 — Bulk stage moves and reassignment (2026-09-30).**
API half: doc 2's M54. The "Bulk actions (n)" button was inert; it now opens a real menu.

**Two layers, deliberately.** Moving a selection to an ordinary stage is one click — it is
reversible and done constantly. Rejecting a batch opens a dialog that names the number and
demands a reason: it is terminal, it is the only action here that reaches candidates by
email, and doing it to forty people by accident should not be one click away.

`getRowId` is already the candidate id, so the selection keys *are* the ids — no lookup back
into the rows. The selection is cleared **only on success**, which is what lets someone retry
after a failure without re-picking forty rows.

The result toast reports the parts that happened ("38 moved · 2 unchanged"), rather than a
flat "Done" — at this size, a recruiter who selected forty and moved thirty-eight needs to be
told, not left to notice. The mutation also invalidates `candidate-stage-history`, since
every move wrote an entry and any open timeline is now stale.

**Verified:** `npm run build` clean; lint unchanged at the 3 pre-existing errors and 3
warnings. Not yet exercised in a browser.

**M55 — Analytics reads real history (2026-09-30).**
API half: doc 2's M55.

**Three metrics moved out of the browser and into the API**, and the dead code came out with
them. `data/analytics.ts` used to compute the funnel, time-in-stage and time-to-hire from the
candidate list; all three were approximations forced by there being no transition log, and its
header comment said so honestly. That comment is now rewritten and `computeFunnel` /
`computeTimeInStage` are deleted rather than left sitting unused next to the real thing.
What stays in the browser is what is genuinely derivable from lists the page already has:
hires over time, hires by source, and the KPI tiles.

The `FunnelChart` and `TimeInStageChart` components are **unchanged** — the visual encoding
was already right, only the numbers behind it were wrong, so the page maps the API response
into the existing prop shapes. The `timeToHire` KPI tile keeps its shape and delta from
`computeAnalyticsSlice` and has its value overridden with the real median, plus a
"n hires" sublabel: a median over two hires is not a metric and should not look like one.

Two new panels, neither of them a chart:

- **Stalled candidates** — no stage change in 14+ days, by stage. A worklist, not a
  visualisation: it answers "who do I pick up on Monday", and a bar chart of it would look
  like something to admire rather than something to clear.
- **Why candidates were rejected** — counts and shares, most common first. This panel is the
  reason the reason field is an enum rather than free text; it cannot exist over free text.

**Verified:** `npm run build` clean; lint unchanged at the 3 pre-existing errors and 3
warnings. Not yet exercised in a browser.

**M56 — Employer approval, plan limits, rate limiting (2026-09-30).**
API half: doc 2's M56, which also records a test-config bug this uncovered.

`COMPANY_STATUSES` gains `Pending` (warning tone). The platform company detail page now offers
**Approve / Suspend / Reactivate** as three distinct actions rather than a single toggle —
approving a pending company and reactivating a suspended one land on the same value but are
different decisions.

**The suspend dialog's copy was false and is rewritten.** It said the team "loses access to
/admin until you reactivate them" and that "job postings stay as they are". Neither was true:
status was never checked anywhere, so suspending did nothing. It now says what actually
happens, with the company's open-posting count in the sentence.

`CompanyStatusBanner` sits in `AdminLayout` and returns null once Active. Like the candidate
verification banner, it names the one thing that is blocked — publishing — because everything
else still works and a banner implying a frozen account sends people to support over a product
that is behaving correctly.

`PlanUsageNote` shows "2 of 3 seats used" on Settings → Team and "2 of 3 open jobs used" on Job
Management, and Invite member is disabled at the limit with the reason in its tooltip. **A
quota discovered only by being refused reads as a bug, not as a plan.** The numbers come from
the API's `usage`, never recomputed here — the server counts unaccepted invitations and
excludes deactivated accounts, and a second implementation of that rule would drift from the
one that actually refuses the invite.

`SectionCard` and `PageHeader` had their `description` widened from `string` to `ReactNode` so
these inline notes can carry their own colour.

**Verified:** `npm run build` clean; lint unchanged at the 3 pre-existing errors and 3
warnings. Not yet exercised in a browser.

**M57 — Password rules, closing dates, job archiving (2026-09-30).**
API half: doc 2's M57.

`lib/password.ts` mirrors the API's rules as a Zod schema, in one place so the two cannot
drift — a client that accepts what the server refuses turns a clear field error into an
unexplained 400 after submit. `PASSWORD_HINT` is shown **under the field before anything is
typed**, not only as an error afterwards: rules you discover by failing them are rules you
resent. Applied to both signups, reset, accept-invite and the portal's change-password. The
login form deliberately keeps its old `min(8)`.

The closing-date input gets `min={today}`, so the picker will not offer the past. The Zod
schema is deliberately **not** given a future-date rule: the API only rejects a date that
*changes* to the past, and a client rule firing on the stored value would make an expired job
impossible to edit.

Jobs get an **Archived** tab, a row action, and a confirm dialog that says what archiving
keeps rather than only what it costs — a confirm that only warns makes people hesitate over
the safe option. `useJobs(companyId, archived)` keys the two lists separately so one never
flashes the other's contents.

`ViewTab.count` is now optional, and while the archive is showing every count is dropped. The
loaded rows are archived ones, so counting them per status would put a wrong number on every
other tab — and `0` on Archived would read as "nothing archived" rather than "not counted".

**Verified:** `npm run build` clean; lint unchanged at the 3 pre-existing errors and 3
warnings.

**M58 — Withdraw, application timeline, CSV export, Active candidates (2026-09-30).**
API half: doc 2's M58.

**The application detail page's own header comment used to say a timeline was impossible** —
"nothing in the backend records one". It does now, so the comment and the page are both
rewritten. The timeline shows stage and date; the reason and the recruiter's name never leave
the API.

**"Withdrawn" is rendered instead of "Rejected"** when `withdrawnAt` is set. They are the
same stage underneath, and telling someone they were turned down when they pulled out is the
kind of small wrongness people remember. Withdrawing is behind a confirm that says it cannot
be undone, and the button is absent once the application is closed either way.

**`lib/csv.ts`, and all six Export buttons now work.** There was no CSV code anywhere in the
app; five grids and Analytics had a button that did nothing. Three decisions:

- It exports `table.getFilteredRowModel()` — **everything the filters and search left, across
  every page**. Not the visible page (too little) and not the whole table (answers a different
  question from the one the user just asked).
- **The BOM is not optional.** Excel on Windows reads a BOM-less CSV as the system codepage,
  which turns every Burmese name into mojibake — and this product's market is Myanmar.
- Columns are chosen for a spreadsheet rather than mirroring the grid, which hides fields
  behind a drawer.

**The Dashboard's "Active candidates" tile is reconciled.** A tester read 8 against 12 in the
list as a wrong count. The number was right — it counts the four non-terminal stages — but
there was nowhere to land that agreed with it. The candidate list gains an **Active** tab, the
tile links to `?stage=Active`, and the caption states the definition ("still in play") instead
of only a sub-count.

`ViewTab` labels skip the per-company stage lookup for `All` and `Active`, which are not
stages.

**Verified:** `npm run build` clean; lint unchanged at the 3 pre-existing errors and 3
warnings. None of this has been exercised in a browser yet.

**M59 — Interview join details (2026-10-01).**
API half: doc 2's M59.

The scheduling form gains **one mode-dependent field**, not two: a video round asks for a
link, an on-site round for an address, a phone round for an optional arrangement. Showing
both at once invites someone to fill in the wrong one. The Zod rule mirrors the API's, so the
form refuses to create an invite that says when but not where.

Shown in three places, because three different people need it at three different moments:
the **candidate's portal** (a "Join the interview" button for a link, the address as text for
on-site, and an explicit "they will call you" for phone — rather than silence, which reads as
a missed email); the **recruiter's interview sheet** (the first question when a round is about
to start is "what's the link", and hunting for the original email is not an answer); and the
calendar invite itself.

**Also fixed here: the previous session's regression.** `DataTable` wrapped its table in
`overflow-hidden`, so a grid wider than its container lost its right-hand columns **with no
scrollbar** — and the actions menu is the last column. Adding an "In stage" column in M53
pushed the candidate grid past that line, which made every row action, the profile drawer and
the CV unreachable. Three changes, each sufficient on its own: the wrapper scrolls instead of
clipping; the stage age moved **into** the Stage cell (same question, one column, 76px back);
and every grid now opens its detail sheet on **row click**, so the actions menu is no longer
the only door. The five-dot stepper does not survive a narrow column and stays in the drawer
and on the kanban card.

**Verified:** `npm run build` clean; lint unchanged. The grid fix was diagnosed against
production — the API was returning everything correctly, including the résumé URL, which is
what pointed at the client.

**M60 — Past interviews leaving the Upcoming list (2026-10-01).**
Web only; no API change.

Reported as "the join details never arrive, and there are too many". Both were one bug.

**Nothing ever moves an interview off `Scheduled`.** That is a recruiter action and nobody
performs it, so the seeker's Upcoming list split purely on status and a round that happened
last week stayed there forever. Upcoming sorts soonest-first, so the stale rounds sat at the
top — and the one interview that *did* have a meeting link was pushed to the bottom of the
list. The feature was working; it was buried.

Diagnosed against production: `/portal/interviews` returned three rounds, two of them dated
before today with null links (booked before the field existed) and one dated 8 Oct carrying
`https://meet.google.com/…`.

- The split now also considers **time**: an interview whose end has passed is Past whatever
  its status says. Past sorts newest-first, since the round just finished is the one being
  thought about, and its rows now show a date — without one, two past rounds for the same
  role were indistinguishable.
- A past round still marked `Scheduled` badges as **"Awaiting update"**. "Scheduled" is wrong
  in a Past list, and "Completed" is a claim this app cannot make; what is true is that the
  candidate is waiting to hear.
- Same fact on the recruiter's grid, but **surfaced rather than hidden**: "Outcome not
  recorded" under the date. Reclassifying it behind their back would lose the work; a round
  that has happened with no outcome is a thing to do, and that grid is the list they work
  from.

**An existing interview had no edit path for its join details** — only reschedule and cancel
— so a round booked before the field existed could never be given a link, and a changed
meeting room could not be recorded. The reschedule sheet now carries the field matching the
round's mode, and sends it only when non-empty so an unshown field cannot blank a stored one.

`useWatch` replaces `watch()` in the scheduling form: with a second watched value, lint
escalated the React Compiler bail-out from a warning to an error. Clock reads are pinned once
per mount, as in `StageAge` — a clock moving between re-renders could shuffle an interview
between the two lists while someone is looking at it.

**Verified:** e2e 166/166 (unchanged — no API change); build clean; lint now **3 errors and 2
warnings**, one fewer than the long-standing baseline, since the `useWatch` switch removed a
pre-existing one.

**M61 — Membership gating in the admin shell (2026-10-02).**
API half: doc 2's M61, which covers the state machine and the enforcement.

`features/admin/membership/` is new: the API hooks, `PlanCard`, and `MembershipSection` with
one screen per state.

**`useMembership()` is the source of truth and is never cached outside React Query** — not in
`localStorage`, not in the JWT. A membership is activated and expired offline, so a stored
copy would either lock out a customer who has just paid or keep one in who has just lapsed.
`staleTime: 0`, so regaining focus re-checks.

**Three gates, one of them real.** The sidebar hides `requiresMembership` items; `AdminLayout`
redirects a direct URL visit to `/admin/settings?section=membership`; the API refuses the
request outright. Only the third is enforcement — the first two decide which screen someone
lands on. The redirect goes to Membership rather than the dashboard because the dashboard is
itself gated and bouncing there would loop.

**The loop that is guarded anyway.** A role that cannot see Settings has nowhere to be sent,
so it gets an inline message instead of a redirect. Only reachable if a non-member company has
non-admin staff — which requires `/users`, which is gated — but an unreachable redirect loop
is still a redirect loop.

**Settings is now deep-linkable** (`?section=…`), which is what lets the gate send someone
straight to Membership. Integrations is removed from the sub-nav; the HRIS Integration module
keeps its own top-level item and its route, membership-gated like the rest. Company profile
is deliberately **not** gated — a company may need to finish its details before anyone will
activate it, and locking that would be a loop with no exit.

Gated sections render `MembershipLocked` rather than a disabled `<fieldset>`: a disabled form
still mounts and still fires its own API calls, every one of which the guard refuses, and a
screen of failed requests is a worse answer than a clear one.

`PlanCard` is a `<label>` around a real radio input — keyboard support, arrow-key movement and
"only one at a time" come from the browser rather than from us. A null price renders "Contact
us", never "Free"; those are very different promises.

`ApiError` now carries `code` and the error body, so `MEMBERSHIP_REQUIRED` and the status can
reach the client that needs to branch on them.

**Verified:** build clean, lint unchanged at 3 errors / 2 warnings (all pre-existing). Not yet
exercised in a browser.

**M62 — Activating a membership from Platform Admin (2026-10-02).**
Web only; no API change.

Reported as "platform admin approved but the employer is still pending". It was, and the
data agreed: `companyStatus: Active`, `membershipStatus: PENDING`.

**A gap in M61, not a bug in it.** The two gates are deliberately separate — approving a
company says it is legitimate, activating a membership says it has paid — but I shipped the
activation as an API with **nothing calling it**. The only button on that page was "Approve
company", so an operator doing the obvious thing got half the job done and no way to finish
it. An endpoint with no caller is not a delivered feature.

`CompanyMembershipCard` sits on the Platform Admin company detail page, directly above the
Actions card where the confusion happened. It shows the status, the requested or active plan,
the dates and the full request history, and offers Activate / Renew / End. The activate
dialog pre-fills the plan the company asked for — sales is usually confirming a choice, not
making one — and takes an optional expiry and a payment reference, which is stored on the
request as the audit note.

The approve dialog's copy now says in so many words that approving does not grant a
membership, and the companies list has a **Membership** column beside Status: an operator
scanning that list needs to see a company that is approved and still has not paid.

`Company` gains `membershipStatus`, `activePlan` and `requestedPlan` on the client type; the
API already returned them, since they are columns on the row the companies endpoint spreads.

**Verified:** build clean; lint unchanged at 3 errors / 2 warnings (all pre-existing); e2e
178/178 (no API change). Diagnosed against production data rather than from the report alone.

**M62b — The membership gate hid everything from platform operators (2026-10-02).**

Reported as "no data appear". It was my bug, and a bad one: `AdminSidebar` and `SettingsPage`
called `useMembership()` unconditionally. For a `PLATFORM_OPERATOR`, `GET /membership` without
a `companyId` is a **400** — they have no company of their own — so `data` was undefined,
`canAccessPlatform ?? false` read as "no membership", and **every module vanished from the
sidebar**. An operator opening /admin saw an empty shell.

The mistake underneath: I copied the gating condition into three places (sidebar, route
guard, settings) instead of writing it once, and only the route guard had the
`user?.type === 'STAFF'` check that made it correct.

`usePlatformAccess()` is now the single answer, and it mirrors `ActiveMembershipGuard`
including the part that bit — **a platform operator bypasses the gate**, because they are
Career Hub staff looking at a tenant rather than a tenant. All three callers use it, so the
client cannot disagree with the server about who is let in.

`MembershipLocked` takes an optional membership, so a failed load shows the lock instead of
falling through to the real section, which would mount and collect a row of 403s.

**Verified** against the running API as an operator: the three calls the membership card
makes all return 200, and the recruiting endpoints return 200 for an operator regardless of
the tenant's membership — the guard's bypass and the client's now agree.

**M63 — Hybrid Matching: matching on the job relation, and an empty state that explains itself (2026-10-03).**
Web only; no API change.

Reported as "Hybrid Matching doesn't seem to work". It was not crashing — it returned **zero
matches for both open requisitions**, and said so in one generic line, which is
indistinguishable from being broken.

**The real defect: it matched on the job *title string*.** `candidate.role !== job.title` was
standing in for "already in this requisition's pipeline", and `inferredSkills` looked the job
up the same way. `Candidate.jobId` is the actual relation and has existed for a while; the
string convention predates it. Matching on the title is wrong in both directions — rename a
requisition and its own applicants stop being recognised as its applicants, and two
requisitions sharing a title have their applicants confused for each other. Same class of bug
as the interview panel matching on names (M58). `appliedJob()` and `alreadyApplied()` now
prefer the id and fall back to the title only for rows without one.

**The reported symptom is not that bug, though, and the fix does not change the outcome** on
the current data — verified by running the algorithm against production. Of 9 candidates, 8
applied to the only well-populated requisition (so they are correctly excluded from it), the
rest are past screening or closed, and **nobody has been rated**, which zeroes the human
quarter of the score. Zero matches is the right answer; the screen just never said why.

`rankForJob` now returns diagnostics alongside the matches, and `NoMatches` names the filter
that removed everyone — "Of 9 candidates: 8 already applied to this role, 1 scored below the
match bar" — plus a line about ratings when none of the eligible candidates have one, since
that is the single thing the recruiter can actually fix. It also lists the three closest
near-misses with their scores, so the page is never a dead end and the tool can be seen to
have run.

`matchesForJob` is kept as a thin wrapper over `rankForJob` so nothing else had to change.

**Verified:** build clean; lint unchanged at 3 errors / 2 warnings (all pre-existing).
Diagnosed by running the exact scoring algorithm against production jobs and candidates
rather than from the report alone.

**M64 — Companies list: search, paging, honest membership status (2026-10-03).**
API half: doc 2's M64, which includes a real bug — the list showed `Active` for companies
whose membership had lapsed.

`useCompanies` splits in two. `useCompaniesPage({ q, page, pageSize })` backs the Platform
Admin list with real server-side paging and a search box, keeping the previous page on screen
while the next loads so paging never flashes empty. `useCompanies()` still returns a flat
array for the operator's company switcher, the platform dashboard and the layout's fallback —
**capped at one page of 100**, which is a real limit and is commented as one: fixing it
properly means a searchable switcher and server-side dashboard aggregates, which is more than
this change should carry.

The row count is always visible, not just the pager, because an operator needs to know
whether they are looking at the whole estate or the first slice of it. Typing resets to page
one — staying on page 4 of a result set that now has one page shows an empty table.

**M66 — Breadcrumbs that lead somewhere, and a way out of "view as this company" (2026-10-03).**
Web only; no API change.

Reported as "Recruiting should be clickable, and there's no back".

**"Recruiting" stays plain text**, deliberately — it is a sidebar group heading, not a route,
and linking it would be a link to nothing. The real gap was next to it: `getBreadcrumb`
returned `[group, module]` and nothing else, so `/admin/offers/new` produced **exactly the
same breadcrumb as the offers list** — "Recruiting › Offers" either way, with no indication
you were on a sub-page and no way back to the list except the browser. Same for the new-job,
edit-job, pipeline and schedule-interview routes.

Crumbs are objects now, with an optional `to`. On a sub-page the module becomes a link and
the sub-page is named: "Recruiting › **Offers** › New offer". A linked crumb stays visible at
small widths — it is the only way back there, so hiding it is the wrong thing to drop first.

**The worse dead end: a platform operator who used "View as this company".** That drops them
into the admin shell, which has no link to /platform anywhere — the only exits were the
browser's back button or typing a URL. The admin sidebar now shows "Back to Platform Admin"
above the nav, for operators only.

**Verified:** build clean; lint unchanged.

**M69 — Hired is a moment, and a handoff (2026-10-03).**
API half: doc 2's M69 (`candidateId` on `POST /hires`).

Marking someone hired was the most consequential action on the pipeline and also the
quietest: a stage changed and that was the end of it. Which is why the live data had two
candidates at `Hired` and **zero onboarding records** — the only route into onboarding ran
through an accepted offer, so a direct hire had no way in at all.

`HiredDialog` opens on any move into Hired, from either pipeline screen and from both the
advance and move-to-stage paths. It does two jobs at once: marks the moment, and offers the
only action that follows from it — start onboarding, with the start date and sensible
defaults for tasks and documents. **"Not now" is a real option**, not a cancel: the hire is
already recorded either way, and calling it Cancel would suggest otherwise.

Asking for a checklist length here would turn a moment of good news into a form, so tasks and
documents take defaults the coordinator adjusts on the Onboarding screen.

**Moving *out* of Hired now asks first.** Every other stage is a position in a funnel and
moving freely between them is right — real screening goes backwards and sideways. `Hired` is
not a position, it is a fact about the world, and undoing it with one click of a menu sitting
beside "Advance stage" is too easy for what it means. Still allowed; people do get hired by
mistake. The guard lives in `useMoveToStage`, the single funnel every drag, menu and stepper
goes through, rather than being repeated at each of them. The reject dialog says the same
thing in its own words when the candidate is already hired.

`useMoveToStage` takes either the bare `onHired` callback or a handlers object, so the earlier
call shape keeps working.

**Verified:** build clean; lint unchanged at 3 errors / 2 warnings.

**M70 — "Send to candidate", and congratulations that sound like it (2026-10-03).**

Two gaps, reported bluntly and correctly.

**No offer could ever reach a candidate.** The offer row menu had View letter, Request
approval, Withdraw — and a permanently disabled "Resend to candidate" behind a
`TODO(api): no email/e-sign delivery is mocked yet`. That TODO was stale: the API has emailed
the candidate on the `SENT` transition for a long time. So an offer went `Draft → Pending
approval → ✋`, the portal only shows candidates offers that are `Sent`, and **nothing could
be accepted**. Every bit of M68 — acceptance driving the stage, the team email, the stage
event — sat downstream of a transition the UI could not perform.

**My error, stated plainly:** I checked that the accept endpoint existed and that the API
notifies on `SENT`, and concluded the flow worked. I never checked that an offer could reach
`SENT`. Verifying one end of a chain is not verifying the chain.

`useSendOffer` replaces the stub. Enabled from `Draft` **or** `Pending approval` — approval is
a workflow some teams use and others skip, and forcing a draft through it to reach the
candidate would be a process this app invented rather than one it supports.

**And congratulations now sound like congratulations.** Being hired arrived as "Your X
application moved to Hired" — the same flat sentence as every other stage change, for the
best news this product delivers. Two paths, two wordings, because they are different moments:
a recruiter marking someone hired gets "Congratulations — you got the X role"; a candidate
accepting an offer gets "Congratulations — welcome to X", which is a confirmation of their own
decision rather than an announcement of someone else's.

**Verified:** e2e 186/186, two new tests — the candidate's own confirmation on acceptance, and
the recruiter-driven path congratulating rather than announcing a stage. Lint clean.

**M72 — Accept where the candidate actually is (2026-10-03).**

Reported with a screenshot of the application detail page at the Offer stage: a timeline, a
Withdraw button, and **no way to accept**.

Two separate reasons, both real.

**The accept button was on a different page.** The application page showed a small offer card
with a "Review offer" link to `/portal/offers`. A candidate standing on the page about this
application, at the offer stage, had to know to navigate elsewhere to find the one button
that matters. The offer is now answered **here**: salary, equity, start date, the deadline,
and Accept / Decline with the same confirmation the offers list uses. `RespondOfferDialog`
takes the few fields it says out loud rather than a whole `MyOffer`, so both pages can use it.

**And in the reported case there was no offer at all.** The recruiter had moved the candidate
to the Offer *stage* without an offer record existing — the pipeline stage and the Offers
module were never connected, which is the third disconnect noted in M68. The card now says so
plainly instead of leaving an empty column, which reads as broken:

> NeoByte has moved you to the offer stage. The details are not with you yet — they will
> arrive here, and by email, as soon as the team sends them.

**The root cause is fixed on the employer side too.** Moving someone to Offer now prompts
"Write an offer for X?" and goes straight to the offer form with the candidate prefilled —
symmetric with the Hired → onboarding prompt, and using the same `state: { candidateId }`
handoff "Schedule interview" already used. `NewOfferPage` reads it; before, it always opened
on an empty picker.

**Verified:** build clean; lint unchanged.

**M73 — Moving someone to Offer now sends one (2026-10-03).**

Asked three times, with a screenshot, where Accept was. The data settled it: the company had
**zero offer records**, and the candidate was at the Offer *stage*. So the page was correct
and the product was wrong.

**The flow worked and was unreachable.** Verified end to end locally: stage-only → the
candidate sees no offer; offer created and sent → the candidate sees it with a deadline and
can accept, which moves them to Hired. The gap was never a bug. It was that reaching the
Offer stage took **one click** and producing an offer took **a separate page** asking for
equity, approvers, an owner and a start date. One of those is easy and the other is a form,
so candidates sat at "Current stage: Offer" with nothing to accept.

`SendOfferDialog` replaces the prompt that pointed at that page. Two fields, both prefilled —
the salary from the top of the job's advertised range, the start date thirty days out — and
it **creates and sends** in one step. The full form stays for teams that grant equity or
route approvals; this is for the common case, which is neither.

The top of the range rather than the bottom, deliberately: a wrong default that is visibly
wrong gets corrected, where a zero gets sent.

**`approvers` no longer requires at least one.** That rule made every team invent an approver
and made sending from the pipeline impossible without fabricating data. Recording that nobody
approved an offer is more honest than recording a name that did not.

**Verified:** e2e 188/188 with a new test for the no-approver path; and the whole chain
walked against the running API — stage move, one-step offer, candidate sees it, accepts,
lands at Hired.

**M74 — Two emails in the same second, and nobody to reply to (2026-10-03).**
Asked whether the offer flow is actually alright *for the job seeker*, I went and read what
one candidate received from a single pipeline run rather than answering from the design.
Two things were wrong and neither was visible from the employer side.

The first: moving someone to the Offer stage emailed them, and sending the offer emailed
them again — the same second, because `SendOfferDialog` now does both in one step. The
stage email says "your application moved to Offer" and links to a portal page that has
nothing on it yet; the offer email says what the offer is and what to do about it. One of
the two was pure noise, and it arrived first. `NotifyInput` gained `inAppOnly`, and the
Offer stage uses it: the in-app row is still written, so the move is not invisible, but
the inbox gets only the email that can be acted on.

The second: **every email came from the Career Hub sender with no reply-to at all.** The
two-day offer nudge ends with "reply to the team if you need more time" — there was no
team to reply to. `Company.supportEmail` has been collected at registration since the
beginning and nothing had ever used it. Candidate-facing mail now sets it, and the
"X accepted your offer" email to the employer replies to the *candidate*, since writing
back to agree a start date is the first thing anyone does on reading it.

Both are covered by tests, including one asserting that a move to Offer sends no mail —
the kind of thing that is silently undone by a future refactor otherwise.

What I did **not** change, and flagged instead: the candidate's only two options are
Accept and Decline. Someone who wants to ask about the start date, or negotiate, has to
either accept blind or decline a job they want. That is a product decision, not a defect.

**M75 — The offer said dollars (2026-10-03).**
Asked to re-check whether a job seeker can decline at all, I walked the whole journey
against the running API as a real candidate. Decline works: the button is on both the
offers page and the application detail page, and `PATCH /portal/offers/:id/respond` with
`DECLINED` returns 200. That part was fine.

What the walk turned up instead: **`Job.salaryCurrency` defaults to `MMK` and
`Offer.currency` defaulted to `USD`**, and `CreateOfferDto` had no currency field at all,
so there was no way to set it. Both seeker screens then printed `$${baseSalary / 1000}k`.
An employer offering 2,000,000 kyat sent an offer the candidate read as **$2000k** — two
million dollars. The seeker-side `Offer` type even declared `currency: 'USD'` as a
literal, so the wrong value was baked into the type.

The offer now inherits the currency of the job the candidate applied to, `currency` is an
accepted (optional) field for the case where there is no job to inherit from, and
`formatOfferPay` renders kyat in full — "MMK 2,000,000", which is how the amount is said
here, rather than an abbreviation nobody uses. The send dialog labels the field with the
currency, so the person typing the number knows which one it is.

Also worth recording, because it explains a report that looked like a total outage: the
candidates sitting at the Offer stage in the dev database have `userId = NULL`. They were
added on the employer side and have no portal account, so there is no job-seeker side to
them — and no offer either. Only a candidate who applied *through the portal* has a login.
Testing the seeker flow against an HR-added candidate will always look broken.

**M76 — Platform Admin QA pass (2026-11-07).**
Twelve findings from a manual test of the operator surface. One was a real authorization
hole; the rest were a screen saying something that was not true, or a control that looked
like a feature and was not.

**Suspension did nothing to the employer.** `CompanyStatus` had existed since the first
migration and was checked in exactly two places, both about the public job board. So
suspending a company hid its jobs from the world and left its own team the entire
workspace — every module, every candidate, every CV — while the platform screen told the
operator their team was "locked out until reactivated". `ActiveMembershipGuard` was
already the one gate every employer request passed, so the check belongs there; it is now
`CompanyAccessGuard` and answers both questions, suspension first. `/admin` shows a
locked screen rather than six modules each failing on their own, and the company's own
record stays readable so that screen can name it.

**The activation dialog was swallowing its own error.** The API had always refused a past
expiry date with a clear 400. `AlertDialogAction` closes the dialog on click, so the error
was being written into a dialog that had already gone — the operator saw it close and
nothing happen. Both membership dialogs now `preventDefault`, stay open, and close only on
success. The "End membership" one had no error path at all and was firing blind.

**Things that were not true.** The platform sidebar said "Signed out" under a hardcoded
"Platform Ops" — a placeholder from before auth landed, telling every operator they were
signed out while they used the product. The four stat tiles all linked to `/platform`, the
page they were already on, so all four lit up on hover and three did nothing. Now only
tiles with somewhere real to go are links.

**Things that were missing.** The header search box had no state and no handler. "Needs
attention" listed suspended companies only — the rarest state and the one nobody waits on
— so in normal running it was permanently empty and read as broken; it now covers the four
cases that mean something, with the rules written into the empty state. Companies and Demo
requests had no filters. A demo request's lead was a truncated line of 11px text.

No "Add company" button, and that is deliberate: a company is created by its own admin
registering, and an operator-created one would have no owner, no password and no verified
address. The page now says so instead of leaving it to be guessed.
