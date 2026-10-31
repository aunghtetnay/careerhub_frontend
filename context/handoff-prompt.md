# Career Hub — handoff

Continue work on **Career Hub**, a recruiting platform. Two repos checked out side by side in one
workspace folder (`ahn/`):

- `web/` — React + Vite + TanStack Query + shadcn/ui (`github.com/Soccer-MM/ahn-web`)
- `api/` — NestJS + Prisma 7 + Postgres (`github.com/Soccer-MM/ahn-api`)

Both are on `main`. Two developers work here: ryan (sessions with Claude) and aunghtetnay
(feature PRs). **Both developers' work is in the M-logs** — aunghtetnay's PRs are doc 1's
M41–M45 and doc 2's M27–M30.

## Read first

1. This file.
2. `context/01_project_flow_and_architecture.md` — FE source of truth, M-log through **M49**.
3. `context/02_backend_architecture.md` — backend source of truth, M-log through **M34**.

Paths in all three are workspace-relative (`ahn/` = the folder holding `api/` and `web/`).

## Current state (2026-09-29, after M47/M32)

**Everything below is real and backend-backed** — no mock data anywhere in the app.

Four surfaces, one React app:

- **Public site** (`/`, `/jobs`, `/jobs/:id`, `/employers`). `/jobs` is filtered, sorted, and
  paginated **server-side** (`GET /public/jobs` → `{ items, total, page, pageSize }`, plus
  `/facets` and `/:id`), with all filter state in the URL and a Date-posted filter.
- **Seeker portal** (`/portal/*`): apply, save, self-schedule interviews, answer offers, profile
  (résumé + photo upload to Cloudflare R2), **job preferences** driving "Recommended for you"
  (with match reasons), **settings** (email toggle, change password), and an in-app
  notification bell. The account menu shows a profile-strength meter.
- **Admin** (`/admin/*`, company-scoped): jobs, candidates (grid + kanban), interviews,
  offers, onboarding, analytics, settings, HRIS. **Role-based access (M40/M26):** ADMIN,
  RECRUITER, and HIRING_MANAGER write hiring data. INTERVIEWER is read-only, with a sidebar
  limited to Dashboard/Jobs/Candidates/Interviews. Settings are read-only for non-admins.
- **Platform admin** (`/platform/*`): companies, demo-request leads.

Also: notifications (in-app + email via Resend, one email per event, HR-added candidates get
email only), Docker/Caddy deployment with Docker Hub CI (target `careerhub.nexifylab.net`).

### Added by aunghtetnay (doc 1 M41–M45, doc 2 M27–M30)

Merged as `api` PR #1–#2 and `web` PR #1–#4 (2026-09-28). Full entries in the M-logs; in short:

- **Jobs**: `salaryMin`/`salaryMax`/`salaryCurrency` (enum MMK/USD/SGD/THB) and `closingDate`,
  on the form, grid, summary, job card, and in `PublicJob`.
- **Skills** (`String[]`) on `Candidate` and on the seeker `User` profile.
- **Interview scorecards**: `Scorecard` model, `GET/POST/DELETE /interviews/:id/scorecards`,
  `interview-scorecards.tsx` in the interview summary sheet.
- **Candidate notes**: `CandidateNote` model, `GET/POST/DELETE /candidates/:id/notes`,
  `candidate-notes.tsx` in the candidate drawer.
- **Per-job pipeline page**: `/admin/jobs/:jobId/pipeline` (`job-pipeline-page.tsx`), plus a
  stage stepper and a reworked kanban.
- **`api/src/common/field-limits.ts`** — shared max lengths applied across most DTOs.
- **Toasts** (`sonner`) and a reworked `web/src/lib/api-client.ts` (+70 lines; read it before
  touching fetch/error handling).
- One migration: `20260927180135_add_salary_skills_scorecards_notes` (additive only).

### Added 2026-09-29 (doc 1 M46–M49, doc 2 M31–M34) — uncommitted at time of writing

- **Screening questions**: recruiters add questions on the job form (text / number / yes-no /
  multiple choice, required flag, one-click suggestions). **Apply now opens a dialog**: pick the
  profile CV or upload one for this job, then answer the questions. Answers and the chosen CV
  are snapshotted onto the `Candidate` row and shown in the recruiter drawer.
