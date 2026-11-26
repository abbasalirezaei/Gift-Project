# Gift Project — Development Progress

Last verified: 2026-11-26 (Asia/Tehran)<br>
Roadmap: Master Backlog v1.0 (`GP-001`–`GP-596`)<br>
Source: ChatGPT conversation `6b07c697-eaac-83eb-b0a0-890d3e41d650`<br>
Current phase: Phase 01 — Project Foundation

## Status rules

- `Verified complete`: implementation or audit evidence exists and the relevant checks pass.
- `In progress`: work has started but acceptance evidence is incomplete.
- `Blocked`: work cannot safely continue without a decision or external dependency.
- `Pending`: not yet verified; existing code alone does not imply completion.

## Verified tasks

| ID | Task | Status | Verified evidence |
|---|---|---|---|
| GP-001 | Current architecture audit | Verified complete | `docs/ARCHITECTURE.md`; clean baseline; workspace build passed; Prisma schema valid; Compose config valid. |
| GP-002 | GitHub repository review | Verified complete | `origin` is `https://github.com/abbasalirezaei/Gift-Project.git`; local `main`, `origin/main`, and remote `main` all resolve to commit `11e6e7c573eb1f3cb9827869989d1e8f4d49bae3`; worktree was clean before documentation changes. |
| GP-003 | Complete monorepo structure | Verified complete | Preserved `apps/web` and `apps/api` as pnpm workspaces; added root `check` and `test:api` entry points and API test script; verified the root workspace check. |
| GP-004 | Complete frontend foundation | Verified complete | Enabled strict TypeScript checking in the web app, added `pnpm --filter @gift/web typecheck`, and included it in root `pnpm check`; typecheck, production build, and Prisma validation all passed. |
| GP-005 | Complete backend foundation | Verified complete | API tests now build before running; fixed the Prisma transaction test mock/restore; all 6 API unit tests pass. Root `pnpm check` and `git diff --check` pass. Added TypeScript build cache output to `.gitignore`. |
| GP-006 | Configure PostgreSQL | Verified configuration | Compose defines PostgreSQL 16, a named persistent volume, loopback-only port binding, and `pg_isready` health check. Live container health is unverified because Docker Desktop is unavailable in this environment. |
| GP-007 | Configure Prisma ORM | Verified complete | Prisma 6.19 config resolves the shared schema; `prisma validate` passes; four timestamped migrations and PostgreSQL migration lock are present. |
| GP-008 | Complete Docker Compose | Verified configuration | `docker compose config --quiet` passes; PostgreSQL, Redis, Mailpit, and Adminer definitions resolve. Container startup/health is unverified because Docker Desktop is unavailable. |
| GP-009 | Configure environment variables | Verified complete | `.env` is ignored and `.env.example` documents local settings; API constructs DATABASE_URL safely and validates port bounds; unit tests cover reserved password characters and invalid ports. |
| GP-010 | Redis queues/background processing | Verified implementation | Added persistent local Redis with health check, BullMQ notification producer/worker factory, retry/backoff policy, and graceful queue shutdown. Runtime processing awaits Docker service availability. |
| GP-011 | Object storage | Verified implementation | Added MinIO with persistent storage, local console, startup bucket creation, S3 client adapter, safe relative-key validation, and documented environment configuration. Runtime upload awaits Docker service availability. |
| GP-012 | Standard API conventions | Verified complete | Added `docs/API_CONVENTIONS.md`; API prefix, CORS, private cache behavior, HTTP status conventions, and request ID header are documented and implemented. |
| GP-013 | Error handling | Verified complete | Added a global Nest exception filter that preserves existing HTTP error payloads and emits a generic 500 response for unexpected errors. |
| GP-014 | Logging | Verified complete | Added structured Pino logs with credential redaction; requests log UUID, method, query-free path, status, and duration; 5xx failures log server-side details. |
| GP-015 | Architecture documentation | Verified complete | Updated `docs/ARCHITECTURE.md` to match the implemented queue/storage/API operations and state remaining runtime and product gaps. |
| GP-016 | Complete User model | Verified schema | Audited identity, soft deletion, auth credentials, memberships, contributions, moderation, media, and session relations; Prisma schema validation and workspace build pass. |
| GP-017 | Complete Celebration model | Verified schema | Audited state, occasion, visibility, goal/currency, beneficiary, settings, contributions, and cover relations; schema validation and workspace build pass. |
| GP-018 | Complete CelebrationMember model | Verified schema | Added `CO_ADMIN` alongside `OWNER` and a forward-only PostgreSQL enum migration; composite primary key and user lookup index remain intact; schema validation passes. |
| GP-019 | Complete Beneficiary model | Verified schema | Audited one-to-one celebration constraint, optional linked user, display name, and linked-user index; schema validation and workspace build pass. |
| GP-020 | Complete CelebrationSettings model | Verified schema | Reviewed one-to-one settings relation and financial/message visibility, anonymity, guest access, identity requirements, and privacy controls; schema validation passes. |
| GP-021 | Complete Contribution model | Verified schema | Reviewed guest/account identity, financial/message-only type, lifecycle status, optional amount, anonymity, celebration/user relations, and indexes. |
| GP-022 | Complete ContributionMessage model | Verified schema | Reviewed one-message-per-contribution relation, visibility, moderation state, reporting relation, and creation timestamp. |
| GP-023 | Complete Payment model | Verified schema | Reviewed provider reference, unique idempotency key, amount/currency snapshot, lifecycle state, contribution relation, and transaction/refund collections. |
| GP-024 | Complete PaymentTransaction model | Verified complete | Added provider scope and optional sanitized metadata; changed provider event uniqueness to `[provider, providerEventId]` with a forward-only migration and legacy default for existing rows. |
| GP-025 | Complete Refund model | Verified schema | Added optional provider reference, reason, failure reason, and processed timestamp while preserving the unique idempotency key and payment lifecycle. |
| GP-026 | Complete MediaAsset model | Verified schema | Added optional original filename, MIME type, byte size, SHA-256 checksum, update timestamp, and soft-delete timestamp without invalidating existing rows. |
| GP-027 | Complete ModerationReport model | Verified schema | Added reviewer relation, review timestamp, and resolution note; reviewer is nullable and uses `SET NULL` on user deletion. |
| GP-028 | Complete AdminAuditLog model | Verified schema | Added optional request correlation ID while preserving actor relation, target indexing, and JSON metadata. |
| GP-029 | Design CardTemplate model | Verified schema | Added Card/Board kind, draft/published/archive lifecycle, free/premium access, JSON design, occasion, ordering, optional preview media and owner relations, plus gallery indexes. |
| GP-030 | Design Occasion and category models | Verified schema | Added localized, hierarchical occasion categories with stable slugs, sort ordering and active state; celebrations/templates can optionally reference a category while retaining the existing Occasion enum. |
| GP-031 | Design CelebrationDesign model | Verified schema | Added one-to-one design state with Card/Board mode, versioned JSON design document and timestamps. |
| GP-032 | Design Invitation model | Verified schema | Added hashed, unique invitation tokens, inviter, optional target email, role, expiry, acceptance/revocation timestamps and lookup indexes. |
| GP-033 | Design OccasionReminder model | Verified schema | Added user-owned reminder date, occasion, recipient name, status lifecycle and optional celebration relation. |
| GP-034 | Design Notification model | Verified schema | Added user-owned typed notification payload, read timestamp and unread-feed index; delivery attempts remain GP-035. |

