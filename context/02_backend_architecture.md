# Career Hub API — Backend Architecture

> **Living document**, same convention as `01_project_flow_and_architecture.md` — update it
> whenever a structural change lands or a milestone closes. That doc covers the FE (`web/`,
> mock-data only, no backend); this one covers the backend (`api/`) once real backend work
> started. Read both before touching `api/` — this doc assumes the FE's data model and
> multi-tenant shape (§4, §5 M6/M7 in doc 1) as background.

- **Last updated:** 2026-09-29 (M33; M31 screening questions + apply body, M32 profile position/
  expected salary, M33 Gemini job matching, M34 paged recommendations. M22–M24 are a second developer's work, merged with local M21 by hand)
- **Status:** Auth foundation built and verified (M1), the FE wired to it (M2) — real
  login/signup, real sessions, real route guards on `/portal`/`/admin`/`/platform`. **`Job` is
  now a real resource too (M3)** — full CRUD, company-scoped, seeded, FE fully rewired off the
  old mock array. **`Job` picked up a `requirements: String[]` field (M4, §9 below).**
  **`Candidate` is now a real resource too (M5, §10 below)**, **`Interview` too (M6, §11
  below)** — the first resource module that's company-scoped from day one rather than
  retrofitted, since the FE mock never had a `companyId` on it at all — **`Offer` too (M7, §12
  below)**, and **`Hire` too (M8, §13 below)**, the fifth and last new-Prisma-model module in the
  plan. **Every entity in the FE's data model sketch now has a real, company-scoped backend.**
  **Settings → Team and roles is also real now (M9, §14 below)** — not a new Prisma model, but
  the first module built directly on the existing `User` table from the M1 auth pass, with real
  `ADMIN`-only enforcement on invite/role-change/deactivate. **Mail is real too (M10, §15
  below)** — a global `MailService` over Resend (console-logged instead of sent when
  `RESEND_API_KEY` is unset), and a full accept-invite flow (`User.inviteTokenHash`, `POST
  /auth/accept-invite`, a working "Resend invite" button) closing the gap M9 had flagged.
  Analytics is the one screen left reading its own separate mock dataset by deliberate design
  (see doc 1's open question on it). **A real password-reset flow followed immediately (M11, §16
  below)** — `POST /auth/forgot-password` + `POST /auth/reset-password`, built on the same
  hashed/expiring/single-use token shape M10 built for invites, generalized into
  `security-token.ts` rather than duplicated. **Every resource module gained a real `createdAt`
  (M12, §17 below)**, unblocking a real Analytics screen (see doc 1's M24) — the FE now computes
  it from real data instead of reading a separate mock dataset, the last screen with its own mock
  dataset (Onboarding's HRIS retry closed the same gap FE-side, doc 1's M23) before this pass.
  **`Company` itself is a real, editable resource now too (M13, §18 below)** — it had no
  resource module at all until this pass, only ever created at signup or read through the JWT.
  `GET/PATCH /companies/:id` and a `PLATFORM_OPERATOR`-only `GET /companies` back Settings'
  Company profile form and every remaining Platform Admin screen that used to read a static
  two-company mock array. Pipeline stages, the public job board, and the whole seeker portal
  followed (M14–M16, §19–21 below). **`Hire` gained a real `offerId`/`candidateId` link to
  `Offer`/`Candidate` (M17, §22 below)**, and **the seeker profile page went real, résumé upload
  via a new Cloudflare-R2-backed `StorageModule` included (M18, §23 below)** — the last
  deliberately-mock surface anywhere in the app, closed out. **The admin Candidate drawer
  surfaces that same profile/résumé data, plus real interview/offer history (M19, §24 below)**.
  **The public `/employers` page's demo-request form is real now too, read by a new Platform
  Admin screen (M20, §25 below)** — several `TODO(api)` markers remain elsewhere (OAuth/API-key
  setup, e-sign delivery, sync-settings PUT, Team's "Edit profile", two notification systems),
  none touched by that pass. **Scheduling an interview now emails the candidate (M21, §26
  below)** — creation, reschedule, and cancellation, reusing the same `MailService` M10 built.
  **M22–M24 (2026-09-27, a second developer, §27–29 below)** add deployment (Docker images,
  dev/prod compose, Docker Hub CI, Observe made opt-in). They add **in-app notifications**: a
  `Notification` model and `NotificationsService.notify()` for application/stage/interview/offer
  events, each writing a row and sending one email, with `/portal/notifications*` routes. They
  also pin the seed's interview times to Myanmar time. M21 and M23 were reconciled by hand so
  every candidate gets exactly one email per event, whether or not they have a portal login.

---

## 1. What `api/` is

A NestJS 12 API, one repo (`ahn/api`, its own git — the parent
`ahn/ (workspace root)` has no git yet, same as when `web/` was built). Started from a
plain `nest new` scaffold; everything beyond that scaffold is described below.

**Before this, a completely different, abandoned backend attempt existed on this same dev
machine** — Docker containers named `career-hub-db`/`career-hub-api`/`career-hub-web` (image
`ahn-backend`, ~4 months stale) with a real Postgres schema (`applications`, `vacancies`,
`hr_profiles`, …) that had nothing to do with the current, fresh `api/` scaffold — the
`docker-compose.yml` that created them was already gone from the repo. Confirmed with the
user and **wiped entirely** (containers, volume, images) before starting this pass — if you
ever see references to that schema shape, it's gone and irrelevant now.

### 1.1 Stack

| Concern | Choice |
| --- | --- |
| Framework | NestJS 12, TypeScript 6, **ESM** (`"type": "module"`, `tsconfig` `"module": "nodenext"`) |
| DB | PostgreSQL 16, via Docker Compose (see §2) |
| ORM | Prisma **7.10.0** — pinned explicitly; `npm view prisma version` currently resolves to a `8.0.0-rc` pre-release as `latest`, which would have silently mismatched `@prisma/client`'s stable 7.10.0 if installed unpinned |
| DB driver | `pg` + `@prisma/adapter-pg` — **Prisma 7 requires a driver adapter**; a bare `datasource { url = env(...) }` in `schema.prisma` is rejected (`P1012`). The connection string now lives in `prisma.config.ts` (`defineConfig({ datasource: { url: env('DATABASE_URL') } })`) and is handed to `PrismaClient` via `new PrismaPg(url)` — see `src/prisma/prisma.service.ts` |
| Auth | Passport (`passport-jwt`) + `@nestjs/jwt`, access + refresh JWTs | 
| Passwords | `argon2` (argon2id) — no native-binding headaches under ESM/`nodenext`, unlike `bcrypt` |
| Validation | `class-validator` + `class-transformer` via a global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` |
| Test runner | Vitest (already scaffolded) — `test:e2e` config already existed (`vitest.config.e2e.ts`, glob `**/*.e2e-spec.ts`) |
| Lint | oxlint (already scaffolded, type-aware) |
| Node | Pinned via `.nvmrc` → `22.23.2`, matching `web/`'s pin. `npm install` under the wrong Node (system default resolves to something else via `nvm`) triggers an `EBADENGINE` warning — same class of trap `web/`'s context doc already flags for Vite; **always `nvm use` before any `npm`/`npx` command in `api/`.** |

### 1.2 ESM gotcha, worth repeating

Every relative import needs an explicit `.js` extension in the `.ts` source itself
(`from './auth.service.js'`, not `'./auth.service'`) — `nodenext` module resolution requires
the extension that will exist *after* compilation. This was already true of the untouched
scaffold's `app.module.ts`; every new file in `auth/`, `users/`, `prisma/` follows it too.
Get this wrong once and it can resolve differently under `tsc` vs. a dev-mode loader — easy
to miss.

---

## 2. Local Postgres (Docker Compose)

`docker-compose.yml` lives at the **repo root** (`ahn/docker-compose.yml`,
sibling to `api/` and `web/`, not inside either) — one Postgres service, dedicated to this
project:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: career-hub-postgres
    ports: ['5443:5432']
    environment:
      POSTGRES_DB: career_hub
      POSTGRES_USER: careerhub
      POSTGRES_PASSWORD: careerhub_dev_password
    volumes: [career_hub_postgres_data:/var/lib/postgresql/data]
```

**Port `5443`, not the default `5432`** — this dev machine runs Postgres containers for
several unrelated side projects simultaneously (ports 5432–5460 were already taken by other
projects' containers when this was set up; check `docker ps` before assuming a port is free
if this ever needs to change). Runs via `docker-compose` (the standalone v1-style binary at
`/opt/homebrew/bin/docker-compose`, not the `docker compose` v2 plugin — this machine doesn't
have the plugin installed, and `docker compose up` fails with a confusing `unknown shorthand
flag` error if tried).

Docker itself runs via **colima** (`colima start` if `docker ps` fails with a
socket-connection error) — this machine has no Docker Desktop daemon running by default.

```bash
colima start        # if docker ps fails to connect
cd ahn             # workspace root, the folder holding api/ and web/
docker-compose up -d
```

---

## 3. Data model

`api/prisma/schema.prisma`. One `User` table with a `type` discriminator
(`CANDIDATE | STAFF | PLATFORM_OPERATOR`) rather than three separate tables — the FE's
single `/login` door does one email lookup regardless of type, and the FE's own model is
"1 user = 1 company," so `companyId`/`staffRole` sit directly on `User` (nullable, meaningful
only when `type = STAFF`) rather than a speculative `CompanyMembership` join table nothing
has asked for yet.

```
Company (id, companyName, careersSlug [unique], website, headquarters, supportEmail,
         about, plan, status, createdAt) — fields match `web/…/settings/data/companies.ts`'s
         `Company` type exactly, so the FE's mock shape has a real home.

User (id, email [unique], passwordHash, name, type, status, companyId?, staffRole?,
      tokenVersion, createdAt, updatedAt)
```

**Enum wire format — corrected in M2, read this before trusting `@map` for anything
client-facing.** `AccountStatus`/`CompanyPlan`/`CompanyStatus`'s members now *are* the FE's
own literals directly (`Active`, `Starter`, `Growth`, …), no `@map`, because `@map` turned out
to only rename the label Postgres stores on disk — `@prisma/client` still serializes the
*declared member name* over JSON regardless of `@map`. `StaffRole` is the one exception, kept
SCREAMING_SNAKE + `@map` (`ADMIN @map("Admin")`, …) because `"Hiring manager"` has a space and
can't be a Prisma enum identifier — so `staffRole` genuinely still needs a translation
wherever the FE displays it against `TEAM_ROLES`, unlike the other three enums. See M2 below
for how this was discovered and exactly what changed.

`companyId`/`staffRole` required-iff-`STAFF` is enforced in `AuthService`, not a DB
constraint — a Postgres CHECK across nullable columns is more ceremony than an early,
single-writer app needs; same class of trade-off the FE itself already made (template
uniqueness checked in a submit handler, not the schema — doc 1's M3e).

---

## 4. Auth flow

`AuthController`, prefix `/auth`:

| Route | What it does |
| --- | --- |
| `POST /auth/register` | Candidate self-signup — `name, email, password`. Mirrors `web/…/auth/signup-page.tsx`'s fields exactly. |
| `POST /auth/register/employer` | Creates a `Company` **and** its first `STAFF`/`ADMIN` user in one Prisma transaction. Mirrors `employer-signup-page.tsx`'s fields exactly. `careersSlug` collision → `409`. |
| `POST /auth/login` | `email, password` → tokens. Response body's `user` includes `type`/`staffRole`/`companyId` so the FE can route immediately (staff → `/admin`, candidate → `/portal`, operator → `/platform`) without a second round trip. |
| `POST /auth/refresh` | Reads the refresh cookie, checks `tokenVersion`, rotates both tokens. Returns `{ accessToken, user }` — the same enriched `user` shape as `login`/`register` (M2), not just tokens, so the FE can rehydrate a full session from this alone after a hard reload. |
| `POST /auth/logout` | Bumps `tokenVersion` (see below), clears the cookie. Guarded. |
| `GET /auth/me` | Looks the row up fresh (M2) and returns `{ id, name, email, type, companyId, staffRole }` — not just the decoded access-token claims, which is all it originally returned. Guarded. |

**No self-serve platform-operator registration** — matches the FE, where no such page exists
anywhere in `routes/index.tsx`. The one seeded operator (`prisma/seed.ts`) is the only way
in today; a protected "invite another operator" endpoint is a real gap, not yet built.

**Tokens:** short-lived access JWT (`JWT_ACCESS_TTL`, default `15m`) returned in the response
body only, never persisted client-side beyond memory; longer-lived refresh JWT
(`JWT_REFRESH_TTL`, default `30d`) set as an `httpOnly`, `SameSite=Lax` cookie scoped to path
`/auth` (`secure` flips on in production). Access-token claims: `sub`, `type`, and — only
when `type = STAFF` — `companyId` + `staffRole`. This is what lets any future `/admin`-scoped
query filter by `req.user.companyId` straight off the token, no extra DB lookup per request.

**Revocation via `tokenVersion`** (an integer column on `User`), not a `RefreshToken` table
with per-device rows — logout bumps it, which invalidates every outstanding refresh token at
once ("log out everywhere," not "log out this one device," which nothing has asked for).
Verified end-to-end: login → logout → refresh with the pre-logout cookie → `401`.

**Guards/decorators**, for future resource controllers to use (nothing consumes them yet —
no non-auth routes exist):

- `JwtAuthGuard` — verifies the access token, populates `req.user`.
- `@CurrentUser()` — param decorator, pulls `req.user`.
- `@RequireType(...)` + `UserTypeGuard` — e.g. every future `/platform/*` controller should
  carry `@RequireType('PLATFORM_OPERATOR')`.
- `@RequireStaffRole(...)` + `StaffRoleGuard` — e.g. company profile/billing edits should
  carry `@RequireStaffRole('ADMIN')`, matching `ROLE_PERMISSIONS`'s own copy on the FE's
  Settings → Team screen.
- Company scoping itself is **not** a guard — a resource service takes `companyId` off
  `@CurrentUser()` and filters with it directly, the same discipline the FE's own
  `JobsPage`/`CandidatesPage` already apply client-side (doc 1, M6/M7).

---

## 5. Environment / seed

`.env` (gitignored) / `.env.example` (committed, placeholder secrets):
`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`,
`JWT_REFRESH_TTL`, `CORS_ORIGIN` (defaults to `http://localhost:5173`, `web/`'s dev port),
`NODE_ENV`, `PORT`.

`prisma/seed.ts` (`npm run prisma:seed`, or `prisma db seed` directly) seeds data that
**matches the FE mock 1:1** so the two stay recognizable as "the same demo": `CO-1`
(Career Hub) / `CO-2` (Nova Robotics) from `companies.ts`, the 8 staff rows from
`workspace.ts`'s `teamMembers` (all assigned to `CO-1` — the FE's own team roster isn't
company-scoped yet either, see doc 1 §5 M6), and one platform operator
(`operator@careerhub.io`). **Every seeded account's password is `Password123!`** — logged by
the seed script itself as a reminder, not written down elsewhere.

---

## 6. M1 — Auth foundation (2026-09-21)

Verified: `npm run build` (tsc via `nest build`) and `npm run lint` (oxlint, type-aware)
clean. `npx prisma migrate dev` applied cleanly against the fresh Postgres container;
`npx prisma db seed` populated it. Manually exercised every flow live via `curl` against a
running dev server (register candidate/employer, login as each of the 3 seeded principal
types, wrong password → `401`, duplicate `careersSlug` → `409`, tampered/absent access token
on a guarded route → `401`, logout → refresh with the stale cookie → `401`), then captured
the same flows as an automated e2e suite (`test/auth.e2e-spec.ts`, `npm run test:e2e`) so
they're not a one-time manual check — every account that spec creates uses the
`@e2e-test.local` domain and is deleted in `afterAll`, so repeat runs don't pollute the dev
DB or collide with the seed data.

**Prisma 7's config change was the one real surprise.** `datasource { url = env(...) }` in
`schema.prisma` — the pattern every pre-7 Prisma tutorial uses — is rejected outright
(`P1012`). The connection URL now lives in a top-level `prisma.config.ts`
(`defineConfig({ datasource: { url: env('DATABASE_URL') } })`), and `PrismaClient` itself
needs an explicit driver adapter (`@prisma/adapter-pg`'s `PrismaPg`) rather than resolving
its connection implicitly. `prisma.config.ts` also needs `import 'dotenv/config'` at the top
— unlike schema-only `env()` resolution, config-file `env()` calls run at module-evaluation
time and don't auto-load `.env` on their own.

**Deliberately out of scope for this pass, flagged not forgotten** (matches the pattern
doc 1 uses for its own deferred items):

- **Wiring the FE to any of this.** Every mock array and `TODO(auth)`/`TODO(api)` marker
  across `web/`'s 4 surfaces stays exactly as-is. That's its own project-sized pass, not
  bundled into the auth foundation. **Superseded by M2 below** — the auth *wiring* part of
  this is now done; every other mock array is still exactly as-is.
- **Platform "View as this company" as a real backend concept.** Today (FE-side) it's a
  client-side `navigate(..., { state: { companyId } })` hand-off. A real version needs an
  operator-only "impersonate" endpoint minting a company-scoped token, almost certainly
  audit-logged — its own design pass once resource endpoints exist to actually scope.
- **Password reset / email verification.** No such screen exists in the FE either.
- **Per-device refresh-token revocation.** `tokenVersion` covers "log out everywhere," which
  is the only thing the FE's Settings → Team "Deactivate" action (still inert, doc 1's M12)
  actually needs once it's wired to a real mutation.
- **Every resource endpoint** (jobs/candidates/interviews/offers/onboarding/companies) —
  this pass is auth only. The guards/decorators above exist for these to use once they're
  built, but nothing calls them yet outside `/auth` itself.

---

## 7. M2 — Wire FE auth to the real API (2026-09-21)

Verified: backend `npm run build`/`npm run lint`/`npm run test:e2e` clean (assertions updated
for the enriched `refresh`/`me` bodies). FE `npm run build`/`npx eslint <changed files>` clean.
Manual pass with both dev servers running: register candidate → lands on `/portal`; log out →
`/admin` now redirects to `/login`; log in as seeded staff (`ei.phyu@careerhub.io` /
`Password123!`) → lands on `/admin` scoped to `CO-1`; log in as the seeded operator → lands on
`/platform`; a logged-in `CANDIDATE` hitting `/admin` → redirected to `/portal`, not stuck.
Also checked the actual browser-relevant CORS/cookie behavior directly (not just curl with a
cookie jar): preflight `OPTIONS` and a real `Origin: http://localhost:5173` request both come
back with `Access-Control-Allow-Credentials: true` and the right `Access-Control-Allow-Origin`,
and the refresh cookie is `HttpOnly`/`SameSite=Lax`/scoped to `/auth` as designed.

**Bug caught before it shipped: `@map` doesn't do what M1's own doc claimed.** Wiring the
real `/auth/register/employer` call surfaced it — the FE's `employer-signup-page.tsx` sends
`plan: 'Starter'` (its own long-standing literal), but the API's `CompanyPlan` enum, as
generated by `@prisma/client`, only ever accepted/returned `'STARTER'`. `@map` renames the
*Postgres-stored* label, not what the JS client serializes over JSON — the client always uses
the schema's declared *member name*. Fixed at the root: `AccountStatus`/`CompanyPlan`/
`CompanyStatus`'s member names were changed to `Active`/`Starter`/`Growth`/`Enterprise`/
`Suspended` directly (no `@map` — name now *is* the wire value), confirmed via
`node_modules/.prisma/client/index.d.ts`'s generated `const CompanyPlan = { Starter: 'Starter',
… }`. No migration needed — the DB already stored these exact labels since the very first
migration's schema already had `@map("Starter")` etc., so removing `@map` when the identifier
now equals it is a no-op at the SQL level; `prisma migrate dev` correctly reported "Already in
sync." `StaffRole` is the one enum kept SCREAMING_SNAKE + `@map` (`"Hiring manager"` has a
space, can't be a Prisma identifier) — so `staffRole` is still a real translation gap, just
not one this pass needed to close (nothing in this pass displays it against `TEAM_ROLES`).
Doc §3's data-model section was corrected to state this properly.

**`/auth/me` and `/auth/refresh` enriched** to look up and return the full
`{ id, name, email, type, companyId, staffRole }` shape (`AuthService.toUserSummary`,
extracted from what `buildAuthResult` already inlined) instead of raw JWT claims / a bare
`{ accessToken }` — the FE needs this to rehydrate a session with no second request, not just
enough to satisfy a guard.

**FE side** (`web/`): `lib/api-client.ts` (`apiFetch`, no new HTTP dependency — plain `fetch`
with `credentials: 'include'`), `lib/auth-context.ts` + `lib/auth.tsx` (split across two
files on purpose — `react-refresh/only-export-components` requires a file exporting a
component to export *only* components, the same rule doc 1's M8 hit for a lookup `Record`
sharing a file with grid columns; `auth-context.ts` holds the context/hook/types,
`auth.tsx` holds only the `AuthProvider` component), and
`components/auth/require-session.tsx` (the route guard). `AuthProvider` wraps
`<RouterProvider>` in `main.tsx` — the first real `createContext` in this app, on purpose:
doc 1's own M6 note explicitly deferred inventing one for "current company" because it felt
like more permanent machinery than a stand-in deserved, and said as much — auth existing for
real is exactly the moment that note was waiting for.

`/login`, `/signup`, `/signup/employer` call the real endpoints now and redirect by whatever
`type` the response actually returns (`homeForUser`), replacing every `TODO(auth)` those pages
carried. `AdminLayout`'s `companyId` now seeds from the session (`user.companyId`) rather than
always `companies[0].id`, falling back to `location.state.companyId` first so Platform
Admin's "View as this company" hand-off (unchanged, still client-side) still wins for an
operator previewing a company. A small `LogOut` icon button was added to `AdminHeader`,
`PlatformHeader`, and `SeekerLayout`'s header — there was nowhere to log out from before this.

**Dead code removed, not left as a "just in case":** `companies.ts`'s `addCompany`/
`slugTaken` — `EmployerSignupPage` calls the real API now, so the in-memory pre-check these
existed for would just be wrong (a real signup doesn't land in that array at all).

**What still stays mocked, called out on purpose:**

- A newly self-registered company doesn't appear in Platform Admin's Companies list or
  Settings' Company profile — both still read the static `companies` mock array, unwired
  until resource endpoints exist.
- A newly self-registered candidate still sees the hardcoded "Thandar Kyaw" seeker-portal
  mock data on `/portal` — that mock was never tied to any user identity (doc 1's M5d).
- The `AdminSidebar` company switcher is untouched — a `STAFF` session can still switch to a
  company they don't belong to. Real per-company authorization only matters once resource
  endpoints exist to enforce it against.
- No proactive token refresh before the access token's 15-minute expiry, and no 401-retry
  queue — nothing calls a resource endpoint yet for an expired token to actually break.

---

## 8. M3 — Jobs: first resource module (2026-09-21)

Verified: `npx prisma migrate dev`/`db seed` clean, `npm run build`/`lint`, a new
`test/jobs.e2e-spec.ts` (two real companies created via `/auth/register/employer`, cross-company
read/write denial on both `GET`/`PATCH /jobs/:id`, `PLATFORM_OPERATOR` `?companyId` requirement
and its read-only restriction, invalid-enum rejection), plus a live `curl` pass exercising
create/update/duplicate/close against the running dev server with the exact wire shapes the FE
sends. Requested as the first "resource module" of the module-by-module plan doc 1's own "Next"
section laid out — see doc 1's M14 for the FE half of this same pass.

**`Job` model**, company-scoped (`@@index([companyId])`), fields matching the FE mock's `Job`
type exactly (see `web/…/jobs/api.ts`, which replaced `data/jobs.ts`). `candidates`/
`candidateNames` stay plain stored fields, not derived from a real relation yet — commented in
`schema.prisma` so whichever module builds Candidates next doesn't have to rediscover that gap.

**Enum wire format, the M2 lesson applied consistently rather than value-by-value.**
`JobStatus` (`Open`/`Draft`/`Paused`/`Closed`) has no punctuation — zero-translation member
names, like `CompanyPlan`. `WorkMode`/`EmploymentType` each contain at least one hyphenated
value (`On-site`, `Full-time`, `Part-time`) that can't be a Prisma identifier — rather than
translating only the problem values (which is exactly the half-translated shape that produced
M2's bug), **every value in both enums** is SCREAMING_SNAKE + `@map`, even the ones
(`Remote`/`Hybrid`/`Contract`/`Internship`) that technically didn't need it. The FE translates
both at exactly one boundary (`features/admin/jobs/api.ts`, via a new shared `createEnumMap`
helper also used for `StaffRole`).

**Endpoints** (`JobsController`, `@RequireType('STAFF', 'PLATFORM_OPERATOR')` at the class
level, `@RequireType('STAFF')` overriding on every write method):

| Route | Behavior |
| --- | --- |
| `GET /jobs` | `STAFF` forced to `req.user.companyId`; any client `?companyId` ignored. `PLATFORM_OPERATOR` must supply `?companyId` (400 without it) — an operator has no company of its own. Optional `?status=`. |
| `GET /jobs/:id` | Same scoping; 404 (not 403) if the id doesn't belong to the resolved company — doesn't confirm another company's job even exists. |
| `POST /jobs` | `STAFF` only. `companyId` always `req.user.companyId`, never a body field. |
| `PATCH /jobs/:id` | `STAFF` only, partial update — powers both the edit form and "close job" (`{ status: 'Closed' }`) alike. |
| `POST /jobs/:id/duplicate` | `STAFF` only — server-side clone (new id, `" (Copy)"` suffix, reset to `Draft`, `candidates`/`candidateNames` zeroed), so the FE never reconstructs a full row from a partial read. |

**Seed** (`prisma/seed.ts`) gained all 24 mock rows from `web/…/jobs/data/jobs.ts` (that file
is now deleted FE-side), assigned to `CO-1`/`CO-2` exactly as the mock split them, wire-enum
values applied. No natural unique business key to `upsert` against, unlike companies (slug)
and users (email) — guarded by a `prisma.job.count()` check instead (skip the whole seed
block if any job already exists), since this is a one-shot dev bootstrap, not a repeated
migration.

**`AuthModule` had to become `@Global()`**, re-exporting `PassportModule` — every resource
module's `JwtAuthGuard` needs `PassportModule`'s `AuthModuleOptions` provider to construct,
and every resource module uses that guard, so this is cross-cutting infrastructure the same
way `PrismaModule` already is, not something to re-import into every future `<Resource>Module`
by hand. Discovered via `Test.createTestingModule` failing to resolve `JobsModule`'s guard
dependency — would have hit the same wall on the very next resource module if fixed locally
instead of at the root.

**e2e test-file parallelism turned out to be a real flake source, unrelated to any logic
bug.** Adding a third `*.e2e-spec.ts` file gave vitest enough test files to actually schedule
concurrent workers, and each spec spins up a full Nest app + real Postgres connections + CPU-
heavy argon2 hashing — running that concurrently across files produced a reproducible-but-
misleading failure (a correct-password login getting a stray 401) that looked like an auth
regression and wasn't one. Fixed with `fileParallelism: false` in `vitest.config.e2e.ts` —
these specs share one real dev database, not an isolated instance per run, so they were never
meant to race each other anyway. Confirmed by reproducing the flake, then eliminating it with
just that one config change and nothing else.

**A real bug the backend side of this pass didn't cause but exposed**: the FE's `apiFetch`
never attached the access token to outgoing requests (only `logout()` had ever manually added
one). Every guarded endpoint correctly 401'd, which is exactly what surfaced the FE-side gap —
see doc 1's M14 for the fix (a token mirror in the FE's `api-client.ts`). Backend-side, this
confirms the guards are doing their job; nothing to fix here.

---

## 9. M4 — `Job.requirements` field (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, `test:e2e`
(11/11 passing across all 3 spec files; `jobs.e2e-spec.ts`'s `validJobPayload` fixture updated
to include `requirements`, since the field is required on `CreateJobDto`, not optional), plus
a live `curl` pass against the running dev server (create → get → patch → duplicate) confirming
`requirements` round-trips correctly and survives `duplicate`'s server-side clone. See doc 1's
M15 for the FE half of this same pass (display treatment, the new list-input component).

`requirements String[] @default([])` added to `Job`, same shape and same validators as `tags`
(`@IsArray() @IsString({ each: true }) @ArrayMaxSize(20)` on both `CreateJobDto` and
`UpdateJobDto`). No enum-wire-format work needed — plain strings, not a Prisma enum, so none of
the M2/M14 translation lessons apply here. `JobsService.create` and `.duplicate` both pass it
through the same way they already do `tags`; `.update` needed no code change since it already
forwards the whole (now-widened) `UpdateJobDto` straight into `prisma.job.update`.

**Seeding the 24 existing rows needed a backfill, not a plain re-seed.** `prisma/seed.ts`'s
`JOBS` array gained a `requirements` value per row (empty on the 3 `Draft` rows, on purpose —
gives the FE's new list UI an empty state to show), but the seed script's own guard
(`prisma.job.count() === 0`) skips the insert entirely once rows already exist, so re-running
`prisma db seed` against the dev DB did nothing. **A full `prisma migrate reset` was
deliberately avoided**: the dev DB also held a real, non-seed row from earlier manual app
testing, and a reset would have destroyed it silently. Instead, a one-off script (matched
existing rows to `JOBS` by title, updated `requirements` in place, left non-matching rows
alone, deleted after use) backfilled the 24 seed rows without touching anything else. Worth
remembering as the general pattern once seed data changes shape after the DB already has rows
that might not all be seed rows: match-and-update, not reset.

---

## 10. M5 — Candidates: second resource module (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, a new
`test/candidates.e2e-spec.ts` (6 specs — anonymous rejection, create-always-starts-Applied,
cross-company list scoping, PATCH advancing stage + bumping `lastActivity` + cross-company
denial, invalid-enum rejection, platform-operator `?companyId` requirement and read-only
restriction), 17/17 e2e specs passing across all 4 files. Also a live `curl` pass against the
running dev server (list → create → advance stage → reject) using the exact wire shapes the
FE's new `candidates/api.ts` sends. Requested as "Candidates as the second resource module,"
the explicit next step both docs' own "Next" sections had been pointing at since M3/M14 — see
doc 1's M16 for the FE half (thirteen consumer files, not just the grid — the same lesson M14
already taught about "the jobs module" actually meaning six other files).

**`Candidate` model**, company-scoped (`@@index([companyId])`) exactly like `Job`. `role`/
`department` stay plain string fields matching a `Job.title` by convention, **not a foreign
key** — same string-matching convention the FE mock already used, and the same "not solved
here" gap `Job.candidates`/`candidateNames` already carries (see M3's schema comment). A real
`Candidate.jobId` relation, and deriving `Job.candidates`/`candidateNames` from it instead of
storing them denormalized, is still open — flagged again here rather than solved, since
building it now would have meant redesigning `Job` in the same pass as building `Candidate`,
a bigger scope than "reuse the Jobs shape" asked for.

**Two enums, one already zero-translation, one not** — same M14 lesson, applied without
re-deriving it:

- `PipelineStage` (`Applied`/`Screening`/`Interview`/`Offer`/`Hired`/`Rejected`) has no spaces
  or hyphens — direct member names, no `@map`, same as `JobStatus`.
- `CandidateSource` has two of five values with a space (`Careers page`, `Job board`) — every
  value goes SCREAMING_SNAKE + `@map`, consistently, not just the two that need it (the
  `WorkMode`/`EmploymentType` rule). Translated at exactly one FE boundary
  (`candidates/api.ts`, via the same `createEnumMap` helper).

**No dedicated "advance stage"/"reject" endpoints — one generic `PATCH` covers both.**
`CandidatesService.update` unconditionally sets `lastActivity: new Date()` on every call,
regardless of which fields changed, which is what lets the FE's `useAdvanceStage`/
`useRejectCandidate` be thin wrapper hooks over `useUpdateCandidate` (computing the next stage
client-side, then sending `{ stage: 'Screening' }` etc.) instead of needing their own routes —
the same shape `useCloseJob` already used over `useUpdateJob` for `Job`. `rating` and `owner`
are both on `UpdateCandidateDto` too, for symmetry with every other field, even though nothing
in the FE mutates `rating` yet (it's seed-only, display-only today — same "expose it anyway"
call `UpdateJobDto` already made for fields without a dedicated action).

**One real lint fix worth remembering**: `{ ...dto, lastActivity: new Date() }` in
`CandidatesService.update` triggered `no-misused-spread` (oxlint) — spreading a
`class-validator` DTO instance loses its prototype. Fixed by writing the update's `data` object
field-by-field instead of spreading `dto` (Prisma already treats an explicit `undefined` field
as "don't touch this column," same as the implicit-partial `data: dto` pattern `JobsService`
uses elsewhere) — worth reaching for this shape first, not `{ ...dto, ... }`, on any future
service method that needs to layer a computed field onto a DTO.

**Seed**: `prisma/seed.ts` gained all 30 mock rows from
`web/…/candidates/data/candidates.ts` (deleted FE-side, same as `jobs.ts` was in M3), source
values translated to wire form, guarded by the same `prisma.candidate.count()` one-shot check
`Job` uses.

---

## 11. M6 — Interviews: third resource module (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, a new
`test/interviews.e2e-spec.ts` (6 specs — anonymous rejection, create-always-Scheduled-with-
zero-scorecards, cross-company list scoping, PATCH reschedule resetting status + scorecards +
cross-company denial, invalid-enum rejection, platform-operator `?companyId` requirement and
read-only restriction), 23/23 e2e specs passing across all 5 files. Also a live `curl` pass
against the running dev server (list → create → reschedule → cancel) using the exact wire
shapes the FE's new `interviews/api.ts` sends. Requested by name — "docs ထဲကအတိုင်းလုပ်ပေါ့ကွာ"
("just do it per the docs"), i.e. follow the order both docs' own "Next" sections already laid
out, after the user asked whether to reprioritize Settings' Team/Roles first and was talked
through the trade-off. See doc 1's M17 for the FE half.

**First resource module that's company-scoped from day one, not retrofitted.** Unlike the FE
mock (`Interview` had no `companyId` at all — Interviews was still globally scoped per M8's
pause), the real model carries `companyId` + `@@index([companyId])` from the start, matching
`Job`/`Candidate`. This isn't a new design call — both docs' own "Next" notes already said
Interviews should be scoped "the same order M6's plan laid out" once its turn came; M6 backend
just carries that out rather than re-deciding it. `candidateName`/`role`/`panel` stay plain
denormalized strings (not foreign keys to `Candidate`/`User`), the same "not solved here" call
`Candidate.role`/`Job.candidateNames` already made.

**Three enums, all three needing the M14 treatment — the first resource with none exempt.**
`InterviewStatus` (`Awaiting feedback`, `No-show`), `InterviewType` (`Phone screen`, `System
design`, `Culture fit`, `Final round`), and `InterviewMode` (`On-site`) each have at least one
multi-word value, so — consistently, not value-by-value — every member in all three goes
SCREAMING_SNAKE + `@map`, even `InterviewType.TECHNICAL`/`InterviewMode.VIDEO`/`PHONE`, which
technically didn't need it. Translated at one FE boundary (`interviews/api.ts`), same
`createEnumMap` helper as everywhere else.

**No server-side "reset on reschedule" logic — the FE sends the full end state in one `PATCH`.**
The mock's `rescheduleInterview` unconditionally reset `status` to `Scheduled` and
`scorecardsSubmitted` to `0` whenever a slot changed. Rather than replicating that as special-
case service logic (`if scheduledAt present, also reset these other two fields`), the FE's
`useRescheduleInterview` wrapper just sends `{ scheduledAt, durationMins, status: 'Scheduled',
scorecardsSubmitted: 0 }` as one generic `PATCH` — `InterviewsService.update` stays a plain
partial update, identical in shape to `JobsService.update`, with no field-specific behavior at
all. Keeps the "one generic PATCH covers every action" rule (also true of `close`/`advance-
stage`/`reject`) from growing exceptions.

**`scheduledAt` is the first client-supplied date-time this API parses** (`Job.postedAt`/
`Candidate.lastActivity` are both server-generated only). The FE sends a naive string with no
timezone offset (`${date}T${time}:00`, e.g. `2026-10-01T10:00:00`) — `new Date(...)` on the
server parses that using **the server's own local timezone**, not the browser's. Functionally
correct in this dev setup only because the FE dev server and API dev server run on the same
machine (same local timezone on both ends of the round trip); a real deployed setup with the
API and its browsers in different timezones would show the wrong clock time. Not fixed here —
flagged as a real gap, not a new one this pass invented: the mock already called `scheduledAt`
a "local" string without ever saying whose local, so this was latent in the FE-only era too,
just never reachable until a real client/server boundary existed to expose it.

**Seed**: `prisma/seed.ts` gained all 26 mock rows from `web/…/interviews/data/interviews.ts`
(deleted FE-side, same as `jobs.ts`/`candidates.ts`), each row's `companyId` derived from
`JOBS` by the same role-equals-job-title convention the mock's own dashboard/matching modules
already relied on (the mock itself carried no `companyId` to copy), `type`/`status`/`mode`
translated to wire form, guarded by the same `prisma.interview.count()` one-shot check.

---

## 12. M7 — Offers: fourth resource module (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, a new
`test/offers.e2e-spec.ts` (6 specs — anonymous rejection, create-always-Draft-with-zero-
approvals, cross-company list scoping, PATCH moving an offer through the approval chain +
cross-company denial, invalid-enum rejection, platform-operator `?companyId` requirement and
its read-only restriction), 29/29 e2e specs passing across all 6 files. Also a live `curl` pass
against the running dev server (list → create → request-approval → withdraw) using the exact
wire shapes the FE's new `offers/api.ts` sends. Requested by name, following the module order
both docs' own "Next" sections had committed to since M6/M7 of doc 1 (Job → Candidate →
Interviews → Offers → Onboarding) — see doc 1's M18 for the FE half.

**`Offer` model**, company-scoped (`@@index([companyId])`) from day one, same as `Interview` —
not retrofitted like `Job`/`Candidate` had to accept. `candidateName`/`role`/`department` stay
plain denormalized strings, the same "not solved here" call every prior module made;
`approvers` stays a plain string array, the same convention `Interview.panel` already
established.

**One enum, needing the same treatment as every enum since Interviews.** `OfferStatus` has
seven values and only `Pending approval` has a space — but following the WorkMode/
EmploymentType rule, every value goes SCREAMING_SNAKE + `@map`, consistently, not just the one
that strictly needs it (`DRAFT @map("Draft")`, `PENDING_APPROVAL @map("Pending approval")`, …).
Translated at one FE boundary (`offers/api.ts`), same `createEnumMap` helper as everywhere else.

**`currency` is a real stored column, not a hardcoded constant** — `String @default("USD")`,
never client-settable on create or update. Every seeded/created row is `"USD"` today, same as
the FE mock; kept as a column so a second currency is a data change later, not a schema change.

**`updatedAt` uses Prisma's `@updatedAt` instead of application code setting it.** The mock's
`addOffer`/`requestApproval`/`withdrawOffer` each hand-wrote `updatedAt: todayLocal()` on every
mutation; here the column is declared `DateTime @updatedAt` and Prisma bumps it automatically on
every `.update()` call (and accepts an explicit value on `.create()`/`createMany`, which is how
the seed preserves the mock's own historical dates). No service-layer code sets it at all —
simpler than replicating the mock's manual bookkeeping, and can't drift out of sync with it.

**No dedicated approve/withdraw endpoints — one generic `PATCH` covers both, same shape as
`InterviewsService.update`.** The FE's `useRequestApproval`/`useWithdrawOffer` each send a plain
`{ status: ... }` through `UpdateOfferDto`; `OffersService.update` has no status-specific
branching at all. Keeps the "one generic PATCH covers every one-field action" rule (`close`/
`advance-stage`/`reject`/`cancel`/`reschedule`) from growing an exception for offers.

**Seed**: `prisma/seed.ts` gained all 24 mock rows from `web/…/offers/data/offers.ts` (deleted
FE-side, same as the three prior modules), each row's `companyId` derived from `JOBS` by the
same role-equals-job-title convention `INTERVIEWS` already used (the mock carried no
`companyId` either), `status` translated to wire form, `updatedAt` seeded from the mock's own
dates (see above), guarded by the same `prisma.offer.count()` one-shot check.

**What still stays mocked, called out on purpose:**

- Onboarding is the only entity left in the module-by-module plan; Analytics keeps its own
  separate mock dataset regardless of that plan (see doc 1's own open question on it).
- `candidateName`/`role`/`department`/`approvers` are all still plain strings, not real foreign
  keys — same "not solved here" call every prior module made.

---

## 13. M8 — Hires: fifth and final resource module (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, a new
`test/hires.e2e-spec.ts` (6 specs — anonymous rejection, create-always-Pre-boarding-with-
nothing-completed, cross-company list scoping, PATCH retrying HRIS sync and cancelling
onboarding plus cross-company denial, invalid-enum rejection, platform-operator `?companyId`
requirement and its read-only restriction), 35/35 e2e specs passing across all 7 files. Also a
live `curl` pass
against the running dev server (list → create → retry-hris-sync → cancel) using the exact wire
shapes the FE's new `onboarding/api.ts` sends. Requested by name, closing out the module order
both docs' own "Next" sections had committed to since M6/M7 of doc 1 (Job → Candidate →
Interviews → Offers → Onboarding) — see doc 1's M19 for the FE half. **Every entity in the FE's
data model sketch (doc 1 §4) now has a real, company-scoped backend.**

**`Hire` model**, company-scoped (`@@index([companyId])`) from day one, same as
`Interview`/`Offer`. Route is `/hires` (plural of the Prisma model name, `Hire`), matching the
convention every other module used (`/jobs`, `/candidates`, `/interviews`, `/offers`) rather
than `/onboarding`, which names the FE's *page*, not the entity. `name`/`role`/`department`
stay plain denormalized strings, the same "not solved here" call every prior module made.

**Two enums, both needing the full treatment.** `OnboardingStatus` has three of six values with
a space or hyphen (`Pre-boarding`, `In progress`, `Ready for day one`); `HrisSync` has one
(`Not started`). Following the WorkMode/EmploymentType rule, every value in both enums goes
SCREAMING_SNAKE + `@map`, consistently, including the three/three values that technically
didn't need it. Translated at one FE boundary (`onboarding/api.ts`), same `createEnumMap`
helper as every other module.

**No dedicated retry-sync/cancel endpoints — one generic `PATCH` covers both**, same shape as
every prior module's one-field actions. The FE's `useRetryHrisSync`/`useCancelOnboarding` each
send a plain `{ hrisSync: ... }` or `{ status: ... }` through `UpdateHireDto`; `HiresService.update`
has no state-specific branching at all.

**Seed**: `prisma/seed.ts` gained all 22 mock rows from `web/…/onboarding/data/hires.ts`
(deleted FE-side, same as every prior module), each row's `companyId` derived from `JOBS` by
the same role-equals-job-title convention `INTERVIEWS`/`OFFERS` already used (the mock carried
no `companyId` either), `status`/`hrisSync` translated to wire form, guarded by the same
`prisma.hire.count()` one-shot check.

**What still stays mocked, called out on purpose:**

- Analytics keeps its own separate mock dataset by deliberate design (see doc 1's open question
  on it) — not an unbuilt resource module, unlike everything above it.
- `name`/`role`/`department` are still plain strings, not real foreign keys — same "not solved
  here" call every prior module made.
- The Settings → HRIS Integration screen's own "retry" simulation (`IntegrationsPage`,
  `web/…/settings/integrations-page.tsx`) still doesn't call this API — it now *reads*
  company-scoped `Hire` data via `useHires` instead of a mock array, but its retry button still
  only mutates a page-local state overlay, exactly as flagged by the mock's own `TODO(api)`
  comment. See doc 1's M19 for why that overlay is now a small diff on top of the real fetch
  rather than a full local copy.

---

## 14. M9 — Settings → Team and roles: built on the existing `User` table (2026-09-21)

Verified: `npx prisma migrate dev`/`generate` clean, `npm run build`/`lint`, a new
`test/users.e2e-spec.ts` (7 specs — anonymous rejection, invite-always-Invited, cross-company
list scoping, PATCH role change plus cross-company denial, invalid-enum rejection on both
invite and update, a signed-in non-admin's invite/update rejected with 403, platform-operator
`?companyId` requirement and its read-only restriction, and an integration test proving
deactivation actually blocks the next login), 43/43 e2e specs passing across all 8 files. Also a
live `curl` pass against the running dev server (list → invite → role-change → deactivate →
non-admin-rejected) using the exact wire shapes the FE's new `settings/team-api.ts` sends.
Requested by name, the natural next step once the five-entity module-by-module plan (M3–M8)
was done — see doc 1's own "Next" note after M19 and doc 1's M20 for the FE half.

**Not a new Prisma model — the first module built directly on `User`.** `Company profile` and
every prior resource module got a model of its own; a company's staff roster is already the
`User` rows with `type: STAFF` created back in M1's auth pass. `UsersModule` existed already
(internal-only, exporting `UsersService` for `AuthModule`'s use) but had no controller — this
pass adds one (`UsersController` at `/users`) and extends `UsersService` with `listStaff`/
`findStaffMember`/`invite`/`update`, alongside its pre-existing `findByEmail`/`findById`/
`bumpTokenVersion` (still used internally by `AuthService`, untouched).

**Every response is a hand-built `StaffMember` projection, never the raw Prisma `User` row** —
the first resource module where this matters, since `User` carries `passwordHash`/
`tokenVersion`, which must never leak over HTTP. Every other module's service could return
`prisma.<model>.findMany(...)` directly because none of those rows held a secret.

**Real `ADMIN`-only enforcement, the first use of `@RequireStaffRole` outside its own
definition.** `StaffRoleGuard`/`@RequireStaffRole` were built in M1 "for future resource
controllers to use" and had never been consumed by one — `GET /users` (list/read) stays open to
any signed-in `STAFF`, since every Owner/Approvers/Panel/Hiring-manager picker across
Candidates/Offers/Interviews/Onboarding/Jobs needs the roster regardless of the caller's own
role, but `POST /users` (invite) and `PATCH /users/:id` (role change, deactivate) now require
`@RequireStaffRole('ADMIN')`, matching the permissions legend the Team screen has displayed
since it was still a mock ("Admin: Full access, including settings..."). A non-admin `STAFF`
session gets a real `403`, not a UI-only hidden button — the FE doesn't pre-check the caller's
own role before showing Invite/role-`Select`/Deactivate, so a non-admin sees the controls and
gets a real rejection if they use them, the same "backend correctly rejects, FE doesn't always
preemptively hide" gap already accepted for the `AdminSidebar` company switcher (doc 1 §3.3).

**Invited members get a real, log-in-capable `User` row with a password nobody knows, not an
invitation record.** There's no email system in this app to send an accept-link through — the
same gap already flagged for password reset since M1. Rather than invent a separate
not-yet-a-real-account "invitation" concept, `UsersService.invite` creates the row outright
(`type: STAFF`, `status: 'Invited'`, the given `staffRole`/`companyId`) with a password hashed
from 32 random bytes nobody has ever seen. It's structurally identical to a real teammate's row
and genuinely cannot be logged into — status `Invited` says that honestly rather than pretending
sign-in already works. A real accept-invite flow (a link that lets the invitee set their own
password) is future work, same bucket as password reset.

**Deactivation has real teeth, not just a status label.** `AuthService.login` already had `if
(user.status === 'Deactivated') throw UnauthorizedException(...)` since M1 — nothing new there,
just newly reachable now that something can set that status for real. What is new:
`UsersService.update` also increments `tokenVersion` whenever `status` transitions to
`'Deactivated'`, ending any session already signed in immediately, the same revocation
`AuthService.logout` performs on demand. This isn't a client-suppliable DTO field — it's a
server-side side effect of the status transition, the one deliberate exception to every other
module's "no special-case logic in a generic PATCH" rule, justified because only the server can
safely invalidate tokens.

**`User` gained a real `lastLoginAt: DateTime?` column**, set in `AuthService.login()` on every
successful sign-in. The mock's own comment on `lastActive` already anticipated this ("a real API
would send a timestamp") — this closes that gap rather than leaving `lastActive` a permanently
fake label. Null means never logged in, matching an `Invited` member with no accepted session
yet. The FE formats this into the loose relative labels (`'Today'`, `'3 days ago'`, …) the mock
used to hardcode — see doc 1's M20.

**Two enums, one of which was a translation gap since M2 that nothing had actually
exercised.** `AccountStatus` is zero-translation (unchanged since the M2 fix). `StaffRole` has
been SCREAMING_SNAKE + `@map` since M1 ("Hiring manager" has a space) — flagged in every doc
since as "a real translation gap, just not one [any] pass needed to close" because nothing
displayed a staff member's role anywhere. This is the first pass that actually needs it; closed
at the FE's `team-api.ts` boundary with the same `createEnumMap` helper as every other module.

**What still stays mocked, called out on purpose:**

- Settings' other two sections that shared `data/workspace.ts` with Team — Pipeline stages and
  Templates — are untouched, still mock, not part of this request.
- **Superseded by M10 below.** No accept-invite flow existed at the end of this pass; M10, the
  very next pass, built one.
- "Edit profile" on the Team row-actions menu is still inert (`disabled`) — no extended profile
  fields exist to edit. "Resend invite" is real as of M10.
- Self-deactivation (an admin deactivating their own account) isn't specially guarded against,
  on either side — not asked for, and no other module in this app adds validation beyond what
  was actually requested either.

---

## 15. M10 — Mail via Resend, and a real accept-invite flow (2026-09-21)

Verified: `npx prisma migrate deploy` (see the note below on why not `migrate dev`) clean,
`npm run build`/`lint`, `test/users.e2e-spec.ts` gained 4 more specs (invite emails a working
accept-invite link and the invitee can log in after accepting; a garbage token is rejected;
`resend-invite` rotates the token, invalidating the old one; `resend-invite` requires `ADMIN`
and only works on a still-`Invited` member), 47/47 e2e specs passing across all 8 files. Also a
live `curl` pass against the running dev server that walked the entire loop for real: invite →
read the accept-invite link straight out of the dev-mail console log (no `RESEND_API_KEY`
configured locally) → accept it → log in with the new password. Requested by name, the direct
follow-up to M9's own "what still stays mocked" note.

**`MailModule`/`MailService` are new, global infrastructure (`@Global()`, same pattern as
`PrismaModule`)** — one `send({to, subject, html, text})` method every module can inject without
importing anything. Backed by the official `resend` npm package. **`RESEND_API_KEY` unset (the
`.env`/`.env.example` default) means dev/test mode: mail is logged via Nest's `Logger`, never
sent** — the same "leave it blank in dev" convention this app's other optional integration
(Observe's `appKey`/`appSecret`) already uses, and specifically requested in this form. A send
failure is caught and logged inside `MailService.send` itself, never thrown up to a caller — a
delivery failure shouldn't undo a DB write (an invite, a resend) that already succeeded, and
"Resend invite" already exists as the recovery path. `MAIL_FROM` defaults to Resend's own shared
test sender (`onboarding@resend.dev`), which needs no domain verification, so mail works the
moment a real API key is added with zero other setup.

**Invited members now get a real accept-invite token, not just a `status`.** `User` gained
`inviteTokenHash: String? @unique` and `inviteTokenExpiresAt: DateTime?`. Only the *hash* of the
raw, 32-random-byte token is ever stored (`src/users/invite-token.ts`, shared by `UsersService`
— which mints tokens — and `AuthService` — which must hash an incoming one identically to look
it up) — same principle as a password hash, though a fast SHA-256 is sufficient here since the
input is already high-entropy, not a low-entropy secret to defend with a slow hash. `@unique` is
safe on a nullable column; Postgres never treats two `NULL`s as colliding, so every
never-invited or already-accepted row (the overwhelming majority) coexists fine.

**`UsersService.invite` and the new `resendInvite` both mint a token and email it** —
`POST /users/:id/resend-invite` (`ADMIN`-only, same guard as `invite`/`update`) rotates to a
fresh token, invalidating whatever the previous email's link pointed to, since only one hash is
ever stored per user. Returns `400` if the target isn't still `Invited` (an already-active
member has nothing to resend).

**`POST /auth/accept-invite` is new and public** (no `JwtAuthGuard`, same as `register`/`login`)
— `AuthService.acceptInvite` hashes the incoming token, calls `UsersService
.findByValidInviteToken` (a point lookup on the unique hash column, already filtering out
expired tokens), and on a hit sets a real password, flips `status` to `'Active'`, and clears both
token fields so the link can't be replayed — then logs the invitee in immediately, ending in a
full `AuthResult` exactly like `registerCandidate`/`registerEmployer` do, not a redirect back to
`/login`. An invalid or expired token surfaces as the same generic "invalid or has expired" `401`
either way — no separate "expired" vs. "wrong" distinction, same as a failed login never says
which half was incorrect.

**A real non-interactive-migration wrinkle, worth remembering.** `prisma migrate dev` refuses to
run at all in a non-interactive shell the moment it has anything to warn about — here, the new
`@unique` constraint on a column that could theoretically hold duplicates (it can't in practice,
since existing rows are all `NULL`, but Prisma warns anyway) — and there is no flag to
force past that prompt. Worked around by writing the migration SQL by hand (matching the exact
`ALTER TABLE`/`CREATE UNIQUE INDEX` shape `prisma migrate dev` itself generates elsewhere in this
project) into a new timestamped `prisma/migrations/<ts>_<name>/` folder, then applying it with
`prisma migrate deploy` — which doesn't do the interactive diff/warning dance at all, only
applies whatever migrations exist on disk. Worth reaching for this pattern again rather than
re-discovering the same dead end if a future schema change trips the same warning.

**What still stays mocked, called out on purpose:**

- "Edit profile" on the Team row-actions menu is still inert — no extended profile fields exist
  to edit, unrelated to mail/invites.
- No rate limiting on `POST /auth/accept-invite`, `/auth/forgot-password`,
  `/auth/reset-password`, or the invite-sending endpoints — a large volume of requests could
  exhaust the mail-sending quota or hammer the DB. Not asked for, no other endpoint in this API
  has rate limiting either.

---

## 16. M11 — A real password-reset flow (2026-09-21)

Verified: `npx prisma migrate deploy` (same non-interactive-migration workaround M10 hit — see
below) clean, `npm run build`/`lint`, `test/auth.e2e-spec.ts` gained 3 more specs (a full
forgot-password → reset-password → log-in-with-the-new-password loop that also confirms the old
password is rejected and a refresh cookie issued *before* the reset stops working; a forgotten
email that doesn't exist reports the same 200 without sending mail; a garbage reset token is
rejected), 50/50 e2e specs passing across all 8 files. Also a live `curl` pass against the
running dev server that walked the entire loop for real: `forgot-password` → read the reset link
straight out of the dev-mail console log → `reset-password` → confirm the old password now fails
and the new one works — then reset the seeded admin account back to its documented
`Password123!` afterward so the seed data stays as every other doc/session expects it. Requested
by name, picked from the punch list M10 left open.

**`invite-token.ts` is now `src/users/security-token.ts`, generalized rather than duplicated.**
The hashed/expiring/single-use token shape M10 built for invites is exactly what a reset token
needs too — only the TTL differs (invites: 7 days: resets: 1 hour, short on purpose since a
reset link grants an immediate session same as an invite does). `generateSecurityToken(ttlMs)`
and `hashSecurityToken(raw)` now take the TTL as a parameter instead of baking in the invite-only
7-day constant; `INVITE_TOKEN_TTL_MS`/`RESET_TOKEN_TTL_MS` are both exported from the same file.
`UsersService` is the only importer, same as before the rename — `AuthService` still never
touches the hashing directly, going through `UsersService`'s lookup methods instead.

**`User` gained `resetTokenHash: String? @unique` and `resetTokenExpiresAt: DateTime?`** — the
same nullable-`@unique`-is-safe reasoning as `inviteTokenHash` (Postgres never treats two `NULL`s
as colliding). `UsersService` gained three methods mirroring the invite trio exactly:
`requestPasswordReset(email)` (silently does nothing for an unknown email — the anti-enumeration
guarantee lives here, not in the controller, so it can never leak through either endpoint),
`findByValidResetToken(rawToken)`, and `resetPassword(id, passwordHash)`. The last one also bumps
`tokenVersion`, something the invite trio's `acceptInvite` doesn't need (there's no prior session
to revoke on someone's very first login) — a reset is itself a signal that whatever was signed
with the old password shouldn't be trusted anymore, so every other refresh token issued before
the reset stops working immediately, the same revocation `logout` and Team's "Deactivate" already
perform.

**`POST /auth/forgot-password` and `POST /auth/reset-password` are both new and public**, same
`JwtAuthGuard`-free shape as `register`/`login`/`accept-invite`. `forgot-password` always returns
`200` with the same generic message regardless of whether the email exists — `AuthService
.forgotPassword` never even branches on the lookup result, it just awaits `UsersService
.requestPasswordReset` and returns, so there's no code path where the response could differ.
`reset-password` mirrors `accept-invite` closely: hash the new password, hand the write to
`UsersService`, sign the caller in immediately with a full `AuthResult` — same "ends in a session,
not a redirect to `/login`" shape, and the same generic "invalid or has expired" `401` for a bad
or replayed token, no separate "expired" vs. "wrong" message.

**Hit the same non-interactive-migration wrinkle M10 already documented** — `prisma migrate dev`
refused again, for the same reason (a new `@unique` column). Same workaround: hand-wrote
`prisma/migrations/20260921100000_add_user_reset_token/migration.sql` matching the shape Prisma
itself generates, applied with `prisma migrate deploy`. Exactly the reuse M10's note hoped for.

---

## 17. M12 — `createdAt` on every resource, so Analytics can read real data (2026-09-21)

Verified: `prisma migrate dev` clean this time (a plain `ADD COLUMN ... DEFAULT now()` triggers
none of M10/M11's non-interactive warnings — no `@unique`, no data-loss risk), `npm run
build`/`lint`, `test:e2e` unaffected (50/50, same specs as M11 — nothing here is covered by an
e2e spec since it's schema-plus-seed, not new API surface), a live `curl` pass confirming the
resulting date spread looks right, and a parallel Python re-implementation of the FE's analytics
math run against real fetched CO-1 data to sanity-check the numbers before trusting the TS. See
doc 1's M24 for the FE half — this pass exists to unblock that one, not as a standalone ask.

**`Job`, `Candidate`, `Interview`, `Offer`, `Hire` all gained a plain `createdAt DateTime
@default(now())`.** None of the five previously had *any* creation timestamp (`Job.postedAt`,
`Interview.scheduledAt`, `Offer.updatedAt`, `Candidate.lastActivity` are all real fields but none
of them mean "when was this row created") — Analytics needs one to filter by date range at all,
and the gap was invisible until an actual date-range filter needed real data to filter.

**Existing rows needed a *backfill*, not a truncate-and-reseed** — the dev DB had drifted past
the original seed literal (27 jobs vs. 24 in `JOBS`, 32 candidates vs. 30 in `CANDIDATES`, etc.),
meaning real rows existed that weren't in `seed.ts` at all — almost certainly created by hand
while testing the real app, per the standing caution in this doc's own verification section about
not assuming a row is safe to discard. Wiping and reseeding would have destroyed that. Instead: a
one-off script (run once via `tsx`, not committed) applied the *same* stage/status-based
`createdAt` heuristic `seed.ts` now uses for fresh inserts, driven by each row's own current
`stage`/`status`/timestamp fields — so it worked identically on seed-original and hand-added rows
alike, needing no matching against the seed literal at all.

**The `createdAt` heuristic (in `seed.ts`, reused by the backfill) treats "live" and "resolved"
records differently, on purpose.** A candidate still `Applied`/`Screening`/`Interview`/`Offer`, an
offer still `Draft`/`Pending approval`/`Sent`, or a hire still onboarding *is* the current
pipeline — its `createdAt` sits a small, stage-appropriate distance before whatever timestamp it
already carries (or before "now," for hires — see the next paragraph). A `Hired`/`Rejected`
candidate, a decided (`Accepted`/`Declined`/`Expired`/`Withdrawn`) offer, or a `Completed` hire
represents a *closed-out* pipeline run, which realistically accumulates over a much longer window
— those get a larger base offset plus a running per-row stagger, so resolved records land across
many different months instead of clustering near today. That spread (roughly a year, for
candidates) is what gives doc 1's M24 "Last 6 months" vs. "Last 12 months" filter genuine
variation instead of showing identical numbers either way.

**A real bug, caught by the same `curl`-plus-parallel-check discipline this doc's verification
section already asks for**: the first backfill pass silently clobbered every `Offer.updatedAt`.
`Offer.updatedAt` carries `@updatedAt`, which Prisma Client re-stamps to "now" on *every*
`.update()` call — including one that only touches `createdAt`. Since `updatedAt` is what the
Offers grid shows as "last updated," and what `acceptRatePct` filters by, this silently corrupted
real state, not just seed data. Fixed by recovering the 24 seed rows' original `updatedAt` values
from `seed.ts`'s own `OFFERS` literal and restoring them via `$executeRaw` (raw SQL bypasses
Prisma Client's `@updatedAt` middleware entirely, unlike `.update()`) — matched by `(companyId,
candidateName, role, department, status)`, which was unique enough across the seed set. One
hand-added offer outside the seed literal couldn't be recovered this way (its original
`updatedAt` was never known) and was left as whatever the accidental touch left it at. **Worth
remembering for any future backfill**: a `.update()` call touches *every* `@updatedAt` field on
that row it runs against, not just the fields named in `data:` — check the schema for `@updatedAt`
before writing a backfill loop, or use `$executeRaw` from the start if the model has one.

**A second, milder tuning bug, also caught before trusting the numbers**: the first version of
the non-`COMPLETED` hire offset subtracted a small, fixed number of days from `startDate` — but
`startDate` is very often in the *future* for a hire still onboarding, so `startDate − offset`
frequently still landed after "now" and got clamped down to "today," collapsing most live hires
onto the same date instead of spreading them out. Fixed by anchoring the live-hire offset on `now`
instead of `startDate` (with a rotating per-row stagger), which can never land in the future
regardless of how far out `startDate` is.

---

## 18. M13 — `Company` itself becomes a real, editable resource (2026-09-21)

Verified: `npm run build`/`lint`, `test/companies.e2e-spec.ts` is new (8 specs: admin
read/update of their own company, `403` reading or editing another company, `403` for a
non-admin `STAFF` trying to write (still allowed to read), `403` for a staff admin trying to
change `plan`/`status`, a `careersSlug` conflict check that still allows keeping the current
slug, and the `PLATFORM_OPERATOR`-only list plus its read/update-any-company access), 58/58
e2e specs passing across all 9 files. Also a live `curl` pass against the running dev server
exercising every path by hand: an admin editing their own profile then having it rejected for
`status`/`plan`, an operator listing every company and suspending/reactivating one — each write
undone afterward so the seed data it ran against stays as this doc describes it. Requested by
name, continuing straight from M12.

**`Company` had no resource module at all until now** — every other entity (`Job`, `Candidate`,
`Interview`, `Offer`, `Hire`, and `User` via M9's Team and roles) had one; the tenant record
itself was only ever created (`POST /auth/register/employer`) or implicitly read through the JWT
payload, never listed, fetched, or edited over HTTP. `CompaniesController`/`CompaniesService`
close that gap: `GET /companies` (`PLATFORM_OPERATOR`-only — Platform Admin's own companies
list), `GET /companies/:id`, and `PATCH /companies/:id`.

**One `PATCH` route, two entirely different actors, split in the service rather than in a guard
decorator.** A `STAFF` `ADMIN` edits their own company's public profile fields (`companyName`,
`careersSlug`, `website`, `headquarters`, `supportEmail`, `about` — Settings' `CompanyProfileForm`)
and a `PLATFORM_OPERATOR` edits `status` on any company (Platform Admin's suspend/activate
action) — the same route, the same `UpdateCompanyDto` (every field optional). `@RequireStaffRole`
can't express this split: it always requires the caller's `staffRole` to be set, which a
`PLATFORM_OPERATOR` token never has, so the same decorator that correctly restricts a `STAFF`
caller to `ADMIN` would incorrectly block every operator too. `CompaniesService.update` branches
on `user.type` directly instead — a `STAFF` caller is rejected unless they're an `ADMIN` on
*their own* company and isn't touching `status`/`plan`; a `PLATFORM_OPERATOR` passes through
unrestricted. Read access is looser than write on purpose, same shape as `GET /users`: any
signed-in `STAFF` can read their own company's profile (not just admins), matching how a
non-admin can already see (but not edit) Settings today.

**`teamSize` isn't a stored column.** Every response computes it live via a Prisma `_count`
filtered to `type: 'STAFF'` on the company's `users` relation, so it can never drift from
Settings → Team's own roster the way a denormalized counter could. `careersSlug` changes go
through the same uniqueness check `registerEmployer` already does (skipped entirely when the
slug isn't actually changing, so resubmitting the same value can't trip a false conflict against
the row's own current slug).

**What still stays mocked, called out on purpose:**

- Nothing new for `Company` itself — every field Settings' profile form or Platform Admin's
  list/detail screens show now round-trips through this module.

---

## 19. M14 — Pipeline stages become a real, per-company resource, kept deliberately small (2026-09-22)

Verified: `npm run build`/`lint`, `test/pipeline-stages.e2e-spec.ts` is new (6 specs: anonymous
`401`, registering an employer seeds all 6 fixed stages in canonical order, an admin can rename and
reorder their own, `404` patching another company's stage, a non-admin `STAFF` can read but not
patch (`403`), an unwhitelisted extra field is rejected), 64/64 e2e specs passing across all 10
files. Also a live `curl` pass against the running dev server: log in as an admin, `GET
/pipeline-stages`, `PATCH` a label and an order, confirm persistence, then revert both; log in as a
non-admin `STAFF`, confirm `GET` succeeds and `PATCH` `403`s — every write undone afterward.

**Two designs were on the table, and the user picked the smaller one on purpose.** `Candidate.stage`
was already a real, live, zero-translation 6-value Prisma enum (`Applied`/`Screening`/`Interview`/
`Offer`/`Hired`/`Rejected`) driving `/candidates` DTOs and the FE's advance-stage progression — the
FE's Settings mock (`{id, name, core}`, add/rename/reorder/remove) had never been reconciled with it,
and even had a 7th non-core "Take-home review" entry with no backend counterpart at all. Turning
`PipelineStage` into a genuinely per-company configurable list would mean a foreign key replacing
the enum on `Candidate.stage` — a bigger, more invasive change touching DTOs and every consumer of
the fixed progression. Instead: `PipelineStageConfig`, a new model carrying only a per-company
`label`/`order` for each of the 6 fixed enum values, `@@unique([companyId, stage])`. It does not add
or remove stages — `Candidate.stage` stays keyed to the fixed enum everywhere, unchanged.

**Exactly 6 rows per company, seeded on both paths a company can come into existence.**
`prisma/seed.ts` seeds them for every `COMPANIES` entry (idempotent `upsert` on the
`[companyId, stage]` key, same pattern the rest of that script already uses); `AuthService.
registerEmployer` seeds the same 6 canonical rows inside its own `$transaction`, right after
`tx.company.create`, so a real self-registered employer gets a real, complete
`PipelineStageConfig` set too, not just the companies the seed script happens to know about.

**`src/pipeline-stages/`, same read/write split Team and roles (M9) already established.** `GET
/pipeline-stages?companyId=` is open to any signed-in `STAFF`/`PLATFORM_OPERATOR` — the kanban
board, candidate grid, dashboard, and Analytics all need the label/order regardless of the caller's
own role. `PATCH /pipeline-stages/:id` is `ADMIN`-only (`@RequireStaffRole('ADMIN')`), company-scoped
(`404` on another company's row, same `resolveCompanyId`/`findFirst` shape `JobsService` already
uses). No `POST`/`DELETE` exists on this controller at all — the 6 rows are fixed at creation time
and only ever patched.

**A brand-new table needed no non-interactive-migration workaround** — `npx prisma migrate dev` ran
cleanly, unprompted, unlike M10/M11's `@unique`-on-existing-data case. Worth filing alongside M12's
plain `ADD COLUMN ... DEFAULT now()`: a new table with no existing rows is a second case that
doesn't trip Prisma's non-interactive-prompt refusal, not just additive columns on existing tables.

**New gotcha, worth remembering for the next new company-scoped model:** nothing in this schema
uses `onDelete: Cascade` on a `companyId` relation — every existing e2e spec that registers an
employer already deletes that company's own resource rows (`job`/`candidate`/`offer`/etc.) before
`company.deleteMany` in its `afterAll`, by established convention, not an oversight. Adding
`PipelineStageConfig` meant every one of those 8 existing spec files' `afterAll` needed a matching
`prisma.pipelineStageConfig.deleteMany(...)` added *before* its `company.deleteMany` too, or that
company delete now fails on a foreign-key violation against the new table. Missed this on the first
pass (leftover rows from companies created before the fix briefly broke cleanup across most of the
suite) — caught immediately by re-running `test:e2e`, fixed by adding the missing `deleteMany` call
to each file, and cleaning up the orphaned rows the failed run had left behind. **Any future
company-scoped model needs the same addition to every existing e2e spec's cleanup, not just its
own.**

**What still stays mocked, called out on purpose:**

- Nothing new for `PipelineStageConfig` itself — Settings → Pipeline stages, and every FE surface
  that displays a stage name, now round-trip through this module. See doc 1's own entry on this
  pass for the FE-side label/order propagation and what it deliberately left pinned to the
  canonical enum (advance-stage progression, Analytics' funnel order).

---

## 20. M15 — the public job board gets a real, no-auth endpoint (2026-09-22)

Verified: `npm run build`/`lint`, `test/public-jobs.e2e-spec.ts` is new (3 specs: succeeds with no
`Authorization` header at all; returns `Open` jobs from multiple companies with the company name
joined in and excludes a seeded `Draft` job; never leaks `candidates`/`candidateNames`/
`hiringManager`), 67/67 e2e specs passing across all 11 files. Also a live `curl -i` pass against
the running dev server with no `Authorization` header — `200`, real cross-company data, no
internal fields present.

**The public marketing site (`web/…/features/marketing`) had never read from this backend at
all** — a fully separate static mock (`publicJobs`) since the FE's earliest marketing pass,
deliberately deferred (see doc 1's own "Next" notes carried since then: "a real design question,
not a quick wire-up"). Every existing `Job` route required a `STAFF`/`PLATFORM_OPERATOR` session
and was scoped to one company (`JobsService.resolveCompanyId`) — a genuinely different access
pattern than a public board needs (no auth, every company, `Open` only), not something reachable
by loosening `JobsController`'s guards.

**New `GET /public/jobs`, deliberately in its own controller with zero guard decorators** —
`src/jobs/public-jobs.controller.ts`, the same "no decorators = public" convention
`AuthController`'s register/login routes already use, rather than trying to carve a public
exception out of `JobsController`'s class-level `@UseGuards`. Backed by a new
`JobsService.listPublic()` (same service, same `PrismaService`, no new module): `Open`-only,
newest-first, `company` joined in for just `companyName`. The response is a deliberately narrower
shape than the internal `Job` type — a new exported `PublicJob` type on the service excludes
`candidates`/`candidateNames`/`hiringManager` outright, not just by convention on the FE side; the
e2e spec's "never leaks internal-only fields" test is the one regression this endpoint must never
reacquire.

**No query params, no pagination** — the FE fetches the full `Open` set once and filters/sorts
client-side, same "derive from a full real fetch" shape `Analytics`/`Dashboard`/`Matching` already
use; fine at this platform's current size, worth reconsidering only if the public board needs to
scale well past a demo's worth of postings.

**What still stays mocked, called out on purpose:**

- The seeker portal (`features/seeker/**`) is untouched — still its own separate mock dataset, now
  explicitly forked away from the marketing site's data module rather than sharing it (see doc 1's
  own entry on this pass for why, and the FE-side propagation details).

---

## 21. M16 — the seeker portal goes real: apply, save, interview self-scheduling, offer response (2026-09-22)

Verified: `npm run build`/`lint`, `npm run test:e2e` (84/84 across 12 files — the 67 from M15 plus
14 new in `test/portal.e2e-spec.ts`, 2 new in `interviews.e2e-spec.ts`, 1 new in
`offers.e2e-spec.ts`), plus a live `curl` pass against the running dev server for the exact
sequence a real candidate session would hit: save → unsave → apply → idempotent re-apply →
propose-times interview → candidate confirms a slot → offer sent → candidate accepts — every test
row this left behind was deleted afterward (one exception: a job application the user created
themselves while manually testing in a browser mid-session was left alone, not test debris).

**Requested directly, not assumed.** Started from "the public job board has no detail page,"
which turned into "make Apply and Save real" once built, then — after this doc's own Open
questions entry on the seeker portal was surfaced — "rewire the whole seeker portal to real data,
including real interview self-scheduling," confirmed with the user via an explicit scope question
before any schema change landed.

**The real blocker: `Candidate` had no relation to `Job` or to a login `User` at all**, and
`Interview`/`Offer`/`Hire` had no relation to `Candidate` either — every cross-entity link in this
schema was (and, for `Hire`, still is) a denormalized string match (`candidateName`/`role`), the
same "not solved here" convention every one of those models' own doc comments already flagged.
Building a real self-service flow needed real relations, added additively:

```
Candidate.jobId String? -> Job, Candidate.userId String? -> User
  (unique on [userId, jobId] — Postgres allows repeated NULLs, so an HR-added
  candidate with neither set is unaffected)
SavedJob { id, userId -> User, jobId -> Job, createdAt }  (new model, unique on [userId, jobId])
Interview.candidateId String? -> Candidate, Interview.proposedSlots DateTime[]
Offer.candidateId String? -> Candidate
InterviewStatus += NEEDS_SCHEDULING @map("Needs scheduling")
```

Every addition is nullable/additive — no existing e2e spec's `afterAll` needed a cleanup-order fix
(checked every spec; none creates cross-references through the new optional columns), and no
existing FE consumer of `Interview.scheduledAt` needed a null-check: a `NEEDS_SCHEDULING`
interview stores the *earliest* proposed slot there as a real, honest provisional value rather
than making the column nullable, so `scheduledAt`'s type never changed.

**Migration needed hand-writing, per this doc's own M14 gotcha** — the two `[userId, jobId]`
unique constraints land on all-`NULL` existing columns, which trips `prisma migrate dev`'s
non-interactive refusal even though the columns themselves are brand new. Hand-wrote
`prisma/migrations/20260921214200_add_portal_relations/migration.sql` matching Prisma's own
generated style, then `prisma migrate deploy` + `prisma generate`. Confirms a third case for that
gotcha's list: a new nullable column is fine, a new table is fine (M14), but a new `@unique`
constraint trips the refusal even on a column with no rows to conflict yet — the check runs on
the constraint declaration, not on existing data.

**New `src/portal/` module** — `PortalController`/`PortalService`, one `@RequireType('CANDIDATE')`
on the whole controller (every route is self-service), every query scoped to `user.sub`, never a
client-supplied id, same rule `resolveCompanyId` enforces for `STAFF` elsewhere:

- `POST jobs/:jobId/apply` — idempotent (a second call returns the existing `Candidate` row, not
  a 409), 404 on a missing/non-`Open` job, `source: CAREERS_PAGE`, `owner: job.hiringManager`.
- `GET applications` / `GET applications/:id` — the caller's own `Candidate` rows, joined with a
  **narrow `select`, not `include`**, on `job` — `hiringManager`/`candidateNames`/`candidates`
  (the same internal fields `PublicJobsController` already excludes) never reach a candidate here
  either, caught in review before it shipped, not after.
- `POST`/`DELETE jobs/:jobId/save`, `GET saved-jobs` — idempotent both directions,
  `@HttpCode(HttpStatus.NO_CONTENT)` on both writes, same pattern `AuthController.logout` already
  uses for a response with nothing to return.
- `GET interviews`, `PATCH interviews/:id/schedule` — the schedule action only accepts a
  `scheduledAt` that exactly matches one of the interview's own `proposedSlots`, only while
  `status = NEEDS_SCHEDULING`, only for the owning candidate; sets `status: SCHEDULED` and clears
  `proposedSlots`.
- `GET offers`, `PATCH offers/:id/respond` — **filtered to `SENT`/`ACCEPTED`/`DECLINED`/
  `EXPIRED`/`WITHDRAWN` only**, both in the list and in `getApplication`'s nested offers — `DRAFT`/
  `PENDING_APPROVAL` are internal HR states a candidate has no business seeing before the offer is
  actually sent, a second gap caught in review before shipping. `respond` only succeeds from
  `SENT`.

**`interviews`/`offers` modules gained an optional `candidateId` on create, not a new picker** —
`NewInterviewPage`/`NewOfferPage` (admin FE) already had a *required* candidate `Select` in their
forms; it just autofilled `candidateName`/`role` and was never sent to the backend. Both
`CreateInterviewDto`/`CreateOfferDto` gained optional `candidateId` (service-validated against the
caller's own company, `BadRequestException` otherwise), and both FE forms now send the id they
already had. `InterviewsService.create` also gained the "propose times" branch: given
`proposedSlots` instead of `scheduledAt`, it requires `candidateId`, sets
`status: NEEDS_SCHEDULING`, and stores `scheduledAt` as the earliest slot.

**What still stays mocked, called out on purpose:**

- `features/seeker/profile-page.tsx` — none of its fields (phone/location/headline/
  workAuthorization/résumé/links) exist on `User`; designing a résumé/profile schema is a
  separate, not-yet-scoped question, explicitly not assumed into this pass.
- Interview/Offer/Hire still match each other and `Candidate` by denormalized string, unchanged —
  only the specific links this pass needed (`Candidate`<->`Job`/`User`, `Interview`/`Offer`
  <->`Candidate`) were added. Retrofitting real relations across the rest of the admin pipeline
  (and `Hire`, untouched here) is a separate, much larger pass, not attempted.

---

## 22. M17 — `Hire` gets a real link to `Offer`/`Candidate` (2026-09-22)

Verified: `npx prisma migrate deploy`/`generate` clean (hand-written migration — see below),
`npm run build`/`lint`, `test/hires.e2e-spec.ts` gained 4 more specs (creating via `offerId`
derives `candidateId` from the offer; a non-`ACCEPTED` offer is rejected; a cross-company
`offerId` is rejected; onboarding the same offer twice is rejected), 92/92 e2e specs passing
across all 12 files. Also a live `curl` pass against the running dev server (create candidate →
create offer with `candidateId` → attempt hire before acceptance, expect 400 → accept offer →
create hire with `offerId`, confirm both ids land → attempt the same `offerId` again, expect
400), every row cleaned up afterward. Requested by name — item 2 of the handoff's "Immediate
next task" list.

**`Hire.offerId String? @unique` + `Hire.candidateId String?`**, same optional-FK,
denormalized-strings-stay convention `Interview.candidateId`/`Offer.candidateId` already set in
M16. Back-relations: `Offer.hire Hire?`, `Candidate.hires Hire[]`. Replaces the fragile match
`AddHireSheet` (admin FE) used to find "which accepted offers aren't onboarded yet" —
`hire.name === offer.candidateName`, broken by two candidates sharing a name — with a real
`hire.offerId === offer.id` check.

**Tripped the non-interactive-refusal gotcha again, exactly as predicted from M14/M16's own
notes**: a new `@unique` constraint alongside a brand-new column, zero existing rows to
conflict, still refuses `prisma migrate dev` non-interactively. Hand-wrote
`prisma/migrations/20260922090000_add_hire_offer_candidate_links/migration.sql` matching
Prisma's generated style, then `prisma migrate deploy`. No backfill of the 22 pre-existing
seeded `Hire` rows — same precedent M16 set for `Interview`/`Offer.candidateId`.

**`HiresService.create` validates `offerId` the same shape `InterviewsService`/`OffersService`
already validate `candidateId`**: belongs to the caller's own company (`BadRequestException`
otherwise), plus two checks specific to this relation — the offer must be `ACCEPTED` (matches
what the FE's own "eligible offers" picker already filtered to), and it can't already have a
hire (`hire.offerId` unique would otherwise surface as a raw Prisma `P2002`; checked explicitly
first for a clean `400` instead). `candidateId` is derived from `offer.candidateId`, not
client-supplied.

**What still stays mocked/denormalized, called out on purpose:** `Interview`/`Offer`/`Hire`
still carry their own `candidateName`/`role`/`department` strings alongside the real links —
same "not solved here" convention every prior module made. Retrofitting the rest of the admin
pipeline onto real relations (there's more surface than just these three models touch) is a
separate, larger pass, not attempted here.

## 23. M18 — a real seeker profile page, résumé upload via Cloudflare R2 (2026-09-22)

Verified: `npx prisma migrate dev`/`generate` clean (plain additive migration — did **not** trip
the non-interactive refusal, confirming M14/M16/M17's own generalization that only a new unique
constraint does), `npm run build`/`lint`, `test/portal.e2e-spec.ts` gained 5 more specs (a fresh
candidate's profile reads back empty/null; update-then-read round-trips and stays scoped to the
caller; a malformed link URL is rejected; a `resume-upload-url` request 503s when R2 isn't
configured), 92/92 e2e specs passing across all 12 files. Also a live `curl` pass against the
running dev server (`GET`/`PATCH`/`GET /portal/profile`, a bad-URL rejection, the R2-unconfigured
503), the one profile mutation left on the seeded `candidate@careerhub.io` account afterward
cleaned up directly in Postgres. Requested by name — item 3 of the handoff's "Immediate next
task" list. Confirmed with the user directly (`AskUserQuestion`) before starting, since this was
flagged as "a separate, not-yet-scoped design question" in M16: a real file upload to Cloudflare
R2, not a metadata-only stand-in, and the new fields go directly on `User`, not a separate table.

**`User` gained `phone`/`location`/`headline`/`workAuthorization` (plain nullable strings),
`links` (nullable `Json` — this schema's first `Json` field, `{ label, url }[]`, validated at the
DTO boundary via a nested `LinkDto` + `class-validator`'s `@ValidateNested`/`class-transformer`'s
`@Type`, not by the DB), and `resumeKey`/`resumeFileName` (nullable strings). `resumeKey` is an
R2 object key, never a URL — a presigned `GET` is generated fresh on every `GET /portal/profile`
read, since a stored URL would eventually expire.

**New `StorageModule`/`StorageService` (`src/storage/`), same shape as `MailModule`** — `@Global()`,
degrades gracefully when unconfigured. Wraps `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`
against R2's S3-compatible endpoint (`https://<account-id>.r2.cloudflarestorage.com`, region
`"auto"`). New env vars `R2_ACCOUNT_ID`/`R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`/`R2_BUCKET`,
all blank in this dev `.env` — unlike `MailService`'s "log instead of send" fallback, there's no
meaningful degraded mode for a file upload, so `getUploadUrl`/`getDownloadUrl` throw a clear
`ServiceUnavailableException` (503) instead. `getUploadUrl` returns a ~5-minute presigned `PUT`;
`getDownloadUrl` a ~15-minute presigned `GET`. Object keys: `resumes/{userId}/{randomUUID()}-
{sanitizedFileName}`.

**Upload is a three-endpoint flow under the existing `PortalController`, no multer/multipart
anywhere** — matches this app's "no new HTTP dependency" instinct; `apiFetch` stays JSON-only.
`POST /portal/profile/resume-upload-url` (new `RequestResumeUploadDto`) returns `{ uploadUrl,
key }`; the FE `PUT`s the raw file straight to R2 itself; `PATCH /portal/profile` (new
`UpdateProfileDto`) finalizes by persisting `resumeKey`/`resumeFileName` — one generic `PATCH`
covering both an ordinary field edit and finalizing an upload, the same "one PATCH covers the
action" shape every other module already uses. `GET /portal/profile` returns
`{ name, email, phone, location, headline, workAuthorization, links, resumeFileName, resumeUrl }`
— `name`/`email` read from the existing `User` columns, `resumeUrl` resolved via
`storage.getDownloadUrl` when `resumeKey` is set, else `null`.

**A real security bug caught in review, not by any automated check**: the first-draft
`updateProfile` returned `prisma.user.update(...)`'s result directly — the raw `User` row, which
carries `passwordHash`/`tokenVersion`/`inviteTokenHash`/`resetTokenHash`. `GET /portal/profile`
was already safe (it manually projects a narrow object), but the mutation's return value would
have leaked all of it straight over HTTP. Fixed before merge: `updateProfile` now performs the
write, then calls `getProfile` and returns *that* — the same narrow-projection discipline
`jobSummary`/`PortalService`'s other reads already established in M16, now applied to a mutation
too. Worth remembering as a general rule: a mutation that "just returns what Prisma gave back" is
exactly where this class of bug hides, since reads on the same service already got the scrutiny.

**What still stays mocked/out of scope, called out on purpose:** résumé viewing wasn't surfaced
anywhere on the admin/recruiter side yet as of this milestone — **see M19 immediately below**,
which closed that gap in the very next pass. R2 credentials aren't configured in this dev
environment, so the upload/download legs are verified only up through the `503` `getUploadUrl`
throws — the actual R2 round trip needs a real Cloudflare account's credentials to test past
that point; flagged to the user rather than silently treated as fully verified.

## 24. M19 — the admin candidate drawer surfaces real interview/offer/profile data (2026-09-22)

Verified: `npm run build`/`lint` clean, `test/candidates.e2e-spec.ts` gained 2 more specs (an
HR-added candidate's profile is `null`; a self-applied candidate's real profile round-trips,
scoped to the caller's own company — cross-company access to it 404s), 94/94 e2e specs passing
across all 12 files. Also a live `curl` pass against the running dev server for both cases.
Requested directly after M17/M18 shipped — "candidates actions view detail drawer ထဲမှာ info
စုံစုံလင်လင်ပါသင့်ပါတယ်" ("the view-detail drawer should have fuller info"), scoped down via
`AskUserQuestion` to three concrete additions rather than assumed: applied date + linked job,
interview/offer history, and the seeker profile/résumé M18 just built but never surfaced
anywhere on this side.

**New `GET /candidates/:id/profile`, wrapped in `{ profile }` rather than returned bare** —
returns `null` when the candidate has no linked `userId` (HR-added), or the same
`ProfileSummary` shape `GET /portal/profile` returns otherwise. **A real gotcha caught by
testing, not by review this time**: a controller handler that plainly `return`s `null` makes
Nest send an *empty* body (`Content-Length: 0`, no `Content-Type`) — not the JSON literal
`null` — which would have broken `apiFetch`'s `res.json()` call FE-side (`Unexpected end of
JSON input`) the first time an HR-added candidate's drawer tried to fetch a profile. Caught
by the e2e assertion actually failing (`expected {} to be null` — `res.body` defaults to `{}`
when supertest has nothing to parse), not by reasoning about it up front. Fixed by always
wrapping the response in a real object, `profile: null` included.

**`toProfileSummary` extracted to a new shared `src/users/profile-summary.ts`**, used by both
`PortalService.getProfile` (a candidate reading their own profile) and this pass's
`CandidatesService.getProfile` (a recruiter reading a self-applied candidate's) — same narrow
projection (never `passwordHash`/`tokenVersion`/token hashes), same presigned-URL resolution,
so the two can't drift apart. `CandidatesService` gained a `StorageService` dependency
(`@Global()`, no module import needed) purely to resolve `resumeUrl`.

**No new endpoints for interviews/offers/job — the FE reuses the already-real `useJobs`/
`useInterviews`/`useOffers` hooks and filters client-side** (`candidateId`/`jobId` were already
on the wire from M16/M17, just not yet typed on the FE's own `Candidate`). Same "dashboard
reads every other feature's data, owns none" precedent doc 1 already established, applied here
instead of duplicating a join server-side for data the FE already fetches elsewhere in `/admin`.

**What still stays out of scope:** R2 credentials are still unset in this dev environment —
`resumeUrl` in a live response is genuinely `null` whenever `resumeKey` is too, same caveat M18
already carried, unchanged by this pass.

## 25. M20 — `/employers`' demo-request form goes real, read by Platform Admin (2026-09-22)

Verified: `npx prisma migrate deploy`/`generate` clean (hand-written migration — see the real
migration-history bug below), `npm run build`/`lint`, a new `test/demo-requests.e2e-spec.ts`
(6 specs — anonymous submission always starts `NEW`; a missing required field is rejected;
anonymous/`STAFF` sessions can't list or update, `PLATFORM_OPERATOR` only; a platform operator
can list and update status; an invalid status is rejected; updating a nonexistent id 404s),
100/100 e2e specs passing across all 13 files. Also a live `curl` pass against the running dev
server (submit with no auth → operator lists it → marks it Contacted → confirms a `STAFF`
session still gets `403`), the one row it created cleaned up afterward. Requested by name — the
user's own hunch that `/employers` "ought to connect to Platform Admin somehow," confirmed via
`AskUserQuestion` into the concrete scope actually built (a real backend model, read by a new
Platform Admin page — not just a stats tile, the other option offered).

**New `DemoRequest` model, deliberately not scoped to any `Company`** — a demo request usually
predates the `Company` a `STAFF` session would even belong to, so `PLATFORM_OPERATOR` is the
only audience this data ever has, unlike every other resource module's `STAFF`-first shape.
`teamSize` stays a plain string, not an enum — nothing server-side branches on it, same
"not solved here" call `Job.location` already made for similarly free-text-ish fields.
`DemoRequestStatus` (`NEW`/`CONTACTED`/`RESOLVED`) is zero-translation, no spaces, same as
`JobStatus`.

**Split into two controllers, the established `PublicJobsController` pattern**: a
`PublicDemoRequestsController` (`/public/demo-requests`, `POST` only, zero guards — reachable
from `/employers` with no session) and a `DemoRequestsController` (`/demo-requests`,
`@RequireType('PLATFORM_OPERATOR')` at the class level, `GET`/`PATCH :id`) — the same "a public
route needs its own undecorated controller class, guards accumulate rather than override"
reasoning `PublicJobsController`'s own comment already spells out.

**A real, pre-existing migration-history bug surfaced and fixed while building this — not
introduced by this pass, but finally hit by it.** Running a plain `prisma migrate dev` to add
this brand-new, no-unique-constraint table (a case M14 already confirmed *shouldn't* trip the
non-interactive refusal) failed instead with a shadow-database replay error:
`constraint "hires_candidateId_fkey" of relation "hires" does not exist`. Root cause: **two
hand-written migrations from this same day** (M16's original `add_portal_relations`-adjacent
work and M17's `add_hire_offer_candidate_links`) had each copied `ON DELETE RESTRICT` for their
new *optional* (nullable) relation columns, copying the style of an *older* migration without
checking that Prisma's real default `onDelete` for a nullable relation is actually `SET NULL`,
not `RESTRICT` — a drift between the schema's implied intent and the hand-written SQL's actual
behavior that `migrate deploy` never validates (it just runs the SQL). This drift sat latent
and harmless in the real dev database until M18's own `prisma migrate dev` run silently
"self-healed" it (an auto-generated migration, `20260922015823_add_seeker_profile_fields`,
quietly dropped and recreated all six affected FKs as `SET NULL` alongside its real, intended
diff — nobody reviewed that migration's SQL line-by-line against its name at the time). The
*real* database has been correct since M18. What broke here is purely the **shadow database**
Prisma builds by replaying `prisma/migrations/` in **folder-name lexical order** — irrelevant to
real applied order, which Prisma tracks separately in `_prisma_migrations` by name, not by
`started_at`. My hand-picked folder timestamp for M17's migration (`20260922090000`, i.e.
9:00am) sorted *after* M18's auto-generated one (`20260922015823`, 1:58am UTC — Prisma always
timestamps in UTC, not local time, which is what actually produced the inversion) even though
M17 was applied to the real database *first* in this session. Replaying in that wrong lexical
order meant `add_seeker_profile_fields`'s `DROP CONSTRAINT "hires_candidateId_fkey"` ran before
the migration that was supposed to create that constraint in the first place. **Fixed by
renaming the folder** to `20260922010000_add_hire_offer_candidate_links` (sorts before
`015823`, matching true applied order) **and updating the matching row in `_prisma_migrations`**
(`UPDATE _prisma_migrations SET migration_name = '...' WHERE migration_name = '...'`) so
Prisma's own bookkeeping stays consistent with the file on disk. `prisma migrate dev` cleanly
reports "Already in sync" now. **Lesson for next time a migration is hand-written**: don't just
match an *older* migration's SQL style by eye (`ON DELETE RESTRICT` looked right because an
earlier migration used it) — check whether that older migration's relation was actually
*required* (where `RESTRICT` is correct) vs. *optional* (where Prisma's real default is
`SET NULL`), and always pick a UTC timestamp that's verifiably later than every existing
migration's, not a plausible-looking guess.

### Frontend

`features/marketing/data/demo-requests.ts` (new, public — same boundary `usePublicJobs()` already
established) backs `EmployersPage`'s `DemoRequestSection`, replacing its `TODO(api)` local-only
`submitted` flip with a real `POST /public/demo-requests`, error message included (the same
"never fail silently" lesson the job-detail-page Apply-button fix just taught). A new
`features/platform/demo-requests-api.ts` (a deliberately separate module — a platform operator
managing every lead is a different boundary than a prospective employer submitting one, same
split `/public/jobs` vs. the admin jobs module already has) backs a new
`features/platform/demo-requests-page.tsx` at `/platform/demo-requests`, added to
`platform-nav.ts` — a plain `ui/table` with a status badge and a row-action dropdown
("Mark contacted"/"Mark resolved"), same shape Settings' Team section and Companies already use
for "a handful of rows doesn't earn grid chrome."

## 26. M21 — Interview scheduling emails the candidate (2026-09-22)

Verified: `npm run build`/`lint` clean, `test/interviews.e2e-spec.ts` extended in place (the
existing candidateId-link and propose-times specs now also assert on
`vi.spyOn(mailService, 'send')` — same spy-not-mock pattern `users.e2e-spec.ts`'s accept-invite
tests already established, letting the real dev-console fallback still run underneath), 100/100
e2e specs passing across all 13 files. Also a live `curl` pass against the running dev server
(create → reschedule → cancel), reading the actual rendered subject/body out of the dev-mail
console log. Requested by name — confirmed via `AskUserQuestion` that this should cover both
creation **and** reschedule/cancel via the existing generic `PATCH`, not creation alone.

**`InterviewsService` gained `MailService`/`ConfigService` dependencies** (both already
`@Global()`/root-registered, no module import needed) and three private notify methods, called
only when the interview has a real `candidateId` — `Interview.candidateName` alone is a plain
string with no real email address behind it, same reason every other candidate-email flow in
this app gates on the real relation, not the denormalized field.

- **`create()`**: a "schedule now" interview emails a confirmation with the date/time; a
  "propose times" interview emails a link to `/portal/interviews` so the candidate can pick a
  slot (the existing self-scheduling flow M16 already built).
- **`update()`**: emails again only when `dto.scheduledAt` is present (a real reschedule) or
  `dto.status` transitions *to* `CANCELLED` (checked against the pre-update status, so
  cancelling an already-cancelled interview stays silent). **Deliberately not every `PATCH`** —
  this same generic endpoint also covers panel edits, scorecard updates, and other
  internal-only changes nobody outside the company needs an email about; gating on the specific
  candidate-relevant fields keeps it from spamming on every unrelated edit, the same
  "not every mutation is candidate-facing" judgment call `PortalService`'s own
  `OFFER_STATUSES_VISIBLE_TO_CANDIDATE` filter already makes in the read direction.

**A second, independent enum-translation boundary, server-side this time.** Prisma Client
returns `InterviewType`/`InterviewMode`'s schema identifiers (`TECHNICAL`, `ON_SITE`), not their
`@map`'d labels — the same gotcha every FE `api.ts` already works around, now hit again for mail
copy that has to read naturally in an email rather than as a raw enum value. Two small local
`Record` lookups (`TYPE_LABELS`/`MODE_LABELS`) in `interviews.service.ts` handle it, independent
of the FE's own copies — consistent with this codebase's "every boundary owns its translation"
rule rather than trying to share one across the HTTP boundary.

**What still stays out of scope:** no similar notification exists yet for offers or onboarding
— this pass was interviews only, per the request. The `scheduledAt` timezone gap (flagged since
M6) applies here too: the email's formatted time is only correct because dev FE/API share a
timezone locally, unchanged by this pass. *(Superseded by M23: mail now goes through
`NotificationsService`, and times render in explicit UTC.)*

> **M22–M24 below are a second developer's work (git author `aunghtetnay`, 2026-09-27),**
> pushed to `origin` (`github.com/Soccer-MM/ahn-api`). **Local `main` had diverged from it**:
> M21 (`2a2dc6c`) was never pushed, and the remote's 7 commits were built on `a1fcfbc`, so a
> plain `git pull` refused. It was merged by hand on 2026-09-27, with a real conflict in
> `interviews.service.ts` (see M23's merge note). **The merge is staged but not committed yet.**
> Run `git status` in `api/` before assuming otherwise.

## 27. M22 — Deployment: Docker images, dev/prod compose, CI publishing (2026-09-27)

Commits `3b9b012`…`ed6fe5d` ("added deployment" ×4). Verified locally: `npm run build`/`lint`
clean after the merge. **None of the Docker/compose files were built or run from this checkout.**

- **`Dockerfile`**, Debian `node:22.23.2-bookworm-slim` (not Alpine: `argon2` is native and
  Prisma wants glibc + openssl). Its stages: `base` puts `node_modules/.bin` on `PATH` so
  `prisma db seed` → `tsx` resolves; `deps` has the build tools, `npm install`, and
  `prisma generate` with a placeholder `DATABASE_URL`; `dev` (runs `start:dev`); `build`
  (`nest build`, then `npm prune --omit=dev`); `prod` (runs as `USER node`,
  `node dist/main.js`). **`npm install`, not `npm ci`**, because `package-lock.json` is out of
  sync with `package.json` (`typescript ^6` vs a locked `5.9.3`). The Dockerfile says to switch
  back once the lockfile is regenerated. **Not done yet**, and until then image builds aren't
  reproducible.
- **`package.json`**: `dotenv` and `tsx` moved from devDependencies to dependencies (the prod
  image's `prisma.config.ts`/seed need them after `npm prune --omit=dev`). No new package.
- **`api/docker-compose.yml` (new, local dev)** — `db` (`postgres:17-bookworm`, volume
  `db-data`, host port `${DB_HOST_PORT}`) plus `api` (the `dev` target, bind-mounting only
  `src/`, `test/`, `prisma/`, and running `migrate deploy && generate && start:dev`). Every value
  comes from `.env`, and `.env.example` gained the matching keys (`POSTGRES_*`,
  `DATABASE_URL_DOCKER`, `DB_HOST_PORT`, `API_HOST_PORT`, `OBSERVE_*`, and the prod-only
  `APP_ORIGIN`/`APP_DOMAIN`/`*_IMAGE`/`*_TAG`/ports). **This overlaps the repo-root
  `docker-compose.yml`** (§2: `career-hub-postgres`, **Postgres 16**, volume
  `career_hub_postgres_data`, port 5443), which this checkout still uses. Both want 5443, and
  the new one starts from an **empty** Postgres 17 volume: data doesn't carry over, and a 16 data
  directory can't be opened by 17. Pick one before anyone runs both. The dev `.env` here doesn't
  set the new keys yet (only `PORT`/`CORS_ORIGIN` exist, both blank), so the new compose file
  won't start as-is.
- **`docker-compose.prod.yml` (server)** — pulls published images (defaults
  `linkedhubs/ahn-api:main`, `linkedhubs/ahn-web:main`), never builds. Services: `postgres` (no
  published port, so it's reachable only inside the network), a one-shot `migrate`
  (`prisma migrate deploy` from the api image), `api`, and `web`. `api`/`web` bind to
  **127.0.0.1** only (`3002`/`8082` by default, because another stack on that server uses
  3001/8081). The host's own Caddy terminates TLS for `careerhub.nexifylab.net` and proxies in.
  `NODE_ENV: production` is hardcoded rather than interpolated, since `.env.example`'s
  `NODE_ENV=development` would otherwise win. `CORS_ORIGIN` comes from `APP_ORIGIN`.
- **`.github/workflows/docker-publish.yml`** — same shape as the web repo's (doc 1's M35):
  `target: prod`, amd64 only, push on `main`/`v*` tags, build-only on PRs. Needs repo secrets
  `DOCKERHUB_USERNAME`/`DOCKERHUB_TOKEN`.
- **`@nestjs/observe` is now opt-in**: `app.module.ts` used to register `ObserveModule` with
  literal `'YOUR_APP_KEY'` placeholders (logging `Telemetry rejected (401)` every run). It now
  registers only when both `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET` are set. Those are read from
  `process.env` at module load, so a host-side `start:dev` needs them *exported*, not just in
  `.env`.

`.env.example` was checked after the merge: every credential key is blank or an obvious dev
placeholder (`change-me`, `careerhub_dev_password`). No real secret was committed.

## 28. M23 — In-app notifications for candidates, plus email for the same events (2026-09-27)

Commits `0749622` ("fixed noti issue and reschedule"), `8cb1d30` ("fixed job apply"), and
`2220e01`, plus this session's merge reconciliation. Verified: `npm run build`/`lint` clean,
**101/101 e2e** across 13 files (100 before + one new spec), and no leftover `notifications`
rows in the dev DB after the run. FE half: doc 1's M36.

- **New `Notification` model** (migration `20260927123946_add_notifications`, which sorts after
  every existing folder, so M20's ordering trap doesn't apply). Fields: `userId` → `User`,
  `kind: NotificationKind` (8 values, no `@map`), `title`, `body`, `link?`, `readAt?`,
  `createdAt`, indexed on `(userId, createdAt)`. **This is the first `onDelete: Cascade` in the
  schema** (deleting a `User` deletes their notifications). That's why no e2e spec needed a new
  `deleteMany`: they all delete their test users, and the rows go with them. The stored
  `title`/`body` are pre-rendered, so an old notification keeps its wording even if the copy
  changes.
- **`NotificationsModule`** is `@Global()`, like `MailModule`. **`NotificationsService.notify()`
  writes the in-app row *and* sends the email in one call**, so the two can't drift apart. It
  **never throws into its caller**: failures are logged and swallowed, because the action that
  triggered it has already succeeded. A null `userId` is a no-op. List (last 50), unread count,
  and mark-read (scoped by `userId`) are also on it. Links in emails use `APP_ORIGIN`, default
  `http://localhost:5173` (M21 used `CORS_ORIGIN`; `APP_ORIGIN` wins everywhere now).
- **Portal routes** on the existing `CANDIDATE`-only `PortalController`: `GET
  /portal/notifications`, `GET /portal/notifications/unread-count` (returns `{ count }`, a real
  object, per M19's "no bare null/scalars" gotcha), `PATCH /portal/notifications/:id/read`, and
  `POST /portal/notifications/read-all`. They're scoped by `@CurrentUser()`, never a path-param
  user id.
- **Hooks — each fires on a real transition only, not on every PATCH**:
  - `PortalService.applyToJob` → `APPLICATION_RECEIVED` (new applications only, not the
    idempotent repeat).
  - `CandidatesService.update` → `STAGE_CHANGED` when `stage` actually changes, with softer
    wording for `Rejected`. Rating/owner edits stay silent. **The copy uses the canonical stage
    identifier** (`Screening`, …), **not the company's `PipelineStageConfig` label** (M14), so a
    company that renamed a stage will see its own label in-app but the candidate sees the
    canonical one.
  - `OffersService.update` → `OFFER_EXTENDED` on → `SENT`, and `OFFER_WITHDRAWN` on →
    `WITHDRAWN`. Draft/approval states are internal, and accept/decline are the candidate's own
    action. **This closes M21's "no equivalent for offers" gap.** Onboarding still has none.
  - `InterviewsService` → `INTERVIEW_SLOTS_PROPOSED` / `_SCHEDULED` / `_RESCHEDULED` /
    `_CANCELLED` (see the merge note).
- **"fixed job apply" (`8cb1d30`)**: `applyToJob` now returns the row with `include: { job:
  jobSummary }` on both the new and the already-applied paths. The portal's single mapper reads
  `application.job`, so a return without it threw in the browser even though the write had
  succeeded.

**Merge note — reconciling M21 with M23 (this session, per the user's choice via
`AskUserQuestion`).** Both branches added candidate email to `InterviewsService`. Keeping both
would have **sent every portal candidate two emails per event**. Just taking the remote side would
have **silently stopped emailing HR-added candidates**: `notify()` needs a `userId`, and M21
emailed `Candidate.email` directly. The resolution:

- One private `announce()` per event. It sends `notify()` when `candidate.userId` is set (in-app
  row + one email to the account). Otherwise it calls a **new `NotificationsService.emailOnly()`**
  (same template, same never-throw contract, no row) addressed to `Candidate.email`/`name`.
  **Exactly one email per event either way.**
- Copy is M21's richer wording (the `TYPE_LABELS`/`MODE_LABELS` translation, company name,
  duration) under M23's notification kinds. Subjects still contain
  "scheduled"/"rescheduled"/"cancelled" (M21's specs assert on them).
- The trigger is **M23's "what actually changed on the row"**. A reschedule fires only if
  `scheduledAt` really moved, and cancel only on a transition *to* `CANCELLED`. M21 used "the
  PATCH named `scheduledAt`", which also fired on an unchanged value.
- **Times render in explicit UTC** ("Oct 1, 2026, 3:30 AM UTC", via `Intl.DateTimeFormat` with
  `timeZone: 'UTC'`). M21's zone-less formatter would have shown UTC unlabelled inside the UTC
  container. Gotcha hit while doing this: **`Intl.DateTimeFormat` throws `Invalid option` if
  `dateStyle`/`timeStyle` are combined with `timeZoneName`**, so use explicit
  `year`/`month`/`day`/`hour`/`minute` fields.
- `InterviewsService` no longer depends on `MailService`/`ConfigService` directly.
- New spec in `interviews.e2e-spec.ts`: a portal-linked candidate (a `User` + a `Candidate`
  whose `userId` is set via Prisma) gets **`toHaveBeenCalledTimes(1)`** for both schedule and
  cancel, and two `Notification` rows (`INTERVIEW_SCHEDULED`, `INTERVIEW_CANCELLED`). M21's two
  existing specs (HR-added candidates) pass unchanged against the fallback path.

**Still open:** an HR-added candidate still gets a `/portal/interviews` link they can't log in
to, and the propose-times email asks them to pick a slot in a portal they have no account for.
That's a pre-existing M21 gap, carried over, not introduced by the merge. Emails show UTC, not
the candidate's local time; there's no timezone on `Company`/`User` to do better. Staff-facing
notifications don't exist. Delivery is synchronous in the request path (`await mail.send`), so
a slow Resend call slows the PATCH itself.

## 29. M24 — Seeded interview times pinned to Myanmar time (2026-09-27)

Part of `0749622`. `prisma/seed.ts`'s `INTERVIEWS[].scheduledAt` literals are naive wall-clock
strings meant as Yangon time. `new Date(naive)` read them in whatever zone the seeding process
ran in (UTC in the container, ICT on a laptop), so the same seed produced different instants
and rendered 6.5 h late in the browser when seeded from the container. They now go through
`myanmarLocal()` (appends `+06:30`); `interviewCreatedAt` uses the same helper. **Not re-run
against this dev DB**. The existing seeded rows were seeded from a laptop in ICT, so they
already hold the intended instants. FE half of the same timezone fix: doc 1's M37.

## 30. M25 — Server-side job search, candidate preferences + recommendations, settings, change password, profile photo (2026-09-27)

FE half: doc 1's M39. Verified: build/lint clean, **113/113 e2e across 14 files**. New:
`test/portal-preferences.e2e-spec.ts` (6 specs). Extended: `public-jobs.e2e-spec.ts` (paged
shape, filters, `postedWithin` via a raw backdate, sort, paging, 400s, `/:id`, facets) and
`portal.e2e-spec.ts` (photo upload validation, key-ownership). Migrations
`20260927141632_add_candidate_preferences` and `20260927143430_add_user_avatar_key` were
generated by `prisma migrate dev` directly (plain defaulted/nullable columns didn't trip the
non-interactive check) and both sort after every existing folder.

- **`GET /public/jobs` is now filtered and paginated in Postgres** and returns `{ items, total,
  page, pageSize }`. **This is a breaking change** from the bare array; every FE consumer was
  updated in the same pass. Query (`QueryPublicJobsDto`):
  - `q` searches title/department/company name (`ILIKE`).
  - `location` is a substring match; `remote` also matches `workMode = REMOTE`.
  - `categories`, `types`, `modes` are **repeated params**, not comma-joined: `department` is
    free text. A `@Transform` turns a single value into an array.
  - `postedWithin` is `1d|7d|30d`, `sort` is `newest|oldest`, `page`, and `pageSize` (≤ 50,
    default 10).
  - `count` + `findMany` run in one `$transaction`, and the `id` tiebreak keeps pages stable.
  - New **`GET /public/jobs/facets`**: total, company count/names, and per-department and
    per-location counts over all open jobs (`groupBy`). New **`GET /public/jobs/:id`**: open
    only, else 404, declared after `facets`.
  - The `PublicJob` type, the narrow `publicJobSelect`, and `toPublicJob` moved to
    `src/jobs/public-job.ts`, shared with recommendations.
  - **Scaling note**: `q`/`location` are substring scans; add a `pg_trgm` GIN index once the
    table is large enough to matter.
- **Candidate preferences on `User`**: `preferredRoles`/`Categories`/`Locations` are `String[]`,
  and `preferredEmploymentTypes`/`WorkModes` are enum arrays; all default to `[]`. Also
  `emailNotifications Boolean @default(true)`. Routes are `GET/PATCH /portal/preferences`
  (lists replaced wholesale, trimmed + de-duplicated, narrow `select` back) and
  `GET/PATCH /portal/settings`.
- **`GET /portal/jobs/recommended?limit=`** (1–20, default 6) returns
  `{ hasPreferences, jobs: [PublicJob & { matchScore, matchReasons }] }`:
  - The DB pre-filters to open jobs sharing **any** signal (title contains a role, department in
    categories, location contains a city, a type or mode match) and not already applied to. That
    pool is capped at the 200 newest.
  - `src/portal/job-matching.ts`'s pure `scoreJob()` then ranks the pool. Weights: role 5,
    category 3, headline fallback 3, location 2, type 1, mode 1. It returns human-readable
    reasons ("Role: Designer", "Engineering", "Yangon", "Contract", "Hybrid").
  - **The headline fallback** (profile `headline` words ≥ 3 chars) only applies when no role
    preference is set.
  - The weights are a product call, not calibrated.
- **`NotificationsService.notify()` honours `emailNotifications`**. It still writes the in-app
  row and skips only the email. `emailOnly()` (HR-added candidates) is unaffected, since there's
  no account to hold a setting.
- **`POST /auth/change-password`** (`JwtAuthGuard`, any user type). It checks the current
  password (400 if wrong, 400 if the new one is identical, `MinLength(8)`/`MaxLength(200)`).
  `UsersService.changePassword` sets the hash and bumps `tokenVersion` in one write, **signing
  out every other session**, and the caller gets a fresh token pair plus cookie, like `login`.
- **Profile photo**: `User.avatarKey`, plus `POST /portal/profile/avatar-upload-url`
  (`image/jpeg|png|webp` only, no SVG since it can carry script; `contentLength` ≤ 2 MB).
  **`StorageService.getUploadUrl` now optionally signs `ContentLength`**, so R2 itself rejects
  a body of any other size (the only way to cap a direct-to-R2 upload). `ProfileSummary` gained
  `avatarUrl` (presigned GET), which flows to both the portal and the admin candidate-drawer
  endpoint (`CandidatesService.getProfile` selects `avatarKey` too). `PATCH /portal/profile`
  accepts `avatarKey` (`null` clears it).
- **Security fix, pre-existing since M18**: `PATCH /portal/profile` accepted **any**
  `resumeKey`. A candidate who learned another user's object key could save it, and
  `GET /portal/profile` would then mint a download URL for that file. `updateProfile` now
  requires `resumeKey` to start with `resumes/<callerId>/` and `avatarKey` with
  `avatars/<callerId>/`, else 400. Keys were UUID-based, so exploitation needed a leaked key.
  Nothing suggests it happened, but it was a real IDOR.
- **Deployment bug fix (M22's)**: the refresh cookie was hardcoded to `Path=/auth`. Behind the
  prod Caddy proxy the browser calls **`/api/auth/refresh`**, which a `/auth`-scoped cookie is
  never sent to, **so every prod session would have died on the first reload or token expiry**.
  The path now comes from `REFRESH_COOKIE_PATH` (blank → `/auth` for local dev), and
  `docker-compose.prod.yml` sets `/api/auth`. `.env.example` documents it. **Not verified
  against the real deployment.**

## 31. M26 — `Job.hiringManager` replaced by `postedById`; staff-role write permissions (2026-09-27)

FE half: doc 1's M40. Verified: build/lint clean, **119/119 e2e across 15 files**, including the
new `test/staff-permissions.e2e-spec.ts` (6 specs, creating RECRUITER/HIRING_MANAGER/INTERVIEWER
users directly with an argon2 hash, then logging them in). One full-suite run showed a one-off
401 in `candidates.e2e-spec.ts` that didn't reproduce in three reruns. That's the contention
flake `vitest.config.e2e.ts` already documents, not this change.

- **`Job.hiringManager` (required free text) is dropped**, per the request. It's replaced by
  **`Job.postedById`** → `User` (`"JobsPosted"`, nullable, `onDelete: SetNull`), set to
  `user.sub` on create *and* duplicate. Its one real consumer was the self-applied candidate's
  `owner` (`PortalService.applyToJob`), which is now `job.postedBy?.name ?? 'Unassigned'`.
  Migration `20260927145120_replace_job_hiring_manager_with_posted_by` was generated with
  `prisma migrate diff --from-config-datasource --to-schema …` (`migrate dev` would refuse the
  data-loss warning non-interactively), hand-placed with a UTC timestamp after every existing
  folder, and applied with `migrate deploy`. **It drops a column's data**: harmless in dev, but
  anything already deployed loses its hiring-manager names. Existing/seeded jobs have a null
  poster, so their new applicants show "Unassigned". `CreateJobDto`/`UpdateJobDto` no longer
  accept the field (`forbidNonWhitelisted` → 400). The seed and every spec payload were updated.
- **`src/auth/staff-permissions.ts`**: `HIRING_WRITE_ROLES = ['ADMIN', 'RECRUITER',
  'HIRING_MANAGER']`. Every POST/PATCH on `jobs`, `candidates`, `interviews`, `offers`, and
  `hires` (11 routes) now carries `@RequireStaffRole(...HIRING_WRITE_ROLES)`, with
  `StaffRoleGuard` added to those controllers' `@UseGuards`. **An INTERVIEWER gets 403 on all of
  them**, before body validation, since guards run before pipes. Reads (`GET`) are unchanged:
  every staff role reads everything in its own company. Settings-level writes stay as they
  were: ADMIN-only for users, pipeline stages, and the company profile (the last in
  `CompaniesService.update`, since operators share that route).
- **No per-record ownership**: see doc 1's M40 "not done" note. Adding it would mean real
  `User` relations for `Interview.panel` and a notion of which jobs a hiring manager owns
  (`postedById` is a start).

---

## Next

- Platform-operator "invite another operator" endpoint, if/when platform-side resource
  endpoints make the seeded single operator too limiting to work with.
- Backend "view as this company" as a real impersonation endpoint (still just a client-side
  hand-off today) — worth its own design pass now that every entity has real per-company data
  to scope. `CompaniesService` exists now, so this would extend it rather than start from
  nothing.
- **The `scheduledAt` timezone gap is fixed on the write side** — the FE sends real instants
  (doc 1's M37), and the seed pins its offset (M24). Emails show explicit UTC. The one remaining
  FE display bug is doc 1's M37 Dashboard note.
- Rate limiting, flagged again in M11 above — still not fixed, still not urgent, still worth not
  rediscovering as a surprise.
- **Resolved for the specific `candidateId`/`offerId` links (M16, M17):** `Interview`/`Offer`/
  `Hire` now each carry a real, optional link back to `Candidate` (and `Hire` to `Offer` too).
  **Still not a full join** — all three still carry their own denormalized `candidateName`/
  `role`/`department` strings alongside the real links, and nothing reads through the relation
  instead of the string yet. Retrofitting that across the rest of the admin pipeline is a
  separate, larger pass, not attempted.
- **Resolved (M18, M19):** `features/seeker/profile-page.tsx` is real now — `phone`/`location`/
  `headline`/`workAuthorization`/`links` on `User`, résumé upload via a new `StorageModule`
  (Cloudflare R2). **Résumé now is surfaced on the admin/recruiter side too (M19)** — the
  Candidate drawer's `GET /candidates/:id/profile`. Still open: R2 credentials aren't configured
  in this dev environment, so the actual upload/download round trip is unverified past a `503`.
- **Resolved (M20):** `/employers`' demo-request form is real now — a `DemoRequest` model, a
  public submit endpoint, a `PLATFORM_OPERATOR`-only list/update pair, read by a new Platform
  Admin page. Building it surfaced and fixed a real migration-history ordering bug — **read M20's
  own note in full before hand-writing another migration**, it's not a one-off curiosity.
- **Resolved (M21, then M23):** interview creation/reschedule/cancellation emails the linked
  candidate, and since M23 offers (`SENT`/`WITHDRAWN`), stage changes, and applications do too,
  each with an in-app notification for portal users. **Still open**: onboarding has no
  notification; staff-side notifications don't exist; HR-added candidates get portal links they
  can't use (M23's "still open").
- **Commit the `api/` merge** (staged, uncommitted as of 2026-09-27), then push, since
  `origin/main` doesn't have M21 yet.
- **Regenerate `package-lock.json`** so the Dockerfile can go back to `npm ci` (M22).
- **Pick one local compose file**: the repo-root one (Postgres 16) or `api/docker-compose.yml`
  (Postgres 17, empty volume, needs new `.env` keys). See M22.

**Resolved, FE-only — no longer on this list:** the Settings → HRIS Integration screen's retry
button (flagged in M8's "what still stays mocked" above) turned out to need no new backend work
at all — `PATCH /hires/:id` already existed and already handled `hrisSync` updates (Onboarding's
own grid action already called it via `useRetryHrisSync`). The fix was entirely FE-side: swap the
page-local `overrides` simulation for that same real mutation. See doc 1's own entry on this pass
for the FE-side detail.

## 32. M27 — Length limits on `Job` free-text fields (2026-09-27)

Reported from the UAT run: a tester created a job whose `title` was roughly 500 unbroken `T`
characters, and the public board's card layout ran off the page. The FE half (a card that wraps
and clamps instead of stretching) is doc 1's M41; this is the half that stops the row being
written in the first place.

**There were no upper bounds anywhere on `Job`.** `CreateJobDto` validated `@MinLength(2)` on
`title`/`department`/`location` and `@ArrayMaxSize(20)` on `tags`/`requirements`, but nothing
capped the length of any individual string. Added, as named constants at the top of each DTO:

| Field | Max |
| --- | --- |
| `title` | 120 |
| `department` | 60 |
| `location` | 120 |
| each tag | 40 |
| each requirement | 200 |

`UpdateJobDto` carries the identical set — an edit must not be a way around the limits a create
enforces. `jobFormSchema` in the web repo mirrors the same five numbers so the recruiter sees an
inline message rather than a 400.

**Verified:** the exact tester payload now returns
`400 title must be shorter than or equal to 120 characters`; a 300-character requirement and a
60-character tag are rejected with their own messages; a normal job still saves (`201`).

**Not done / worth knowing.** Markup is deliberately *not* rejected — a title is free text and
React escapes it on render, which is why the tester's `XSS <img src=x onerror=alert(1)>` row
displays as literal text rather than executing. Validation is not retroactive: the junk rows
from the UAT run are still in the production database and need clearing separately. And only
`Job` was covered — `Candidate`, `Interview`, `Offer` and `Company` still have no max-length
bounds on their own free-text fields, so the same class of layout break is reachable through
them.

## 33. M28 — Field length and numeric bounds across every resource (2026-09-28)

M27 bounded `Job` because a UAT tester broke the public board's card layout with a ~500-character
title. A survey afterwards found the same hole nearly everywhere: **27 of 34 DTOs had no
`MaxLength` at all**, and the reachable-without-auth ones were the worst of it. Confirmed against
the running API before the change: a 20,000-character `name` on `POST /auth/register` returned
`201`, and so did a 20,000-character `company` on the unauthenticated `POST /public/demo-requests`.
`openings: 1000000000` was accepted too.

**`src/common/field-limits.ts`** (new) holds every bound as two frozen maps, `MAX` (characters)
and `MAX_NUM` (numeric ceilings). One place, so a create and its update can never drift — an edit
must not be a way around the rule a create enforces. `CreateJobDto`/`UpdateJobDto` were refactored
off their local constants onto it, so M27's numbers now live here too.

Bounded in this pass, create **and** update DTO for each:

| Area | Fields |
| --- | --- |
| Public (no auth) | `RegisterCandidateDto` name/password, `RegisterEmployerDto` companyName/careersSlug/website/headquarters/adminName/password, `CreateDemoRequestDto` name/company/teamSize/hiringFor |
| Seeker profile | `UpdateProfileDto` phone/location/headline/workAuthorization/resumeKey/resumeFileName, `LinkDto` label/url |
| Hiring records | `Candidate` name/role/department/owner, `Interview` candidateName/role/panel[], `Offer` candidateName/role/department/owner/equity/approvers[], `Hire` name/role/department/owner, `InviteUserDto` name |
| Numeric | `openings` ≤ 10,000, `baseSalary` ≤ 2,000,000,000, `durationMins` ≤ 480, `tasksTotal`/`documentsRequired` ≤ 500 |

`panel` and `approvers` also gained `@ArrayMaxSize(20)`; they had a minimum but no maximum.

**Verified:** 12 targeted probes, each paired so a normal value still succeeds — 5,000-character
input rejected with `400` on every bounded field, `openings: 1000000000` rejected, a 5,000-minute
interview rejected; every list endpoint still `200`; **e2e 119/119**.

**Deliberately not done.** Markup is still not rejected anywhere — a title or headline is free text,
React escapes it on render, and the tester's `XSS <img src=x onerror=alert(1)>` row displays as
literal text, which is the correct outcome. Three known gaps remain, all previously flagged and
none addressed here: `RequestResumeUploadDto.contentType` accepts **any** string, so a candidate
can request a presigned URL for `text/html` (no allowlist, and no file-size cap either);
`CreateDemoRequestDto.teamSize` is still a free string rather than an enum; and there is **no rate
limiting** on `/public/demo-requests`, `/auth/register` or `/auth/login`, so nothing stops a bot
creating accounts or brute-forcing a password. Validation is also not retroactive — the junk rows
from the UAT run are still in the production database.

## 34. M29 — Salary and closing date on jobs, candidate skills, interview scorecards, candidate notes (2026-09-28)

Four product gaps, picked from a review of what the app had breadth of (every screen exists) versus
depth in (almost none of them). One migration,
`20260927180135_add_salary_skills_scorecards_notes`.

**Job gains an advertised salary and a deadline.** `salaryMin`/`salaryMax` (both nullable — a
posting may quote a floor, a ceiling, both, or nothing), `salaryCurrency` (new `SalaryCurrency`
enum, MMK first because that is what this market quotes) and `closingDate`.
`JobsService.assertSalaryRange` rejects an inverted range, and on update it checks the values that
will be **in force after the patch**, not just the ones the request carries — raising only the
minimum still has to clear the stored maximum. `duplicate()` carries all four across.
`publicJobSelect` and the portal's `jobSummary` expose them, so the public board and the seeker
portal both see them.

**Candidates carry skills.** `User.skills` is the seeker's own list, maintained on
`/portal/profile`; `Candidate.skills` is a **snapshot copied at apply time**, so a later profile
edit never silently rewrites what a recruiter already assessed. Recruiters can edit the
candidate's copy. This is what Hybrid Matching now scores against — it previously had to infer
skills from the tags of the job the person applied to, and still falls back to that for rows that
predate the field.

**`Scorecard` — real interview feedback.** `Interview.scorecardsSubmitted` was a bare counter a
recruiter typed into by hand, so "Awaiting feedback" meant nothing and the INTERVIEWER role had
nothing to do. Now: one row per interviewer per round (`@@unique([interviewId, authorId])`, so a
resubmission edits rather than stacks), with a 1–5 rating, a four-way `ScorecardRecommendation`
(no neutral middle — "maybe" is what a scorecard exists to avoid), and notes. The counter stays,
because the grid reads it without joining, but it is now **derived**: every write recounts and
writes it back. `POST/GET/DELETE /interviews/:id/scorecards` sit on the interviews controller and
are deliberately **not** behind `HIRING_WRITE_ROLES` — writing feedback is the one hiring action
an INTERVIEWER exists to perform. Deletion is by authorship.

**`CandidateNote` — the running thread.** Company-visible by design (the point is that the next
person to open the drawer sees the context), author-only deletion, and a note bumps the
candidate's `lastActivity`. `GET/POST/DELETE /candidates/:id/notes`, same
any-staff-role reasoning as scorecards.

Both new models denormalize `authorName` and use `onDelete: SetNull` on the author — a hiring
record outlives the account that wrote it.

**Verified:** 16 targeted probes — inverted ranges rejected on create and update, floor-only
accepted, the public board exposing the range; skills persisted on create/update and copied at
apply; an INTERVIEWER submitting, a resubmission editing rather than stacking (2 rows, counter
synced to 2), 403 on deleting someone else's, rating 9 rejected, a seeker blocked entirely; notes
created by both an admin and an interviewer, 403 on deleting another's, seeker blocked. **e2e
119/119**, and the seed still runs clean against a fresh database.

**Not done.** No stage history, so the drawer's "timeline" is composed from what already exists
(application date, interviews, offers, notes) rather than a real event log — a `CandidateEvent`
model is the honest fix and was out of scope. Salary is not a filter or a sort on the public board
yet, only a displayed field. Nothing emails a candidate when a job they saved is closing.

## 35. M30 — `?jobId=` on the candidate list (2026-09-28)

One field, for the FE change in doc 1's M44: `QueryCandidatesDto.jobId` scopes
`GET /candidates` to a single requisition's applicants, so `/admin/jobs/:jobId/pipeline` reads a
server-scoped list rather than pulling the company's whole pipeline and filtering it in the
browser. Company scoping is unchanged and still applied first, so the filter can only ever
narrow within what the caller could already see.

**Nothing else was needed.** The "one step forward only" rule the kanban enforced lived entirely
in the FE's `STAGE_PROGRESSION`; `UpdateCandidateDto.stage` is a plain `@IsEnum(PipelineStage)`
and always accepted any stage. Confirmed before touching anything: `PATCH /candidates/:id` with
`Offer`, then `Applied`, then `Interview` all returned `200`.

**Verified:** a second company (`God Plan`, registered fresh) with two jobs and one applicant
each — company-wide list 2, each job's list 1; Career Hub reads 0 from God Plan's `?jobId=` and
gets `404` trying to move their candidate; a seeker gets `403`. e2e 119/119, lint clean.

## 36. M31 — Screening questions on jobs; apply carries answers and a chosen CV (2026-09-29)

FE half: doc 1's M46. One migration, `20260928171815_add_job_screening_questions` (additive
only: a new enum, a new table, three nullable columns on `candidates`).

**`JobQuestion`** — `jobId` (`onDelete: Cascade`, the second cascade in the schema after
`Notification.user`), `prompt`, `type` (new `ScreeningQuestionType`: `TEXT`/`NUMBER`/`YES_NO`/
`CHOICE`, no `@map` since no value has a space), `options` (only meaningful for `CHOICE`),
`required`, `order`. **A job's questions are replaced as a whole set** on every write that
sends `questions`: create nests a `create`; update does `deleteMany: {}` + `create` inside the
same `job.update`, so the job is never seen half-edited; an update *without* `questions` leaves
them alone; `duplicate()` copies them. `JobsService.normalizeQuestions` trims, drops
blank/duplicate options, strips options from non-choice questions, and 400s a `CHOICE` with fewer
than two. DTO: `JobQuestionDto` (nested, `@ValidateNested` + `@Type`), max 10 questions / 10
options, new `MAX.screeningPrompt`/`screeningOption`/`screeningAnswer` bounds.

**Reads.** Every staff job read/write now returns `questions` in order (`withQuestions`
include, `JobWithQuestions` type). `publicJobSelect` includes them (id/prompt/type/options/
required, no `order`), so `GET /public/jobs/:id` is what the apply dialog renders from.
`PortalService.jobSummary` deliberately does **not** — nothing reading an application needs to
re-ask them.

**Apply.** `POST /portal/jobs/:jobId/apply` now takes an optional body (`ApplyJobDto`):
`answers[]` (`{ questionId, answer }`, answer always a string), and optionally
`resumeKey`/`resumeFileName` for a CV uploaded just for this job. A bare `POST` still works
exactly as before, which is right for a job with no questions. Answers are checked by
`portal/screening-answers.ts`'s `checkScreeningAnswers`: unknown question id → 400, missing
required → 400 naming the question, `NUMBER` must be a non-negative decimal, `YES_NO` exactly
`Yes`/`No`, `CHOICE` one of the options; optional blanks are dropped. The already-applied
idempotency short-circuit runs **before** validation, unchanged.

**Snapshots on `Candidate`**, same reasoning as `skills` (M29): `screeningAnswers Json?`
(`{ questionId, prompt, type, answer }[]`, prompt copied so it survives the job's questions being
rewritten or deleted) and `resumeKey`/`resumeFileName` — the uploaded one, or the profile's at
apply time. The upload key goes through the same `assertOwnKey(resumes/<userId>/)` check
`updateProfile` uses.

**Recruiter side.** `GET /candidates/:id/profile` now returns
`{ profile, applicationResume }` (was `{ profile }`), the latter a fresh presigned URL for the
application's own CV, or null. `screeningAnswers` rides along on the ordinary candidate rows.

**Verified:** build and lint clean; new `test/screening-questions.e2e-spec.ts` (12 cases:
ordering and option cleanup, CHOICE < 2 rejected, unknown type rejected, public shape, PATCH
without questions keeps them, duplicate copies them, missing/ill-typed/unknown answers
rejected, foreign CV key rejected, valid apply snapshot, snapshot survives questions being
cleared, no-question job still applies with no body); `candidates.e2e-spec.ts`'s exact
`{ profile: null }` assertion updated. **e2e 131/131 across 16 files** — also the first full
green run since aunghtetnay's PRs. Plus a live curl round trip on the dev API with the seeded
`ei.phyu@`/`candidate@` accounts, every created row deleted afterwards.

**Not done.** Answers aren't queryable/filterable (it's `Json`, deliberately); no auto-reject
rules. A CV uploaded for an apply that then fails validation stays in R2. Deleting a job still
has to delete its candidates first (`Candidate.job` isn't cascading); only its questions go
with it.

## 37. M32 — `position` and expected salary on the seeker profile (2026-09-29)

FE half: doc 1's M47 (which also moved job preferences onto the profile page — FE-only, the
`/portal/preferences` endpoints are unchanged). Migration
`20260928173456_add_seeker_position_expected_salary`: `users.position TEXT`,
`users.expectedSalary INTEGER`, `users.expectedSalaryCurrency "SalaryCurrency" NOT NULL DEFAULT
'MMK'` (reuses M29's enum; monthly by convention, same as `Job.salaryMin`/`salaryMax`).

`UpdateProfileDto` accepts all three; `position`/`expectedSalary` take `null` to clear
(`@IsOptional` passes `null`, Prisma writes it). `expectedSalary` is bounded by
`MAX_NUM.baseSalary`. `ProfileSummary`/`toProfileSummary` carry the three fields, and
`CandidatesService.getProfile`'s select was extended to match, so a recruiter sees them in the
drawer.

**Verified:** build and lint clean, `portal.e2e-spec.ts` extended (empty-profile defaults,
round trip, `null` clears, negative salary and unknown currency rejected) — **e2e 132/132**.

**Not done.** Not snapshotted onto `Candidate` (so the drawer shows the current figure, not the
one at apply time), and not used in matching.

## 38. M33 — AI role matching (Gemini) for recommendations; match percentage (2026-09-29)

FE half: doc 1's M48. No migration.

**Why.** `recommendedJobs` pre-filtered in SQL with `title ILIKE '%role%'` and scored with
`includes()`. A candidate who types "frontend develper" never sees "Senior Frontend Developer",
and "iphone app dev" never sees "Mobile Engineer (iOS)". The new profile `position` (M32) wasn't
used at all.

**`src/ai/`** — `AiModule` (global) + `GeminiService`: plain `fetch` to
`generativelanguage.googleapis.com/v1beta/models/<GEMINI_MODEL>:generateContent`, key in the
`x-goog-api-key` header, JSON mode with a `responseSchema`, `temperature: 0`, zero thinking
budget on Flash models, 8 s timeout. **Optional, like R2**: blank `GEMINI_API_KEY` → every
call returns `null`; a failed/slow call logs and returns `null`, never throws. Env:
`GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-2.5-flash`), both now in `.env.example`.

**`portal/role-matcher.ts`** — `RoleMatcher.match(roles, titles)` → title → `{ relevance
0–100, matchedRole }` plus `source: 'ai' | 'rules'`. The prompt carries **only role strings
and job titles** (numbered, answered by index), nothing personal. Results are cached in memory
on a hash of the exact (roles, titles) pair for 6 h (≤ 500 entries), so an unchanged board is
one AI call per distinct set of roles, not per page view; a new posting changes the title set
and misses the cache on purpose. The model's `matchedRole` is checked against what the
candidate actually typed. **Fallback `matchLocally`**: drops seniority words, glues "front
end" → "frontend", allows 1 typo from 5 letters / 2 from 9, and treats generic words
("developer", "engineer", "manager"…) as not enough on their own — so "Frontend Developer" no
longer matches "Backend Developer". It can't know "React Developer" is frontend; that's the AI's
job. Cache is per process — a restart or a second API replica asks again.

**`job-matching.ts`** — target roles are `preferredRoles` ∪ profile `position`; the headline
is only used when both are empty. `hasPreferences` now counts `position`. `scoreJob` returns
a **percentage**: earned ÷ possible over only the signals the candidate set (role 5, graded
by relevance; category 3; location 2; type 1; mode 1). Someone who only set a role gets 100%
from a perfect role match. Reasons: `Role: <their words>` (≥ 90), `Similar to <their words>`,
or `Matches your headline`.

**`recommendedJobs`** no longer pre-filters by title in SQL — it scores the newest 200 open,
not-applied jobs (also the prompt's size bound), keeps ≥ 35%, and — **when the candidate named a
role or position — only jobs whose title matched it**. Without that rule a job with an unrelated
title could reach ~58% on category/location/type/mode alone (caught while writing this entry;
covered by a spec case). The headline fallback is softer and only adds. Sorted by percent, then
recency. Response gains `matchedBy`; `matchScore` is now the percent.

**Verified:** build/lint clean; **e2e 133/133**. `vitest.config.e2e.ts` sets
`GEMINI_API_KEY: ''` (dotenv never overrides an already-set variable) — **the suite never
calls Gemini**; it ran against the real API once before that was added and passed, but a
billed, networked, non-deterministic dependency doesn't belong in e2e. New spec case: typo +
seniority matched via the local path, "Backend Developer" not matched, position counts as a
preference. Existing cases updated for `matchedBy` and a `matchScore: 100` assertion. **Live
against `gemini-2.5-flash`** with a throwaway candidate on the dev DB (deleted afterwards):
"frontend develper" → *Ryan Senior Frontend Developer* 95 and *Senior Frontend Engineer* 95,
first call 2.3 s, cached repeat 0.1 s; "iphone app dev" + "recruiter" + Remote → *Mobile
Engineer (iOS)* 96 and *Talent Acquisition Partner* 79.

**Not done.** No per-user rate limit on the endpoint (cache bounds cost for unchanged inputs,
not for someone editing their roles in a loop). Pool is the newest 200 jobs; older openings
beyond that aren't considered. Salary expectation (M32) isn't a signal yet. No persistent cache.

## 39. M34 — Recommendations are paginated (2026-09-29)

FE half: doc 1's M49. `GET /portal/jobs/recommended` takes `page` and `pageSize` (≤ 50,
default 10; `limit` is still accepted as the old name for `pageSize`) and returns
`{ hasPreferences, matchedBy, total, page, pageSize, jobs, matches }`. `jobs` is the page in
full. `matches` is **every** match as `{ id, matchScore, matchReasons }`, so a list page can
badge its cards without fetching every recommended job. Ranking is computed in full, then
sliced in memory. The pool is bounded (200) and the AI verdicts are cached (M33), so page 2
is cheap and always consistent with page 1.

**Verified:** e2e 133/133. The fuzzy-match case now also checks that `page=1&pageSize=1`
returns one job, the same `total`, a `matches` index equal to the unpaged ranking, and that
page 2 starts at the second-ranked job.

**Dev gotcha found this session:** running `npm run build` in `api/` while `npm run start:dev`
is watching wipes `dist/` under the running process. The watcher's restart then dies with
`ERR_MODULE_NOT_FOUND …/dist/auth/auth.controller.js`. To type-check while the dev server
runs, use `npx tsc --noEmit -p tsconfig.build.json`. If it has already happened, save any
file in `src/` (or restart `start:dev`) and it recompiles.

## 40. M50 — Sign-in is case-insensitive; account input is trimmed (2026-09-30)

First item of the improvement plan. UAT found two failures with one cause: the address a
person types was not the address that was stored. `Candidate@…` returned 401 where
`candidate@…` worked — which phones cause routinely by capitalising the first letter — and
`" a@b.com "` was rejected as malformed rather than trimmed.

Fixed at both ends. `src/common/normalize-email.ts` exports a `@NormalizeEmail()`
class-transformer decorator, applied to the *account* email on `LoginDto`,
`RegisterCandidateDto`, `RegisterEmployerDto` (`adminEmail`, `supportEmail`),
`ForgotPasswordDto` and `InviteUserDto`; every address written from here on is canonical.
`src/common/trim-text.ts` does the same for `name`, `companyName`, `headquarters` and
`adminName`, so a name of three spaces now fails `@MinLength(2)` instead of passing it.

**A lower-cased `findUnique` was considered and rejected.** Rows created before this change
are stored however they were typed, and the production DB could not be inspected, so a
lower-cased point lookup would have stopped finding those accounts — locking those people out
while "fixing" the lookup. `UsersService.findByEmail` therefore uses `findFirst` with
`mode: 'insensitive'`, which matches old and new rows alike. No data migration was needed.

A candidate row's `email` and a demo request's are deliberately left as typed — they are
free-text contact details, not login identities.

**Verified:** lowercase, uppercase, mixed case and padded addresses all sign in and resolve to
the same account; a wrong password and an unknown address still return 401; a CAPS duplicate
registration returns 409 and a padded one 201; a blank name returns 400. e2e 132/133 (the one
failure is `portal-preferences`, which expects `matchedBy: 'rules'` while `GEMINI_API_KEY` is
set — pre-existing, unrelated). Lint clean.

## 41. M51 — Résumé uploads are restricted by type and size (2026-09-30)

Second improvement-plan item. `POST /portal/profile/resume-upload-url` would issue a signed
PUT URL for `cv.exe` of any size — the only check was that `fileName` and `contentType` were
non-empty strings. Because the file goes **straight to R2** and never passes through this API,
that request is the one and only place it can be turned away.

`RequestResumeUploadDto` now mirrors `RequestAvatarUploadDto`, which already had this right:
`contentType` is `@IsIn(RESUME_CONTENT_TYPES)` (PDF, `msword`, `…wordprocessingml.document`)
and `contentLength` is a required int capped at `RESUME_MAX_BYTES` (5 MB). Both are passed to
`StorageService.getUploadUrl`, which signs them into the URL — so **R2 itself** rejects a PUT
whose type or body size differs, not just this validator. A caller cannot ask for a PDF and
then push something else through the same URL.

`PortalService.getResumeUploadUrl` additionally checks the file *extension* against
`RESUME_EXTENSIONS`, since the stored object keeps the uploaded name and that name is what a
recruiter's browser sees on download; a `.exe` declaring itself `application/pdf` is refused.

**Breaking for older clients, deliberately:** `contentLength` is required, so a deployed web
build that doesn't send it gets a 400. The matching FE change is doc 1's M51; deploy both.

**Verified:** e2e 132/133 (same pre-existing `portal-preferences` failure). The rewritten
portal spec asserts 400 for an executable, for a mismatched extension, for 6 MB, and for a
missing `contentLength`; and 503 — i.e. through validation, as far as unconfigured storage —
for a valid PDF and a valid DOCX. Lint clean.

## 42. M52 — Email verification on signup (2026-09-30)

The reason no "confirm your email" mail ever arrived: **there was none to send.**
`AuthService` didn't import `MailService` at all. `POST /auth/register` wrote the row and
returned a session, and the account was usable immediately — so anyone could sign up as
`someone.else@company.com` and apply to jobs as them, with nothing on the recruiter's side to
tell. Configuring `RESEND_API_KEY`/`MAIL_FROM` could not have fixed it.

**Schema.** Three fields on `User`, mirroring the invite and reset token pairs that were
already there: `emailVerifiedAt DateTime?` (a timestamp, not a boolean, so "when" stays
answerable), `verifyTokenHash String? @unique` and `verifyTokenExpiresAt DateTime?`. Only the
SHA-256 hash is stored, same as the other two. TTL is 3 days (`VERIFY_TOKEN_TTL_MS`) — longer
than a password reset, because nothing is at risk if an unused link sits in an inbox
overnight, and an hour would strand anyone who reads their mail the next morning.

**The migration backfills `emailVerifiedAt = createdAt` for every existing row.** Those
accounts were created when no verification existed; retroactively locking real users out of
applying on deploy day would be a worse outcome than trusting them. Verified locally: 22 of 22
rows backfilled.

**Endpoints.** `POST /auth/verify-email` is unauthenticated — the link is usually opened in a
browser with no session, and the token is itself the proof — and returns a fresh `AuthResult`
so the FE can drop a session still carrying `emailVerified: false`.
`POST /auth/resend-verification` is guarded, unlike `forgot-password`: taking an address in
the body would make it an open mail relay pointed at anything someone typed. It is a no-op for
an already-verified account. `AuthResult.user` (and therefore `/auth/me`) now carries
`emailVerified`, derived from `emailVerifiedAt`.

**What is gated: applying, and nothing else.** `PortalService.applyToJob` throws 403 for an
unverified account, checked *after* the idempotency short-circuit so an application that
already exists still reads back. Browsing, saving, recommendations and profile edits stay
open — applying is the one action a recruiter then acts on believing the address is real, and
freezing the whole product to enforce verification costs more than it protects.

`acceptInvite` also sets `emailVerifiedAt`: accepting an invite means following a
high-entropy link delivered to that address, which is exactly what verification proves.
Asking an invitee to confirm twice would be theatre. `prisma/seed.ts` marks its demo accounts
verified too — nobody can read mail sent to `@careerhub.io`.

**Test debt this exposed.** Every spec that registered a candidate and then applied started
failing, correctly. `test/confirm-email.ts` confirms the row directly — the raw token is never
persisted, so a test can't fish the link out of the database — and the gate itself is tested
properly in `auth.e2e-spec` against the real mail spy.

**A separate, pre-existing hazard worth knowing about:** the suites run in parallel and each
`afterAll` deletes users by the shared `@e2e-test.local` domain. One failed run leaves rows
behind, and the orphans then break *every* suite's cleanup on the next run with
`saved_jobs_userId_fkey`, which looks exactly like a code regression and is not. Purging the
test domain by hand clears it. Not fixed here; noted so the next person doesn't chase it.

**Verified:** e2e 135/136 — three new tests (link works and is single-use; resend rotates the
token, requires a session and goes quiet once verified; apply is 403 until confirmed while
browsing, saving and profile edits still work). The one failure is `portal-preferences`
expecting `matchedBy: 'rules'` while `GEMINI_API_KEY` is set — pre-existing, unrelated. Lint
clean.

**Still required before this works in production:** `MAIL_FROM` must point at a verified
sender domain. Until then Resend only delivers to the account owner's own address, and an
unverified candidate cannot apply.

## 43. M53 — Stage history, time-in-stage, and rejection reasons (2026-09-30)

Stage 2's keystone. Nothing recorded *when* a candidate moved, only where they are now, which
left the ordinary recruiting questions unanswerable: who has been sitting in Screening for
twelve days, where does the funnel leak, how long does a hire take. All three are reads over
one new table.

**`CandidateStageEvent`** — one row per move: `fromStage` (null for the opening event),
`toStage`, `authorId`/`authorName` (`SetNull` + a denormalised name, same reasoning as
`CandidateNote.authorId` — losing a staff account must not erase the history), an optional
`reason` and free-text `note`, and `createdAt`. `Candidate.stage` still holds the current
stage; this is the trail behind it, not a replacement.

**`RejectionReason` enum** — structured *and* countable is the point. Free text alone cannot
be grouped, and a rejection nobody can group is a rejection nobody learns from. The note
beside it carries what no fixed list would cover.

**Writes.** `CandidatesService.update` writes the candidate and its event **in one
transaction**, so a recorded move and the history of it can never disagree. An opening event
is written at creation too — by `create` (author: the staff member) and by
`PortalService.applyToJob` (author: "Applicant", because nobody on the hiring side moved
anything) — so "time in Applied" is measurable from the moment the candidate existed rather
than from their first move. A `reason` without a stage change is a **400**, not a silent drop:
a recruiter who typed one and got a 200 would reasonably believe it was filed.

**Reads.** `GET /candidates/:id/stage-history` returns the trail oldest-first with a
`durationMs` per entry — each stage runs until the next move, and the last runs until now,
which is the number the board cares about. Readable by every staff role including
INTERVIEWER, same as notes: knowing how long someone has waited is context, not a write.
`GET /candidates` now also carries **`stageSince`** per row, via a single `take: 1` include,
so the board can age every card from one request instead of one per candidate.

**The migration backfills one synthetic event per existing candidate**, dated `lastActivity`,
`authorName: 'System (backfilled)'`, `fromStage: null`. Without it every existing candidate
would read as "never moved". It is an approximation and the author name says so rather than
inventing a person; the real previous stage is not recoverable. Verified: 50 candidates, 50
events.

**Verified:** e2e 137/138 — two new tests (every move recorded with reason, author, ordering
and duration, and `stageSince` on the list agreeing with the newest event, all company-scoped;
and a reason refused without a stage change, including the re-send-the-same-stage case). The
one failure is the pre-existing `portal-preferences` Gemini assertion. Lint clean.

**Not built yet, and now unblocked:** funnel and time-to-hire reporting, the candidate-facing
application timeline, and bulk actions.

## 44. M54 — Bulk stage moves and reassignment (2026-09-30)

Completes Stage 2. The grid's "Bulk actions" button existed and did nothing; screening fifty
applicants meant fifty PATCHes.

`PATCH /candidates/bulk` takes `{ ids, stage?, owner?, reason?, reasonNote? }`. **Declared
before `PATCH :id`** — Nest matches in declaration order, and `:id` would otherwise swallow
`/bulk` and try to update a candidate with that id.

**It reports what happened instead of just succeeding**, which is the part that matters at
this size: `{ moved, unchanged, notFound }`. `unchanged` is a candidate already in the target
stage — not an error, nothing to do. `notFound` covers an unknown id *and* another company's,
deliberately not distinguished: saying which is which would confirm the row exists. Duplicate
ids in the body are de-duplicated, or they would be counted twice.

**One transaction for the whole batch.** A half-applied bulk move is worse than a failed one,
because nothing on screen would say which half. Stage events are written with `createMany`
inside it, so the history stays complete at any size.

**Notifications run after the transaction, in batches of ten.** A slow mail provider must not
hold a write lock; 200 simultaneous sends is a good way to get rate-limited; 200 sequential
ones would keep the request open for a minute. `notify` already swallows its own failures, so
a bounced email cannot undo a move that happened. The message body is now shared with the
single update (`stageChangeMessage`), so a candidate cannot tell which way they were moved —
and it says nothing about *why*: the rejection reason is internal, and a fixed enum is not
something to send a person verbatim.

`BULK_MAX` is 200 — comfortably more than a page of the grid, which is what anyone selects,
and bounded so the transaction stays short. An empty `ids`, a body with neither `stage` nor
`owner`, and a reason without a stage change are all 400s.

**Verified:** e2e 139/140 — two new tests (a mixed batch reporting 2 moved / 1 unchanged /
2 skipped, with per-candidate history written, no event for standing still, and the other
company's row untouched; and the validation cases including the 201-id batch and an
owner-only change reporting `moved: 0`). The one failure remains the pre-existing
`portal-preferences` Gemini assertion. Lint clean.

## 45. M55 — `GET /analytics/pipeline`: real funnel, time-to-hire, stalled, rejection reasons (2026-09-30)

New `AnalyticsModule`. Everything here reads `CandidateStageEvent`, which is why none of it
could exist before M53.

**The funnel is now a cohort funnel.** Of the candidates who applied in the window, how many
*ever* reached each stage. The old client-side version inferred it from each candidate's
current `stage`, which cannot tell someone who interviewed and was then rejected from someone
who never interviewed — and separating those two is the entire reason a funnel exists.
`Rejected` is never a step: it is a branch off the path, reported separately by reason.

`FUNNEL_STAGES` is pinned to the canonical order on purpose. A company can rename and reorder
its stages for display, and letting that reorder the funnel would silently corrupt every
conversion number.

**Time in stage counts completed spells only.** A spell is one event to the next; the last
event has no next one, so that spell is still running and is excluded. Including it would mean
every average drifts upward simply because time passes. `samples` is returned alongside, so a
mean over three candidates is not read as a trend. Median as well as mean, for the same reason
time-to-hire reports both: one six-month outlier wrecks a mean over a handful.

**Two different windows, deliberately.** The funnel, time-in-stage and time-to-hire are about
a *cohort* — candidates who entered in the window, with their whole history, including events
after it, because "how far did this intake get" is a question about the people. Rejections are
about *activity* — rejections that happened in the window, whenever the candidate applied,
which is what a hiring lead actually asks about a quarter. `stalled` is neither: it is current
state, and a date filter there would hide exactly the oldest candidates it should surface.

`Unrecorded` is a named rejection bucket rather than a dropped row — it covers rejections made
before reasons were required, plus the backfilled history. Dropping them would produce a total
that doesn't match the pipeline.

Reads are open to every `STAFF` role including INTERVIEWER: these are aggregates with no
individual candidate in them, same reasoning `PipelineStagesController` applies. `days` is
capped at 730 and floored at 7.

**Verified:** e2e 143/144, with a new `analytics.e2e-spec` (4 tests) whose fixture moves
candidates through the API so the history is written the way a real account writes it. It
asserts the thing that matters most: a candidate who reached Interview and was then rejected
is counted in **both** the Interview reach and the rejections. Also checks Rejected is absent
from the funnel, Hired absent from time-in-stage, completed-spell sample counts, company
isolation, and the `days` bounds. Lint clean.

## 46. M56 — Employer approval, plan limits, rate limiting (2026-09-30)

Stage 3. Three gates that the schema already described and the code had never once enforced.

### Approval

`CompanyStatus` gains `Pending`, and it is the new default. Self-signup used to return a token
with the company `Active`, so anyone could register a company and have jobs on the public
board seconds later. **`Suspended` was equally decorative — the string "Suspended" appeared
nowhere in `src/` outside the schema.** Suspending a company did nothing at all.

`PUBLICLY_VISIBLE` in `JobsService` is now `{ status: 'Open', company: { status: 'Active' } }`,
defined once and used by the list, the detail route and the facet counts, so the three can
never disagree about what is public. `PortalService.applyToJob` checks the same thing: without
it a suspended company's job stays applicable by direct id after vanishing from every listing,
and an application nobody will read is worse for the candidate than a 404.

**Publishing is the line, not using the product.** A pending company can write its profile,
invite its team, draft jobs and run its pipeline. `assertCanPublish` fires only on the
transition *into* `Open`, so a pending company can still edit and reopen its own drafts. The
message distinguishes pending from suspended, because those call for completely different
actions from the reader.

The migration only changes the *default*. Existing rows keep their status — retroactively
un-approving live companies would pull their jobs off the board on deploy.

### Plan limits

`CompanyPlan` had existed since the first migration and changed nothing. `src/common/plan-limits.ts`
meters the two levers that cost the platform money: **open jobs** and **team seats**. Starter
3/3, Growth 15/15, Enterprise unlimited.

`Infinity` rather than a large sentinel: `999999` eventually shows up in a UI as "999999 seats
remaining", and a comparison against it is indistinguishable from a real limit. It crosses the
wire as `null`.

Counted at the moment of the action rather than tracked as a running total — a stored counter
drifts the first time a job is closed by a path that forgets to decrement it, and neither is a
hot path. Drafts, paused and closed jobs are free. `Invited` members count against seats: an
unaccepted invitation still holds the seat, or a company could invite past its plan and let
the seats fill themselves. `Deactivated` does not, which is the point of deactivating someone.

Company reads now return `usage`, so the UI never keeps its own copy of the limit — a limit
the client mirrors is one it will eventually disagree with the API about, and the disagreement
surfaces as an unexplained 403.

### Rate limiting

`@nestjs/throttler`, registered globally via `APP_GUARD` so a route added later is limited by
default rather than by someone remembering. One `default` throttler at a deliberately generous
300/min — meant to catch a runaway script, not to shape normal use, because a limit that
interrupts a recruiter working a pipeline teaches people the app is broken.

Three tiers *override* `default` per route rather than declaring named throttlers: a named
throttler in `forRoot` applies to **every** route, so declaring an `auth` tier there would cap
the whole app at five requests a minute. `ThrottleAuth` 5/min on login, reset, accept-invite,
verify-email and change-password. `ThrottleMail` 3 per 5 min on forgot-password,
resend-verification and the public demo-request — stricter and over a longer window, because
the abuse there is mailbombing a third party. `ThrottleSignup` 10/hour on both register routes.

Honest limitation, documented in the module: the counters are in-memory and per-process, so
two API containers each allow the full quota. Correct for the single container this runs on;
the step up is a Redis storage adapter, not a rewrite. Keyed by IP, so it slows a single
source, not a distributed one.

### The test-config bug this uncovered

Adding throttling made the suite fail, which led to `vitest.config.e2e.ts`'s `test.env` block
being **silently ignored** — `GEMINI_API_KEY` and the new `RATE_LIMIT_DISABLED` never reached
`process.env`. That is the real cause of the `portal-preferences` failure that had been
written off as pre-existing and unrelated for this entire session: the suite was calling the
**live Gemini API on every run** while asserting against the local fallback. Moved to
`test/setup-env.ts` via `setupFiles`.

Two things worth knowing for next time: the container bind-mounts only `src`, `test` and
`prisma`, so a change to `package.json` or a root config file needs `docker compose up -d
--build` before the container sees it at all. And `ThrottlerModule`'s `skipIf` is evaluated
per request, which is what lets `rate-limiting.e2e-spec` switch limiting on for itself while
the rest of the suite runs without it.

**Verified:** **e2e 155/155, the first fully green run of the session.** Two new specs:
`company-approval.e2e-spec` (4 tests — pending by default; sets itself up but cannot publish,
on create and on transition; cannot approve itself; publishes and appears publicly once an
operator approves; suspension removes it from the detail route, the listing and applications
alike) and `plan-limits.e2e-spec` (4 tests — the Starter cap, drafts being free, closing a job
freeing a slot, an already-open job never re-checked, seats counting unaccepted invites,
deactivation returning a seat, reported usage, and Enterprise genuinely unlimited rather than
hidden) and `rate-limiting.e2e-spec` (3 tests — five answered logins then 429s, the stricter
mail tier, and twenty ordinary authenticated requests untouched). Lint clean.

**Operational finding, unrelated to this work:** the Resend account has hit its
`monthly_quota_exceeded`. Verification and invite mail will not send in production until that
resets or the plan changes.

## 47. M57 — Search wildcards, closing dates, job archiving, password strength, security headers (2026-09-30)

Five correctness and hardening fixes, batched because each is small.

**Search wildcards.** Prisma compiles `contains` to `LIKE '%value%'` and passes the value
through untouched, so `%` typed into the public job search returned every job and `_` matched
any character. `escapeLike` escapes the backslash first — escaping it last would double-escape
the backslashes the other two rules add. Not an injection (the value is still a bound
parameter), just a search box that ignored what you typed.

**Closing dates.** A date in 2020 used to be accepted, and nothing ever closed a job when its
date passed. Now `assertClosingDateAhead` rejects a past date *on setting it* — on create, and
on update **only when the value changes**, because the form posts the whole object back and a
blanket validator would make an already-expired job impossible to edit. Expiry itself is a
filter in `publiclyVisible()`, not a scheduled job: a cron can fail, run late, or be missing
in a new environment, and a board quietly showing expired roles is exactly what candidates
notice. The stored status stays `Open` so the recruiter still sees it needs a decision.
`applyToJob` applies the same rule, so an expired job cannot be applied to by direct id.

**Archiving.** `Job.archivedAt`, and deliberately **no hard delete**: a job owns its
applicants, interviews, offers and hires, so deleting the row would destroy the hiring record
of everyone who ever applied to it. `DELETE /jobs/:id` archives and closes in one step —
leaving an archived job `Open` would keep it counting against the plan quota. `POST
/jobs/:id/restore` brings it back as `Closed`, never straight to `Open`: republishing is a
decision and must pass the plan check like any other. `GET /jobs?archived=true` is the archive
view, not a filter on top of the live list.

**Password strength.** The only rule was eight characters, so `password` was accepted.
`IsStrongPassword` is ten characters plus one of each case and a digit, plus a `NotContains`
on `assword` so the rules cannot be satisfied by the obvious thing that satisfies them.
Deliberately not a strength meter or a breach-list lookup — both are better and both are a
different piece of work — and deliberately no forced punctuation or rotation, because rules
people cannot satisfy are rules people work around with `Password1!`.

**`LoginDto` keeps the bare `@MinLength(8)`.** Applying the rules at sign-in would lock out
everyone who set a password before they existed, and would tell an attacker which guesses were
shaped like real passwords.

This broke 63 test literals, because `Password123!` contains `assword` — the rule working as
intended. The suite now uses `E2eStrongPw9`. Logins to the **seeded** `@careerhub.io` accounts
kept `Password123!` via a named `SEED_PASSWORD` constant: `prisma/seed.ts` writes the hash
directly, so those accounts still work even though the app would now refuse to *set* that
password. **That inconsistency is deliberate but worth resolving** — the seed password should
be rotated, and it is the same one flagged earlier as publicly exploitable on production.

**Security headers.** `helmet`, plus `disable('x-powered-by')`. CSP and HSTS are explicitly
**off** here: this process serves JSON to a separate SPA origin and never returns a document,
so a CSP on these responses protects nothing, and HSTS from a service behind the TLS
terminator is ignored. Both belong on Caddy. Turning them on here would look like coverage
without being any. Verified live: `X-Content-Type-Options`, `X-Frame-Options` and
`Referrer-Policy` present, `x-powered-by` gone.

**Verified:** e2e 160/160. Five new tests — weak passwords refused at every point one is set
while sign-in still accepts an old one; a past closing date refused on create and on change
while an already-expired job stays editable; an expired job disappearing from the public board
with no task running and staying `Open` on the company's own; archive keeping the row,
appearing only in the archive view, refusing republish, and restoring as `Closed`; and `%`
and `_` matching nothing instead of everything. Lint clean.

## 48. M58 — Withdraw, candidate timeline, interviewer scope, calendar invites (2026-09-30)

The remaining must-have items, batched.

**Withdraw.** `POST /portal/applications/:id/withdraw`. There was no way to do this at all:
once applied, an application sat in someone's pipeline forever. The stage moves to `Rejected`
so the recruiter's board is correct — the person is out of the funnel either way — and a new
`Candidate.withdrawnAt` records that it was the candidate's decision, which is a **different
fact** and the one the portal shows. The stage event carries `WithdrewOrUnresponsive`, so the
rejection breakdown counts it honestly instead of attributing it to the team.

`withdrawnAt` is a column rather than something derived from the stage event's author name:
that name is free text, and inferring intent from it would break the first time someone is
called "Applicant". The stage event gets **no `authorId`** — the candidate is a `User`, but
not a member of the company whose history this is, and linking them there would make them look
like staff in every read of it.

**Candidate timeline.** `GET /portal/applications/:id` now returns `timeline`, and it carries
**stage and date only**. The rejection reason, the internal note and the recruiter's name are
all internal; a test asserts none of them appear in the response, including the note's text
anywhere in the serialised body.

**Interviewer scope.** An `INTERVIEWER` could read every candidate in the company — every
application, note and scorecard, for roles they had nothing to do with. Read-only, but a
company's whole hiring file is not "read-only data".

Fixing this needed real identity, so `Interview.panelUserIds` joins the existing free-text
`panel`. Names are resolved to accounts at schedule time (the scheduling form already picks
from the company's team), matched case-insensitively but **exactly** — this decides who can
read a candidate's file, and a near-match is not a match. An unresolved name contributes no
id, which fails closed. The migration backfilled by name within each company: 22 of 28 rows
resolved; the rest stay empty, granting less than before rather than more.

`src/auth/interviewer-scope.ts` holds the rule as where-clause fragments so candidates and
interviews cannot disagree. Everything on the candidate side funnels through
`CandidatesService.findOne`, so scoping it once covers the drawer, the notes, the profile and
the stage history. **404, not 403**, so an out-of-scope id cannot be used to confirm a
candidate exists. `panelUserIds` is re-resolved whenever the panel changes, or removing
someone would leave them able to see the candidate.

**Calendar invites.** An interview was emailed once as prose and never appeared in anyone's
calendar. `buildInterviewInvite` produces an RFC 5545 VEVENT, attached to the mail the
candidate already gets (`MailService` now takes `attachments`, base64-encoded for Resend).

Three details are what make it work rather than merely exist: **`UID` is stable per
interview**, so a reschedule updates the entry the candidate has instead of adding a second
contradictory one; **`SEQUENCE` advances** every send, because clients silently ignore an
update whose sequence has not moved — exactly the case this feature exists for; and
**`METHOD:CANCEL` with `STATUS:CANCELLED`** actually removes the entry, where a plain update
would leave it sitting there. Text is escaped (a comma in a job title truncates the line
otherwise) and lines are folded at 75 octets.

Nothing is attached for `proposed`: there is no agreed time yet, and an invite for a slot the
candidate has not chosen would put a meeting in their calendar that may never happen.

A **real bug caught by lint here**: `'\;'` in the escape chain is just `';'` in JavaScript, so
semicolons were not being escaped at all. `no-useless-escape` flagged it.

**Verified:** e2e 164/164. New tests — a withdrawal landing as `Rejected` with `withdrawnAt`
set and `WithdrewOrUnresponsive` on the event, refused twice and refused on someone else's
application; a candidate timeline in order with no reason, note or author anywhere in it; an
interviewer seeing only their own panel's candidates (list, by id, notes and stage history all
404 out of scope) while a recruiter still sees everything; and an invite whose UID is stable,
whose SEQUENCE advances on reschedule, and which switches to CANCEL on cancellation. Lint
clean.

## 49. M59 — Interview join details, and times in the company's zone (2026-10-01)

Found by the user, and the more damning half was my own: an interview carried only its
`mode`, so the invite said "Video, about 45 min" and stopped. There was **nowhere to put a
link** — not a missing UI, a missing column.

`Interview.meetingLink` and `Interview.location`. Required **by mode**, in the service rather
than the DTO, since the rule spans two fields: `VIDEO` needs a link, `ON_SITE` needs an
address. `PHONE` is deliberately optional — the default arrangement is that the company calls
the number already on the candidate's profile, and forcing a line of text to say so produces
a field people type "n/a" into. On update the check runs against the mode that will be in
force **after** the patch, so switching an on-site round to video demands a link even though
the request only named `mode`.

Nullable, because existing rows predate both and must stay readable.

**The `.ics` I added in M58 had no `LOCATION` or `URL`.** That is worse than not attaching
one: the entry lands in the calendar looking complete and tells the candidate nothing. Both
properties are now emitted — Google and Outlook turn a URL in `LOCATION` into a join button,
and `URL` is the standard property for clients that prefer it.

**Times were written in UTC.** `dateTimeFormatter` was a module-level `Intl` with
`timeZone: 'UTC'`, so a 10:00 interview in Yangon reached the candidate's inbox as "3:30 AM
UTC" — a conversion they had to do by hand, and misreading it means missing the interview.
`Company.timeZone` (IANA, default `Asia/Yangon`) now drives a per-company formatter, with the
zone name kept in the output so the time is never ambiguous. Not the *candidate's* zone,
because nothing reliably records one; the attached `.ics` covers that, since a calendar
converts to whatever device opens it. An invalid stored zone falls back to UTC rather than
throwing, since an exception there would take down the whole notification.

**Verified:** e2e 166/166. Two new tests — a video round without a link and an on-site round
without an address both refused while a phone round passes; the link appearing in the email
body *and* as both `LOCATION` and `URL` in the calendar attachment; a mode switch re-checked
against the new mode; and `03:30Z` rendering as `10:00` rather than `3:30 AM UTC`. Lint clean.

**Still open:** interview reminders. That needs a scheduler, which this app does not have yet.

## 50. M61 — Membership: access gating, request flow, offline activation (2026-10-02)

A company can sign up without being a customer. Registration creates the account; a
membership is what unlocks the product, and sales grants it offline.

### Why this is not a boolean

`MembershipStatus` has four states. `NEVER_MEMBER` and `EXPIRED` both mean "no access right
now", and a boolean would collapse them — but one wants an invitation and the other a
renewal, and pitching a lapsed customer as though they had never paid is exactly the sort of
thing people remember. `hasBeenMember` is derived from `membershipActivatedAt`, which is
never cleared, so the distinction survives any number of lapses.

### Reusing `CompanyPlan` rather than inventing plans

There were already exactly three plans with **enforced** quotas (`PLAN_LIMITS`: open jobs and
team seats). A second plan concept would have meant two answers to "which plan is this
company on". `PLAN_CATALOGUE` adds the presentation layer — name, price, features — on top of
the same enum, and activation writes `Company.plan` as well as `activePlan`, so the quotas
follow the plan that was actually sold rather than the one ticked at signup.

**Every price and feature string is a placeholder** and marked as such. Nothing branches on
them; replacing that object is the whole job.

### Two independent gates

`CompanyStatus` (Pending/Active/Suspended) asks *is this a legitimate company*, and a platform
operator answers it. `MembershipStatus` asks *has it paid*, and sales answers it. They are
deliberately separate and both must pass. The test helper has `activateCompany` for a fully
enabled tenant and `grantMembership` for a membership *without* platform approval, which is
what `company-approval.e2e-spec` needs to keep testing the gate it is about.

### Enforcement

`ActiveMembershipGuard` on jobs, candidates, interviews, offers, hires, analytics,
pipeline-stages and users. **Not** on companies (Company Profile must stay reachable — a
company may need to finish its details before anyone will activate it) or on
`/membership` itself (gating that would leave a new customer with no way to become one).

**Read from the database on every request, never from the JWT.** Membership changes out of
band and an access token lives fifteen minutes; a claim in the token would keep a lapsed
company inside the product for a quarter of an hour, and delay a new customer's access by the
same. The cost is one indexed read by primary key. The 403 carries
`code: 'MEMBERSHIP_REQUIRED'` and the status, so the client can route to a renewal screen
rather than a first-time pitch.

`PLATFORM_OPERATOR` bypasses: they are Career Hub staff looking *at* a tenant, and an expired
company is the one they most need to look at.

### The stored status is a cache, the expiry date is the fact

`effectiveStatus()` treats an `ACTIVE` membership past `membershipExpiresAt` as `EXPIRED`
whether or not anything has run to write that down — the same reasoning the job board applies
to closing dates, and for the same reason: a scheduled task that fails or is missing in a new
environment would keep granting access that has lapsed.

**A bug the tests caught:** I applied that rule on read but not on write, so the compare-and-set
in `request()` matched on the stored status and a membership that lapsed *by date* could never
be renewed — it read as EXPIRED everywhere and stored ACTIVE, so the claim matched nothing and
the company was told a request was already open. The `where` now carries both branches.

### Duplicate prevention

A single atomic `updateMany` whose `where` includes the current status — a compare-and-set.
Two simultaneous requests cannot both match, so a double-click, a replayed POST on refresh and
a second tab all resolve to one request and **one email**. Verified by firing two concurrently
and asserting one 200, one 409, one row, one send.

### Email

Sent after the transaction commits, never inside it, and wrapped so a provider outage cannot
undo a recorded request — a membership request that vanished because email was down is the
worst failure available here, because the company would be told nothing happened while sales
has no idea they asked. Recipient is `SALES_EMAIL`, defaulting to `sales.careerhub@gmail.com`.

### Offline activation

`POST /membership/:companyId/activate` — `PLATFORM_OPERATOR` only. Takes an optional plan
(defaults to what was requested) and an optional expiry. Closes the open request as `APPROVED`
with a note, in the same transaction. `POST /membership/:companyId/expire` ends one on the
spot. `GET /membership/:companyId/requests` is the audit trail.

### History

`MembershipRequest` is never deleted. A company that lapsed and came back has several rows,
and "have they been a member before" stays answerable long after. `requestedByName`/`Email`
are denormalised beside the relation for the same reason `CandidateNote.authorName` is.

**The migration grandfathers every existing company in as ACTIVE** on the plan they signed up
with. The column default is `NEVER_MEMBER`; applying that retroactively would lock every
existing customer out of their own pipeline on deploy.

**Verified:** e2e 178/178, with a new `membership.e2e-spec` (12 tests) covering the full state
machine, every gated endpoint refused by API, concurrent duplicate requests, pending surviving
a fresh login, operator-only activation, a lapsed expiry date, renewal preserving history, and
a plan that is not on sale. Smoke-tested against the running API end to end. Lint clean.

## 51. M64 — Companies list: derived membership status, pagination, search (2026-10-03)

Two findings from one question ("is there no pagination, and does an expired membership still
show Active?").

**The list reported the stored column, not the derived status.** `MembershipService
.effectiveStatus()` treats an `ACTIVE` membership past its expiry as `EXPIRED` — the guard
uses it, `/membership` uses it, and `/companies` did not. So the one screen a platform
operator scans the estate from said **Active** for a company the access guard was already
refusing. Reproduced by backdating `membershipExpiresAt`: the list said `ACTIVE`, the detail
said `EXPIRED`, `/jobs` returned 403.

`withUsage` now derives it, and nulls `activePlan` unless the membership is live, so a lapsed
plan cannot render as though still in force. That is three readers of one definition instead
of two readers and one copy.

**`GET /companies` returned every company, unbounded.** Fine at nine, a problem at nine
hundred — and the operator's own screen is the first to fall over, exactly when there are
enough tenants to need it. Now `{ items, total, page, pageSize }` with `q` searching name and
careers slug, `pageSize` capped at 100, ordered newest-first (an operator opens this to deal
with whoever just signed up). The search escapes LIKE wildcards, same as the job board.

This is a **breaking response-shape change** for the one caller.

**Verified:** e2e 180/180, two new tests — the derived status agreeing across the list, the
detail and the guard; and pagination, search, a literal `%`, and the page-size cap. Lint clean.

**Note to self:** the three test failures this change appeared to cause were my own doing —
I had backdated `CO-1`'s expiry while probing and left it that way, which locked out the
seeded users two other specs log in as. Restoring the row fixed them. Mutating seeded data to
reproduce something needs undoing in the same breath.

## 52. M65 — Membership expiry notices, and the first scheduled job (2026-10-03)

Nothing told a company its membership was lapsing. They found out by being locked out.

`@nestjs/schedule` arrives for this, and `MembershipScheduler` runs once daily at 08:00
Asia/Yangon: warn anything expiring within 7 days, then settle anything already past its
date. Warn before expire, or a membership lapsing today would be expired before it was ever
warned about.

**The job is explicitly not the source of truth, and the comment in it says so.**
`ActiveMembershipGuard` derives access from the expiry date on every request, so a membership
is over the moment its date passes whether or not this has run. If the cron fails, is paused,
or is missing from a new environment, **access stays correct and only the emails are lost** —
which is the right way round, and the same reasoning the job board's closing dates and the
seeker's interview list already follow. Writing `membershipStatus` here is housekeeping so
the operator's screens show the settled value.

**Every claim is a compare-and-set**, the same trick the membership request uses: the warning
claims the row by stamping `membershipExpiryNoticeAt` where it is still null, and the expiry
claims it by flipping `membershipStatus` where it is still ACTIVE. Two instances running the
same cron minute cannot both email the same company. There is one container today; that is a
deployment detail, not something to rely on.

`membershipExpiryNoticeAt` is cleared on activation, which re-arms the warning for the next
term — without it, a company that renewed would never be warned again.

Mail goes to the company's own active admins, because they are the people who can act on it.
A company with no reachable admin is logged as a warning rather than silently skipped: it
cannot renew itself and sales needs to know that rather than wonder why nobody replied. The
whole send is wrapped — this runs unattended, and one bounced address must not stop the batch.

Daily rather than hourly on purpose: this sends email to customers, and the precision hourly
would buy is not worth the risk of a bug mailing them twelve times.

**Verified:** e2e 181/181, with a new test driving the scheduler directly — warns once with
the right day count to the right admin, does not warn again the next morning, expires and
notifies, does not re-expire, and re-arms the warning after a renewal. Container rebuilt and
the app confirmed starting with `ScheduleModule` loaded. Lint clean.

**Now one small step away:** interview reminders, which have wanted a scheduler since M59.

## 53. M67 — Interview reminders (2026-10-03)

Owed since M59, and cheap now that `ScheduleModule` exists. `InterviewsScheduler` runs
alongside the membership job at 08:00 Asia/Yangon and reminds about interviews in the next 24
hours.

**It reuses `announce`**, so the reminder carries the same joining details and the same `.ics`
as the original invite. A reminder that says only "you have an interview tomorrow" sends the
candidate hunting for the first email, which is the thing it exists to prevent.

Running at 08:00 means a 09:00 interview tomorrow gets a day's notice and a 09:00 interview
*today* gets nothing — correct, because a reminder an hour before is a surprise, not a
reminder. `scheduledAt: { gt: now }` keeps one that has already started out of the batch.

`Interview.reminderSentAt` makes it once-only, claimed by the same compare-and-set the
membership job uses. **Cleared on reschedule**, which re-arms it: a moved interview needs its
own reminder, and without that the one notice would have been spent on a slot that no longer
exists.

The notification kind is deliberately the same `INTERVIEW_SCHEDULED` as the original rather
than a new one — it is the same event said again, and a separate kind would mean a candidate
who muted interview mail still received these.

Same standing as every other scheduled job here: a notification, never a source of truth.
Nothing about the interview depends on it having run.

**Verified:** e2e 182/182, with a test driving the scheduler directly — reminds once with the
link and the `.ics` attached, does not remind again, re-arms after a reschedule, and leaves an
interview ten days out alone. Lint clean.

## 54. M68 — The candidate's answer drives the pipeline (2026-10-03)

`respondToOffer` changed the offer's status **and nothing else**. The candidate stayed at the
`Offer` stage, the board still read as though the team were waiting, and nobody was told. The
pipeline only became correct if a recruiter happened to notice — and in the live data they
had not: **one ACCEPTED offer sitting beside a candidate who was never marked hired, and two
candidates at `Hired` with zero onboarding records.**

The user's own suggestion, and the right one: drive the stage from the decisive event rather
than asking someone to remember.

- **Accepted** → candidate moves to `Hired`, with a stage event attributed to
  "<name> (accepted offer)".
- **Declined** → candidate moves to `Rejected`, with the new `RejectionReason.DeclinedOffer`.

`DeclinedOffer` is its own reason rather than being folded into `WithdrewOrUnresponsive`: a
turned-down offer is the most expensive outcome a hiring team has, and the one they most need
to be able to count separately.

One transaction, because an offer that reads accepted beside a candidate who was never moved
is exactly the inconsistency this replaces. No `authorId` on the event — the candidate is a
`User` but not a member of the company whose history it is, same reasoning as a withdrawal.
No event at all if the candidate is already in the destination stage.

**And the team is told.** Accepting was silent on the employer side, so the single most
important moment in a hire arrived as a row quietly changing colour on a screen nobody was
watching. Email to the company's active admins, since staff have no in-app notification
surface and inventing one for this is a bigger change than the problem. Never throws — the
candidate's answer is recorded either way.

**Verified:** e2e 184/184, two new tests — accepting moves them to `Hired` with the right
stage-event author and emails the team; declining lands as `Rejected` with `DeclinedOffer`.
Lint clean.

**Still open, and deliberately not decided here:** whether moving *out* of `Hired` should be
confirmed or blocked. That reverses a decision the user made (free stage movement) and a
tester disputed, so it stays theirs.

## 55. M69 — Onboarding straight from a hired candidate (2026-10-03)

`Hire.candidateId` has existed since M16; only `offerId` was ever exposed on
`CreateHireDto`. So the one route into onboarding ran through an **accepted offer**, and a
candidate hired without one — a direct hire, a verbal offer recorded after the fact — had no
way in. That is why the live data showed two candidates at `Hired` and zero onboarding
records.

`POST /hires` now also accepts `candidateId`. It must belong to the caller's company, must be
at the `Hired` stage (onboarding someone the pipeline does not consider hired would make the
two screens disagree about the same person), and must not already have an onboarding record —
which is what a "Start onboarding" button clicked twice would otherwise produce. When both
ids are given the offer wins: it is the stronger link and carries the accepted terms.

**Verified:** e2e 185/185, with a new test — refused before the candidate is hired, accepted
after, refused on a second attempt, and never reachable across companies.

## 56. M71 — Offer deadlines: what happens when nobody answers (2026-10-03)

The question was "what if the job seeker doesn't accept?" The answer was **nothing, forever**.
An offer stayed `SENT` indefinitely, the requisition stayed notionally filled, and
`OfferStatus.EXPIRED` was a value the enum carried that no code had ever written. A hiring
team could not tell an offer being considered from one ignored for a month.

`Offer.expiresAt` and `Offer.reminderSentAt`. The deadline is defaulted to 7 days **when the
offer is sent**, not when it is drafted — the clock starts when the candidate can see it.
Defaulted rather than required, so sending stays one click: a deadline nobody chose beats no
deadline, and it is editable.

`OffersScheduler` runs with the others at 08:00 Asia/Yangon: nudge at 2 days out, then expire.
Nudge before expire, or an offer lapsing today would close without the candidate ever being
reminded it was open. Both claims are compare-and-set, as everywhere else here.

**Expiry tells both sides.** The candidate, so a missed deadline is not a silent door closing.
And the team, because an offer nobody answered is a decision they now have to make — the
candidate going quiet *is* the signal, and it was a signal the product swallowed.

`respondToOffer` refuses past the deadline on every request, so — as with lapsed memberships
and closed jobs — **the date is the fact and the stored status is a cache.** If the cron never
runs, an expired offer still cannot be accepted.

**Email call-to-action.** Every email ended with the same "Open your portal" button,
including the one telling someone they got the job. A button that does not name what is
behind it is the same button every time, and readers stop seeing it. It now names the
destination — "View your offer", "View your application", "Open the pipeline".

**Verified:** e2e 187/187, with a new test — drafting sets no deadline, sending does, the
nudge fires once and not twice, expiry settles the status once and emails the team. Lint clean.

## 57. M74 — `inAppOnly` and reply-to (2026-10-03)

Two additions to `NotifyInput`, both small, both fixing something only visible from the
candidate's inbox.

**`inAppOnly`** writes the in-app row and skips the email. One flag, one current use:
`stageChangeMessage` sets it for the `Offer` stage, because `OFFER_EXTENDED` follows
within the same second and is the one with anything actionable in it. The guard sits
immediately after the existing `emailNotifications` check in `notify()`, so the two
reasons to skip an email are read together.

**`companyId`** resolves the email's reply-to from `Company.supportEmail`, via a private
`replyToFor()`. Call sites pass an id they already hold rather than remembering to look
the address up, and the resolution happens in one place. `replyTo` is also accepted
directly and wins, for the case where the company's own inbox is the wrong answer — the
"X accepted your offer" mail to the employer replies to the candidate.

Both are optional and default to the previous behaviour: a call site that passes neither
behaves exactly as it did. Wired up at every candidate-facing send — offers (sent,
withdrawn, nudged, expired), interviews (both the `userId` and `emailOnly` branches),
application received, and the acceptance congratulations.

`MailService.send` spreads `replyTo` conditionally rather than passing `undefined`, so
Resend receives no key at all when there is nothing to set.

## 58. M75 — Offer currency (2026-10-03)

`Offer.currency` is a free `String @default("USD")`, deliberately loose so a second
currency was never a schema change. Nothing ever wrote it, and `CreateOfferDto` did not
accept it, so every offer ever made was USD — on a platform whose jobs default to MMK.

`OffersService.create` now resolves it: an explicit `dto.currency` wins, otherwise the
`salaryCurrency` of the job the linked candidate applied to, otherwise the column default.
The lookup rides on the `candidateId` ownership check that was already happening, so it
costs no extra query. `dto.currency` is `@IsIn(['MMK','USD','SGD','THB'])` — the column
stays a string, but the API will not accept a value outside the enum the rest of the
schema uses.

Existing rows are untouched. Backfilling would mean guessing what an old offer meant, and
every offer in the dev data was made in the demo seed.

## 59. M76 — `CompanyAccessGuard`, and two messages people could act on (2026-11-07)

`ActiveMembershipGuard` is now `CompanyAccessGuard`. It was already the single gate on
every employer-facing controller and already did one indexed read of the company per
request, so adding `CompanyStatus` to it costs nothing and closes the hole in one place
rather than nine.

Order matters: suspension is checked **before** membership. A suspended company that has
also lapsed must be told it is suspended, not invited to renew something that is not the
problem. The refusal carries `code: 'COMPANY_SUSPENDED'`, matching the existing
`MEMBERSHIP_REQUIRED` shape so the client routes on a code rather than on message text.
`PLATFORM_OPERATOR` still bypasses both — that is the account that most needs to look at a
suspended tenant. `/companies/:id` is deliberately **not** behind this guard: it is what
the locked-out screen reads to name the company, and gating it would leave the team with
failed requests and no explanation.

**`FriendlyThrottlerGuard`** overrides `throwThrottlingException`. The default message is
the literal string `"ThrottlerException: Too Many Requests"`, and every client renders
`body.message` verbatim, so that is what appeared under the login form — a class name, an
error type, and nothing to suggest waiting would fix it. Fixed in the API rather than by
special-casing 429 in each of three clients: the API is the one place that knows how long
the window is.

**An invited account's login.** `Invited` users get a 32-byte random hash nobody is told,
so no password ever reaches a valid answer and they were told their password was wrong,
permanently, with nothing to try next. The check sits before the password comparison —
which it must, or it is unreachable. That confirms the address was invited, which
registration already discloses by refusing a duplicate, and is worth paying to stop
stranding every new team member.

**Company list filters.** `status`, `plan` and `membershipStatus` on `QueryCompaniesDto`,
all applied in SQL so the total and the pagination describe the filtered set.
`membershipWhere()` translates the *derived* membership status into a stored-column query:
a row stored `ACTIVE` whose expiry has passed belongs under `EXPIRED`, because that is what
the badge beside it says and what the guard already enforces. The clauses are composed as
an `AND` array rather than one spread object — the search and an `EXPIRED` filter are both
`OR` clauses, and spreading them into the same object silently dropped the search.