- **Profile page** now holds job preferences (`/portal/preferences` redirects to
  `/portal/profile#preferences`) and gains **position** + **expected salary**.
- **AI job matching**: recommendations use Gemini (`GEMINI_API_KEY`/`GEMINI_MODEL` in
  `api/.env`, optional — blank falls back to local typo-tolerant rules) to match position +
  preferred roles to job titles. Both `/jobs` and `/portal/jobs` show a "% match" strip on top
  and badge matching cards; visitors see nothing different. **e2e never calls Gemini**
  (`vitest.config.e2e.ts` blanks the key). Production needs the key in the server's `.env`.
- **One job board** (`JobBoard`) behind `/jobs` and `/portal/jobs`, with All / Recommended
  (paged) / Saved tabs for candidates, and a neutral single-column `JobCard` (requirements one
  per line). The pastel `GRADIENT_TONES` palette is now one neutral tone app-wide.
- Two migrations: `20260928171815_add_job_screening_questions`,
  `20260928173456_add_seeker_position_expected_salary` (additive only).

## Open items, roughly in priority order

1. **Browser pass on M46/M47** — the apply dialog (both steps, sticky footer, long questions),
   the question builder on `/admin/jobs/new`, and the profile page with preferences at the
   bottom. Only build/lint/e2e/curl so far, plus one user screenshot that caught the dialog's
   sideways scroll (fixed).
2. **Settings → Team's role legend** (`ROLE_PERMISSIONS` in `team-api.ts`) says INTERVIEWER
   "can't create or change anything", but scorecards and notes are writable by any staff role
   **on purpose** (doc 2 M29). Update the wording.
3. **Tests**: e2e is green at **133/133 across 16 files** (2026-09-29), but scorecards, notes
   and salary (doc 2 M29) still have no e2e specs of their own.
4. **`api/package-lock.json` has an uncommitted local change** (+13/−94) that appeared after
   `npm install`. Work out whether it should be committed. Relatedly, the API `Dockerfile` still
   uses `npm install` rather than `npm ci` because the lockfile was out of sync with
   `package.json` (see doc 2 M22).
5. **Browser pass** — nothing since M35 has been checked in a real browser: account menu,
   preferences, settings, photo upload, server-paged `/jobs`, role-restricted `/admin` (log in
   as `yu.yu@careerhub.io`, the seeded INTERVIEWER), and all of the teammate's UI.
6. **Dashboard time bug**: `dashboard/components/interviews-panel.tsx` and `dashboard.ts` call
   `parseLocal()` on a UTC `scheduledAt`, showing UTC wall-clock time (10:00 Yangon → 3:30 AM).
   Fix: `new Date(interview.scheduledAt)` at those three call sites. (doc 1 M37)
7. **Local compose files**: the repo-less `ahn/docker-compose.yml` (Postgres 16, the one this
   machine uses) vs `api/docker-compose.yml` (Postgres 17, empty volume, needs new `.env` keys).
   Both want port 5443. A fresh clone only has the api one. Pick one.
8. **Deploy readiness**: `REFRESH_COOKIE_PATH=/api/auth` is set in `docker-compose.prod.yml` but
   was never verified against the real server. The M26 migration **drops `jobs.hiringManager`
   data**. `/public/jobs` changed shape, so deploy web and api together.
9. Smaller, known: R2 credentials aren't set in dev (uploads return 503 by design);
   `Interview.panel` is free text, so "interviews I'm on" can't be derived; no per-record
   ownership (a hiring manager can edit any job); no rate limiting anywhere; emails show UTC
   times; HR-added candidates get portal links they can't log into.

**Not open — don't re-propose:** Settings → Templates (removed on purpose, M27); the seeker
portal and profile (done); the demo-request flow (done); server-side job search (done, M39/M25).

## After every `git pull`

Pulled code with a new migration breaks the API until you run, in `api/`:

```bash
npx prisma migrate deploy   # apply new migrations to the local DB
npx prisma generate         # regenerate the client, or the build fails on unknown models
```

Then restart `npm run start:dev`. (This is exactly what broke the API on 2026-09-29.) Review a
pulled migration for `DROP` before applying it.

## Accounts (seed, all `Password123!`)