## Phase 01 queue

| Range | Scope | Status / dependency note |
|---|---|---|
| GP-035 | Design NotificationDelivery model | Verified schema | Added per-channel delivery status, attempts, provider reference, retry time, error, completion timestamp, uniqueness and retry indexes. |
| GP-036 | Design ScheduledDelivery model | Verified schema | Added one schedule per celebration, idempotency key, processing lifecycle, retry details and due-job index. |
| GP-037 | Design Plan and premium purchase models | Verified schema | Added plan catalog and user purchases with JSON features, currency/amount snapshots, lifecycle and idempotency; separate from collected gift contributions. |
| GP-038 | Complete constraints and indexes | Verified schema | Added positive amount, nonnegative file-size/attempt, nonnegative plan price and purchase date-order SQL checks; Prisma indexes cover lookup, feed, due-job and retry paths. |
| GP-039 | Migrations and seed data | Verified files | Added forward-only migration and repeatable `db:seed` for five Persian locale occasion categories. Applying seed needs a reachable PostgreSQL database. |
| GP-040 | Test database relationships and integrity | Verified schema contract | Added Prisma DMMF relationship/enum contract tests; all pass against the regenerated client. Live database constraint and migration integration tests still await PostgreSQL. |
| GP-041 | Design brand identity | Verified documentation | Recorded Ham-Hediye's Persian identity and shared celebration tone in `docs/DESIGN_SYSTEM.md`. |
| GP-042 | Select color palette | Verified implementation | Documented the current green, warm paper, coral, gold, and lavender palette already used by shared CSS tokens. |
| GP-043 | Select Persian/English fonts | Verified implementation | Documented the existing local `Tahoma, Arial, sans-serif` fallback stack, avoiding remote font dependency. |
| GP-044 | Implement button component | Verified implementation | Added a reusable semantic `Button` component and used it in the login flow while retaining the existing responsive/focus styles. |
| GP-045 | Design input components | Verified implementation | Added an accessible labeled `TextInput` with hint/error associations and states; reused it for the login email field. |
| GP-046 | Design modal components | Verified implementation | Added a controlled native `<dialog>` modal with accessible title, Escape handling, close action, native focus management and responsive styling. |
| GP-047 | Design card components | Verified implementation | Added a semantic reusable `Card` surface using the shared brand tokens. |
| GP-048 | Design dropdown components | Verified implementation | Added a styled native `Dropdown` with associated label, hint/error states, keyboard behavior and native form submission. |
| GP-049 | Design toast notifications | Verified implementation | Added an accessible global toast provider with success/error/info variants, dismissal, five-second timeout and invite-link copy feedback. |

