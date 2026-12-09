# Gift Project — Development Progress

Last verified: 2026-11-26 (Asia/Tehran)<br>
Roadmap: Master Backlog v1.0 (`GP-001`–`GP-596`)<br>
Source: ChatGPT conversation `6b07c697-eaac-83eb-b0a0-890d3e41d650`<br>

Service 01 Stage A progress is tracked in [SERVICE_01_AUDIT.md](SERVICE_01_AUDIT.md#8-stage-a-implementation-update).

See the audit for coverage and verification limits for Service 01 tasks 6–10.

The Stage A exit review tracks remaining controller and DTO migration work. Stage B tasks 11–20 are implemented. The Stage B smoke test verified SMTP and persistence using isolated Mailpit and PostgreSQL services.

Stage C has the upload API and UI, media attachments, profile avatars, and personal and celebration libraries. PostgreSQL verified attachment persistence and visibility. Real MinIO upload and download remain open.

Stage D tasks 27–28 cover the celebration lifecycle and management overview. The migration and expiry job flow were verified on isolated PostgreSQL. MinIO acceptance verification is deferred until the end of the project.

Stage D tasks 29–31 add message moderation, member and invitation management, and the filtered contribution view. The moderation migration was applied to the project's local PostgreSQL database.

Stage D tasks 32–36 add organizer media, revocable share links, recent activity, aggregate analytics, and participation settings. The audit records scope and verification.

Celebration analytics now reports total public page views and unique browsers. Tracking starts after migration and deployment.

Stage E started with the Card Engine API and a versioned card document. Existing appearance data is preserved.

The private card editor adds the live canvas and text, typography, and background controls from task 38.

Task 39 adds sticker and image layers, ordering and placement. Saved images are scoped to the authorized card editor.

Task 40 adds undo/redo and version-aware autosave, with a browser test for concurrent local edits and a PostgreSQL test for restoring image layers.

Stage E tasks 41–44 are implemented. They cover the Board Engine and Editor, the built-in design asset catalog, and saved-draft preview and versioned publication for cards and boards. The publication migrations were applied locally. See the [Service 01 audit](SERVICE_01_AUDIT.md#14-stage-e-implementation) for verification details.

Stage F tasks 45–47 add the suggestion and voting APIs and organizer poll management. The migrations were applied locally, and PostgreSQL verified access and concurrent voting.

Tasks 48–49 add participant and organizer gift pages with Chrome coverage for proposals, voting and final selection.

Stage F tasks 50–53 add simulated checkout and the signed webhook, participant payment pages, the organizer financial ledger, and organizer-requested refunds with an admin decision. No real payment provider is configured. PostgreSQL and Chrome cover the simulated flows.

Stage G starts with the owner delivery API and BullMQ worker in task 54. See the [Service 01 audit](SERVICE_01_AUDIT.md#16-stage-g-implementation).

Stage G tasks 55–63 add recipient link access, the delivery reveal and gallery, recipient thanks, reminders, the notification inbox and SMTP channel, email preference enforcement, and the Persian calendar. SMTP was exercised using Mailpit. Real MinIO transfers remain deferred.

Stage H begins with task 64, account settings and individual session management at `/settings`.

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

## Epic 16 — User Dashboard

GP-216–GP-228: the owner dashboard lists celebrations, searches titles and recipients, and filters by lifecycle or delivery status. It pages through matching results, shows confirmed contribution counts and collected amounts per currency, and lists the next ten scheduled occasion reminders for the owner. Delivery filters reflect stored delivery records. The dashboard links to the existing creation wizard.

## Epics 13–15 — Design editor, creation options and finalisation

The [original task list](EPICS_13_15.md) covers GP-180–GP-215. Owners can edit illustrated or uploaded raster backgrounds, cover typography, icons and text from the dashboard. Creation options include collection settings, currency and goal, amount visibility, message permissions and plan selection. Final review uses a server quote; saving redirects to the celebration management page, where owners can revisit the design and outstanding plan purchase.

Verification: 19 API tests passed, the production web and API builds passed, and Prisma validated. The local PostgreSQL test `node apps/api/test/creation-flow.local.cjs` exercised both immediate and deferred simulated checkout, owner design editing and reading the saved board; its fixture was rolled back. Browser interaction with the three new authenticated screens remains unverified.

Paid checkout requires an active priced `premium` plan. Immediate simulated settlement is gated by `GIFT_ENABLE_TEST_CHECKOUT=1` outside production. Live charging and collection of monetary contributions require a payment provider; the guest financial contribution setting is saved for that flow.

`Epic 12 — GP-165 onward: Card & Board Modes`. Owners can now switch between card and board from the dashboard for drafts and active celebrations.

## Epic 11 — Creation Wizard

| IDs | Status | Evidence |
|---|---|---|
| GP-154–GP-157 | Implemented | Authenticated `/create` route with three steps, existing card designs, and post-publication visibility selection. |
| GP-158–GP-160 | Implemented | Review and account save, progress with the current step identified, back navigation and validation feedback. |
| GP-161, GP-162 | Implemented | Partial progress saves to this browser for the signed-in account and restores after reload. The final save creates a dashboard draft. |
| GP-163, GP-164 | Implemented | Design and settings validation, plus live preview using the existing card renderer. The API validates access and rejects stale accounts and conflicting retries. |

`pnpm check` and 11 API tests passed, including three wizard API tests. Browser verification remains pending because the local smoke runner could not connect to the web server.

## Epic 10 — Template Management Engine

GP-144 public template listing and filters feed the illustrated gallery. The development seed publishes free card and board entries for each catalog occasion. The gallery and creation preview share three illustrated themes, and the wizard carries the selected display mode through draft creation.

The admin templates tab supports listing, draft creation, editing, publishing, and archiving. Admin writes are audited, and edits and status changes use version checks. The public detail endpoint returns published templates. The gallery honors an empty published list when the API responds successfully, and reseeding preserves editorial changes. The roadmap does not contain individual acceptance criteria for GP-145–GP-153, so those IDs have not been marked complete. Premium template selection and entitlement enforcement are still open.

## Epic 07 — User Account

| IDs | Status | Evidence |
|---|---|---|
| GP-095, GP-096 | Implemented | Authenticated profile and name editing. |
| GP-097 | Pending | Profile image upload and retrieval are not wired. |
| GP-098 | Pending | Verified phone changes require SMS integration. |
| GP-099 | Implemented | Password confirmation and OTP to the new email, with session revocation on success. |
| GP-100 | Partial | The saved locale controls account settings, the dashboard, notifications, the calendar, the creation wizard, the card and board editors, site administration, and the celebration management overview, messages, members, contributions, media, activity and analytics pages. The browser locale also drives authentication, the public card gallery, participant contributions and voting, the message and signature forms and confirmation, and the recipient experience. Remaining work includes organizer gift and voting pages, finance, invitations, sharing, participation settings, embedded controls, and the appearance editor. |
| GP-101 | Verified complete | Queued email and registered-user invitations respect the saved account preference. In-app inbox entries remain available. |
| GP-102, GP-103 | Implemented | Session controls and password-confirmed soft closure. |
| GP-104 | Implemented | Authenticated user can view recent payments and plan purchases. |

Stage H tasks 66–69 add audited account blocking and reactivation, celebration suspension and restoration, report filters and reviewer notes, and admin transaction and premium pricing views alongside the existing refund queue. Blocking revokes active sessions. Suspension preserves the previous celebration state and suppresses participant access. Premium price changes apply to new quotes and leave existing purchase amounts intact. Apply both Stage H migrations before starting the updated API.

Stage H tasks 70–74 add catalog controls for existing design assets and occasion categories, an admin audit log and public registration switch, celebration-specific premium access, and template gallery metadata. The gallery counts successful tracked uses and retains historical counts where the stored celebration design identifies a template. Publication dates are shown when recorded by the seed or audit history. The management workspace can print a recipient keepsake with the published design and all recipient-visible messages, including their available images. The browser provides Save as PDF.

## Epic 08 — Occasion Categories

GP-105–GP-122 are defined in the shared catalog. GP-123 adds parent and child categories. The preference migration was applied to local PostgreSQL, and the catalog seed completed twice.

## Epic 09 — Template Gallery

| IDs | Status | Evidence |
|---|---|---|
| GP-124–GP-133 | Implemented | Occasion pages, previews, category sidebar, search, category and subcategory filters, and sorting. |
| GP-134, GP-135 | Implemented | Publication dates and recorded uses appear in the gallery. Historical dates without a source record remain unknown. |
| GP-136 | Implemented | Gallery can filter the available free themes. |
| GP-137 | Implemented | Published premium templates appear with a plan requirement, and the editor checks eligibility for the selected celebration. |
| GP-138–GP-140 | Implemented | Preview, selection carried into the current creation form, and pagination. |
| GP-141 | Implemented | Gallery thumbnail images use native lazy loading and async decoding. |
| GP-142, GP-143 | Implemented | Occasion FAQ and page metadata. |

## Epic 06 — Authentication

| IDs | Status | Evidence |
|---|---|---|
| GP-083, GP-084 | Audited | Registration and login pages already exist. |
| GP-085, GP-086 | Pending | Mobile registration and mobile OTP need an SMS delivery integration. |
| GP-087–GP-089 | Audited | Email registration, password login, and email code verification are wired. |
| GP-090 | Implemented | Email recovery at `/login/reset` with expiring codes, attempt limits, and session revocation. |
| GP-091–GP-093 | Audited | Hashed session tokens, logout, and server checks for protected routes are in use. |
| GP-094 | Implemented and audited | Existing database-backed throttles cover sign-in and enrollment. Recovery adds email and IP limits. |

## Epic 05 — Public Pages

| ID | Route | Status |
|---|---|---|
| GP-069 | `/how-it-works` | Implemented |
| GP-070 | `/pricing` | Page available; official pricing pending |
| GP-071 | `/cards` | Implemented using existing card themes |
| GP-072 | `/gifts` | Information page; payment activation is outside this epic |
| GP-073 | `/enterprise` | Information page; organizational offering pending |
| GP-074 | `/about` | Implemented |
| GP-075 | `/contact` | Page available; official contact channel pending |
| GP-076 | `/help` | Implemented |
| GP-077 | `/faq` | Implemented |
| GP-078 | `/blog` | Page available; articles pending |
| GP-079 | `/privacy` | Page available; approved policy pending |
| GP-080 | `/terms` | Page available; approved terms pending |
| GP-081 | 404 | Custom not-found page with home link |
| GP-082 | Route errors | Error boundary with retry and home link |

Verification: `pnpm check` built all 12 public routes and the 404 page with four build workers. All eight API tests passed. Browser interactions were not verified.

## Epic 04 — Homepage

| ID | Status | Evidence |
|---|---|---|
| GP-053 | Implemented | Shared homepage header with brand and session-aware CTA. |
| GP-054 | Implemented | Responsive disclosure navigation with section links and Escape handling. |
| GP-055 | Implemented | Occasion menu links to the existing homepage occasion sections. |
| GP-056 | Implemented | Homepage hero revised toward smaller type and a quieter layout after user feedback. |
| GP-057 | Implemented | Homepage introduces group greeting cards. |
| GP-058 | Implemented | Homepage introduces Board with availability disclosed. |
| GP-059 | Implemented | Homepage introduces cash gifts with availability disclosed. |
| GP-060 | In progress | Shows three selectable themes. Popularity ranking awaits usage data. |
| GP-061 | Implemented | Three-step explanation matches available features. |
| GP-062 | Implemented | Labeled greeting card with sample content. |
| GP-063 | Implemented | Labeled Board with sample messages. |
| GP-064 | In progress | Feedback empty state awaits approved customer reviews. |
| GP-065 | In progress | Pricing section awaits approved prices and plan details. |
| GP-066 | Implemented | FAQ reflects current payment availability. |
| GP-067 | Audited | Existing footer remains available. |
| GP-068 | Implemented | Birthday campaign banner links to the account flow. |

## Epic 03 closing tasks

| ID | Status | Evidence |
|---|---|---|
| GP-050 | Verified build | Narrow layout rules cover OTP, modal, feature grid, and footer. |
| GP-051 | Verified build | Logical spacing and direction-aware arrows support RTL and LTR layouts. The site defaults to Persian. |
| GP-052 | Verified build | Global route loading fallback uses a reusable skeleton and accessible status text. |

Typecheck, production build, Prisma validation, and all 8 API tests passed. Browser interaction and viewport checks remain unverified.
