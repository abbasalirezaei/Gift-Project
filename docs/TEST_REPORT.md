# Gift Project — Test Report

Last run: 2026-11-26<br>
Baseline commit: `11e6e7c573eb1f3cb9827869989d1e8f4d49bae3`

| Check | Result | Evidence |
|---|---|---|
| Frontend strict typecheck | Pass | `pnpm check` runs `pnpm --filter @gift/web typecheck` (`tsc --noEmit`) with `strict: true`. |
| Workspace production build | Pass | Latest `pnpm check`; API TypeScript build and Next.js production build completed successfully; 8 application routes were emitted. Workspace builds run sequentially to fit available memory. |
| Prisma schema validation | Pass | `pnpm check` includes `pnpm --filter @gift/api prisma validate`; schema reported valid. |
| Database model batch GP-020–GP-024 | Pass (schema/build) | Prisma schema validation and full workspace build pass with the updated settings, contribution, message, payment, and provider-scoped transaction models. The new migration has not been applied to a live database because Docker Desktop is unavailable. |
| Database model batch GP-025–GP-029 | Pass (schema/build) | Prisma validation and full workspace build pass with refund audit fields, media metadata, moderation reviewer/resolution fields, audit request IDs, and the CardTemplate design model. Migration application awaits PostgreSQL availability. |
| Database model batch GP-030–GP-034 | Pass (schema/build) | Prisma validation and full workspace build pass with localized occasion categories, versioned celebration design, hashed invitations, reminders, and user notifications. Migration application awaits PostgreSQL availability. |
| Database model batch GP-035–GP-038 | Pass (schema/build) | Prisma validation and full workspace build pass with notification delivery, scheduled delivery, plan purchases, and SQL integrity checks. |
| Prisma schema contract tests | Pass (2/2) | `pnpm test:api` verifies new relation-backed models and delivery enums using the regenerated Prisma DMMF. |
| Occasion seed | Not run | `pnpm db:seed` is repeatable, but needs a reachable PostgreSQL database. |
| Design foundation GP-041–GP-044 | Pass (typecheck/build) | Design decisions documented; reusable semantic button component typechecks and builds in the login flow. |
| Design-system components GP-045–GP-049 | Pass (typecheck/build) | `pnpm check` passes with accessible input, native modal, semantic card, native select dropdown, and global toast components; login and invite-copy flows consume the shared components. |
| Prisma client regeneration | Pass | `pnpm db:generate` completed after moving the prior engine file to a same-directory recovery copy; regenerated output matched the copy and all dependent checks pass. |
| Docker Compose configuration | Pass | `docker compose config --quiet`; exit code 0. |
| API and schema contract tests | Pass (8/8) | Latest `pnpm test:api` builds the API and passes all unit tests plus Prisma DMMF relation/enum checks. |
| Infrastructure/API code compilation | Pass | API TypeScript build completed with BullMQ, S3 adapter, Pino logging, exception filter, and queue lifecycle provider. |
| Registration integration test | Not run | Requires the local API, PostgreSQL, and Mailpit plus creation of test data. It is not wired to a package script and was not needed to complete the read-only architecture audit. |
| Compose configuration | Pass | `docker compose --env-file .env.example config --quiet`; service configuration resolves, including MinIO bucket initialization. Container state could not be inspected because the Docker Desktop Linux engine is unavailable. |

## Baseline interpretation

The workspace quality check, Compose configuration, Prisma schema validation, API compilation, and current API unit suite are green. Live database/migration checks, queue processing, object upload, and registration integration still require Docker Desktop and the local services.