## Current blockers and risks

1. The canonical backlog has 596 IDs, but only the active Phase 01 slice is reproduced here. Task IDs and titles from the source conversation remain authoritative until the full backlog is imported without truncation.
2. `pnpm test:api` runs 8 API and schema-contract tests successfully against the regenerated Prisma Client.
3. Lint and formatting commands are still not configured; root `pnpm check` covers frontend typecheck, production build, and Prisma schema validation.
4. Docker Desktop is unavailable here, so PostgreSQL/Redis/MinIO/Mailpit startup, database reachability, migration application, seed execution, live integrity tests, and queue/storage runtime checks are not verified.
5. Prisma Client generation is working. The prior `EPERM` came from replacement of an existing engine file; moving it to a same-directory recovery copy allowed generation, and the generated engine matched that copy.
6. No real payment, production deployment, or irreversible infrastructure action is authorized.

## Next step

`Epic 04 — GP-053 onward: Homepage`.

## Epic 03 closing tasks

| ID | Status | Evidence |
|---|---|---|
| GP-050 | Verified build | Narrow layout rules cover OTP, modal, feature grid, and footer. |
| GP-051 | Verified build | Logical spacing and direction-aware arrows support RTL and LTR layouts. The site defaults to Persian. |
| GP-052 | Verified build | Global route loading fallback uses a reusable skeleton and accessible status text. |

Typecheck, production build, Prisma validation, and all 8 API tests passed. Browser interaction and viewport checks remain unverified.