`ei.phyu@careerhub.io` ADMIN · `moe.moe@` / `thura.zaw@` RECRUITER · `nay.lin@` /
`khin.sandar@` HIRING_MANAGER · `yu.yu@` INTERVIEWER — all `CO-1`. `operator@careerhub.io`
platform operator. `candidate@careerhub.io` seeker with a seeded application. Dev fixtures only.

## Working rules

- Update the relevant context doc with every structural change: a new M-entry in the existing
  style (what, why, deferred, how verified), matching entries in both docs when a change spans
  FE and backend, and refresh each doc's "Last updated" line. Commit docs with the change.
- One commit per repo per logical chunk. Commit or push only when asked. `main` has a Docker Hub
  publish workflow, so a push to `main` ships an image.
- When mutating the live dev DB during manual checks, undo it afterwards.
- Say plainly what was and wasn't verified. Build/lint/e2e/curl isn't a browser check.

## Verification bar for anything you change

FE (`web/`):
```bash
cd web && nvm use && npm run build   # tsc -b && vite build, must be clean
npx eslint <changed files>            # must be clean
```

Backend (`api/`):
```bash
cd api && nvm use && npm run build   # nest build (tsc), must be clean
npm run lint                          # oxlint --type-aware, must be clean
npm run test:e2e                      # vitest + supertest against the real dev Postgres — 133/133 across 16 files as of 2026-09-29
```

## Gotchas worth knowing

- **`prisma migrate dev`'s shadow-database replay order is folder-name lexical order, not real
  applied order.** See M20's own note (doc 2, and summarized above) in full before hand-writing
  another migration — a hand-picked timestamp that doesn't verifiably sort after every existing
  migration's (in UTC) can silently invert replay order and break future `migrate dev` runs, even
  though the real dev database stays correct. If `prisma migrate dev` ever fails with a shadow-DB
  error about a constraint "not existing" on a table your current change doesn't even touch,
  suspect this before assuming your own new migration is at fault.
- **A NestJS controller handler that `return`s bare `null`/`undefined` sends an *empty* HTTP
  body, not the JSON literal `null`** — breaks `apiFetch`'s `res.json()` FE-side
  (`Unexpected end of JSON input`). Always wrap a legitimately-null result in an object
  (`{ profile: null }`), never return it bare from a route with a FE JSON consumer.
- **Enum translation is a real gotcha server-side too, not just at the FE boundary.** Prisma
  Client returns an enum's schema identifier (`TECHNICAL`), never its `@map`'d label
  (`"Technical"`) — this bit mail copy in M21 (`InterviewsService` needed its own small
  `TYPE_LABELS`/`MODE_LABELS` `Record` lookups) the same way it's bitten every FE `api.ts`
  module since M2. Any future server-side text generation (mail, PDF, whatever) reading a
  `@map`'d enum needs this same translation, independently — same "every boundary owns its own
  translation" rule, just proven to apply beyond the FE now.
- **`vi.spyOn(mailService, 'send')` (spy, not mock) is this project's pattern for asserting an
  e2e flow sent mail**, established in `users.e2e-spec.ts`'s accept-invite tests and reused in
  M21's interview-mail specs. Spying lets the real dev-console-fallback path still run
  underneath (so you also get to eyeball the rendered subject/body in test output if needed),
  rather than mocking it away entirely. Always `sendSpy.mockRestore()`/`mockClear()` between
  assertions in the same `it` block if you check "was NOT called" for an unrelated edit
  afterward, or a prior call will still be sitting in the spy's history.
- **When two services need to return the exact same narrow, sensitive-field-excluding
  projection of the same model** (`PortalService.getProfile` and `CandidatesService.getProfile`
  both project `User` → the seeker-profile shape, never `passwordHash`/`tokenVersion`/token
  hashes), **extract the projection into a small shared function** (`src/users/profile-summary.ts`'s
  `toProfileSummary`) rather than letting both services duplicate the field list and the
  presigned-URL-resolution logic — they can't drift apart that way. This is different from the
  enum-translation rule above (which is about client-specific wire-format choices genuinely
  differing per consumer) — a security-relevant projection with only one correct shape should be
  shared, not independently re-derived.
- **`nvm use` only changes `PATH` for the current shell invocation.** Always run it as its own,
  unpiped step in the same command as whatever follows it, never on the left side of a pipe or
  as a separate tool call.
- **After any `prisma migrate dev`/`deploy`, run `npx prisma generate` before touching the
  service layer or running the seed script**, or you'll see `undefined` fields at runtime despite
  a successful migration.
