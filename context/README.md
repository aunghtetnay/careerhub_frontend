# Career Hub — context docs

Project history and architecture for **both** repos (`ahn-web` and `ahn-api`). They live here, in
the web repo, so they're versioned and every developer gets them with a clone.

| File | What it covers |
| --- | --- |
| [`01_project_flow_and_architecture.md`](01_project_flow_and_architecture.md) | Frontend (`web/`): screens, routing, data layer, and the M-numbered change log (M1–M40). |
| [`02_backend_architecture.md`](02_backend_architecture.md) | Backend (`api/`): NestJS + Prisma modules, auth, migrations, and its own M-log (M1–M26). |
| [`handoff-prompt.md`](handoff-prompt.md) | Where things stand right now, known gaps, gotchas, and the verification bar. Read this first. |

Paths in these docs are relative to the **workspace root**: the folder that holds `api/` and
`web/` checked out side by side (`ahn/` here).

**Keep them current.** After a structural change or finished milestone, add an entry in the
same style as the existing ones: what changed, why, what was deferred, and how it was verified.
A change touching both FE and backend gets a matching entry in both docs. Commit the doc update
with the change.