- **`prisma migrate dev` refuses to run at all in a non-interactive shell the moment it has
  anything to warn about.** Confirmed cases that trip it: a new `@unique` constraint on a
  nullable/all-`NULL` *existing* column, or alongside a brand-new column with zero existing rows
  (any new unique constraint trips it, existing column or not). Confirmed *not* to trip it: a
  plain `ADD COLUMN ... DEFAULT now()`, a brand-new table with no unique constraint beyond its
  own id (M14's `PipelineStageConfig`, this session's `DemoRequest`), and a plain new nullable FK
  column with no uniqueness, **and — new this session — a batch of several plain nullable
  columns added to an existing table in one pass** (M18's `User` profile fields). Workaround
  when it trips: hand-write the migration SQL into a new
  `prisma/migrations/<timestamp>_<name>/migration.sql` (match the exact style Prisma itself
  generates — `prisma/migrations/*/migration.sql` has plenty of real examples now), then
  `npx prisma migrate deploy`. **Pick the timestamp carefully — see the shadow-database note
  above**, this is exactly the mistake that caused M20's bug.
- **Prisma Client returns the Prisma-schema enum *identifier* (e.g. `FULL_TIME`), not the
  `@map`'d string (`"Full-time"`)** — the `@map` value is what's stored in Postgres, not what
  the client hands back in JS/JSON. Every FE module that reads a `@map`d enum owns its own
  `createEnumMap` translation at its fetch boundary; every server-side text-generation boundary
  (mail, as of M21) needs the same, independently.
- **Almost nothing in this schema uses `onDelete: Cascade`** (`Notification.user` is the one
  known exception as of M23; check the newer `Scorecard`/`CandidateNote` relations before
  relying on this). Every e2e spec that creates a company and
  cleans it up in `afterAll` must delete that company's own child rows first, in FK order. Adding
  a new company-scoped Prisma model means adding a matching `deleteMany` to **every existing**
  e2e spec's cleanup — *unless* the new relation is entirely optional/nullable and no existing
  spec's payloads ever populate it. **This session's `DemoRequest` and `Hire.offerId`/
  `candidateId` were both checked against every existing spec before assuming this, not after** —
  and one spec (`demo-requests.e2e-spec.ts`'s own first draft) still got the cleanup *order*
  wrong (deleted the company before its `PipelineStageConfig` rows) and failed on its own
  `afterAll`, leaving orphaned rows that had to be cleaned up by hand — a reminder that "checked
  against existing specs" isn't the same as "got a brand-new spec's own cleanup order right the
  first time."
- **A `.update()` call touches *every* `@updatedAt` field on the row it runs against, not just
  the fields named in `data:`.** Use `$executeRaw` for any backfill/corrective script against a
  table with an `@updatedAt` field, or you'll silently re-stamp it.
- **Raw SQL enum literals must match the `@map`'d DB label, not the Prisma-schema identifier** —
  the inverse of the Prisma-Client gotcha above; only matters when writing raw `$executeRaw` SQL
  directly, not when going through Prisma Client.
- **A public, no-auth endpoint needs its own controller class with zero `@UseGuards`/
  `@RequireType` decorators** — NestJS guards accumulate rather than override, so there's no way
  to "exempt" one route from a class-level `@UseGuards()`. `PublicJobsController`
  (`api/src/jobs/public-jobs.controller.ts`) is the pattern, reused this session for
  `PublicDemoRequestsController`: a separate, undecorated controller in the same module, reusing
  the existing service.
- **A route with nothing to return should use `@HttpCode(HttpStatus.NO_CONTENT)`, not the
  framework default** — see also the "bare `null`" gotcha above for the sibling case of a route
  that *does* have something to return, just sometimes `null`.
- **When a Prisma relation's full row carries internal fields the caller shouldn't see, use a
  narrow nested `select`, not `include`.** `PortalService`'s `jobSummary` constant is the
  pattern. **This session re-caught the same class of bug in the opposite direction**: a
  mutation's return value (`updateProfile` returning a raw `prisma.user.update()` result, which
  carries `passwordHash` etc.) needs the same narrow-projection discipline a read already has —
  don't assume a `.update()` call's return value is safe to hand back just because the
  corresponding `.findMany()`/`.findUnique()` elsewhere in the same service already got reviewed.
- **Adding a new member to a union type that already has a `Record<TheUnion, X>` somewhere is a
  genuinely useful way to find every call site that needs updating** — `npm run build` refuses
  until every such `Record` gets the new key.
- **A `SectionField` block that puts a `DatePicker` next to something else in a horizontal `flex`
  row needs the `DatePicker` wrapped in its own sized container** (e.g. `min-w-40 flex-1`) —
  `DatePicker`'s trigger button is hardcoded `w-full`.
- **A fire-and-forget `mutation.mutate(x)` call with no `onError` makes a failed request look
  identical to a successful one from the user's side** — this session's job-detail-page Apply
  button fix. Grep for `.mutate(` calls with no second `{ onError, onSuccess }` argument if
  auditing for this pattern elsewhere; not all of them need fixing (some already show state
  changes obvious enough to double as confirmation), but a fire-and-forget one where the *only*
  feedback is an async refetch landing later is worth a second look.
- **Don't run `npm run build` in `api/` while `npm run start:dev` is running** — it wipes
  `dist/` under the watcher, which then crashes with `ERR_MODULE_NOT_FOUND …/dist/auth/…`. Type-
  check with `npx tsc --noEmit -p tsconfig.build.json` instead; if it happened, save any `src/`
  file to trigger a recompile. (Hit on 2026-09-29.)
- **Colima "in use by instance colima"** on start = a stale disk lock after the VM died:
  `colima stop --force; pkill -f "limactl usernet"; rm ~/.colima/_lima/_disks/colima/in_use_by;
  colima start`.
- Local Postgres must be up: `docker-compose up -d` from the repo root starts
  `career-hub-postgres` on port 5443 (`colima start` first if `docker ps` can't connect).
- The dev server (`npm run start:dev`) does not reliably hot-reload newly added
  modules/controllers — if a fresh route doesn't show up, check
  `lsof -iTCP:3000 -sTCP:LISTEN` for a stale process and restart cleanly.
- For anything with real logic, sanity-check it with a live `curl` pass against the exact wire
  shapes the FE sends, not just the automated suite. This session did this for: the Hire↔Offer
  link flow (create → reject-before-accept → accept → create → reject-duplicate), the seeker
  profile GET/PATCH round trip plus the R2-unconfigured `503`, the candidate-drawer profile
  endpoint for both an HR-added (null) and self-applied (populated) candidate, the demo-request
  submit → operator-list → mark-contacted → staff-rejected loop, and the interview
  create → reschedule → cancel mail sequence (read the actual rendered subject/body out of the
  dev-mail console log, not just asserted the spy was called). Every row created during this was
  cleaned up afterward — including one candidate profile mutation accidentally written to the
  real seeded `candidate@careerhub.io` account mid-diagnosis, caught and reverted directly in
  Postgres.
- **No browser tooling has been available in any session on this project so far**, with one
  standing exception from a prior session (a user-supplied screenshot that surfaced a real CSS
  layout bug, fixed by reasoning through the code rather than reproducing it live — see doc 1's
  M30 note). Every module since, this session included, has been verified via
  build/lint/e2e/curl only. Say so explicitly rather than claiming a visual check that didn't
  happen.
- **When creating dev/test rows or mutating existing ones against the live database during
  manual verification, always undo it afterward** — and check whether something that looks like
  leftover test data might actually be the user's own real interaction with the app before
  deleting it.

**Update the relevant context doc** after any structural change or finished milestone, in the
same style as its existing entries (what changed, why, what was explicitly deferred and why, a
"what still stays mocked/out of scope" list). A change that touches both FE and backend updates
both docs, matching pairs (M26/M14, M28/M15, M30/M16, **M31/M17, M32/M18, M33/M19, M34/M20 this
session** — M29 and this session's own M21/interview-mail were each one-sided, FE-only and
backend-only respectively, since neither needed a change on the other side). **Also update each
doc's own top "Last updated" line and top summary paragraph** — this session found both docs'
summary paragraphs already a little stale from *before* this session started (missing mentions
of M29/M30 in doc 1, stalling at M13 in doc 2's prose despite M14–M16 sections existing below
it) — worth a skim of the whole summary paragraph, not just appending a new sentence, if it's
been a few sessions since it was last read start to finish.
