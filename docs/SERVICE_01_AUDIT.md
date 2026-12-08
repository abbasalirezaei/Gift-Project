# Service 01 Audit — Celebrations & Group Gifting

Date: 2026-12-07
Scope: comparison of the Service 01 product map (pages, APIs, rules) with the code on `main`.

## How to read this document

- **Verified in code**: the source file was read for this audit.
- **Per docs only**: the status comes from `docs/DEVELOPMENT_PROGRESS.md`; the code file was not re-read in this audit.
- Status values: `DONE`, `PARTIAL`, `MISSING`, `NEEDS REDESIGN`.
- The API prefix is `/api` (set in `apps/api/src/main.ts`). The product map proposed `/api/v1`; the code does not use a version segment.

## 1. Backend structure (verified in code)

| Item | Finding |
|---|---|
| Layout | Flat files in `apps/api/src`; each file holds controller, validation and Prisma access together. Single `AppModule` in `main.ts`. |
| Services / feature modules | MISSING. No service layer; controllers call `prisma` directly. |
| Input validation | PARTIAL. Hand-written checks per handler; no global `ValidationPipe`, no DTO classes (only `ParseUUIDPipe` in admin). |
| Error handling | DONE. Global `ApiExceptionFilter`, generic 500 body, server-side logging. |
| Request logging | DONE. Request id header, duration, status, via Pino. |
| Auth guard | PARTIAL. `requireUser(request)` is called manually in each handler instead of a Nest guard; easy to forget on a new route. |
| Admin authorization | PARTIAL. Admin ids come from the `ADMIN_USER_IDS` env variable; no role/permission model. Admin writes require header `x-gift-admin-action: 1`. |
| Env validation | PARTIAL. Port and database URL are validated (`database-env.ts`); other variables are not checked at startup. |
| Rate limiting | PARTIAL per docs. Database-backed throttles exist for sign-in, enrollment and recovery; no general limiter. |
| Security headers | MISSING. No helmet or equivalent in `main.ts`. |
| Shared types package | MISSING. Types are duplicated between `apps/web` and `apps/api`. |

## 2. API inventory (verified in code unless marked)

Prefix `/api`.

### Public

| Route | Status | Note |
|---|---|---|
| `GET health` | DONE | Runs `SELECT 1`. |
| `GET celebrations` | DONE | Public, active, newest 30. |
| `GET celebrations/:slug` | DONE | Includes gift summary, first message page, message settings. |
| `GET celebrations/:slug/messages` | DONE | Cursor pagination. |
| `POST celebrations/:slug/messages` | PARTIAL | Message-only. Supports anonymous, private-to-host, required email/name/account. No media, no signature, no color/font options. |

### Owner (`owner/celebrations`, session required)

| Route | Status | Note |
|---|---|---|
| `GET /` (list, search, status filter, paging) | DONE | |
| `POST /` (create with options, plan, checkout) | DONE | Idempotent by request id; conflict detection on retry. |
| `GET :slug` (management detail) | DONE | |
| `POST :slug/edit` | DONE | Draft only. |
| `POST :slug/publish` | DONE | Draft to Active with visibility. |
| `POST :slug/display-mode` | DONE | Card or Board. |
| `POST :slug/appearance` | DONE | Stored in the design JSON. |
| `POST :slug/template` | DONE | Premium templates check an active premium purchase. |
| `GET :slug/messages` | DONE | Host or recipient view. |
| `GET finalisation/quote`, `GET/POST :slug/checkout`, `POST :slug/upgrade` | PARTIAL | Plan purchase only. Settlement is simulated (`GIFT_ENABLE_TEST_CHECKOUT`). |
| `GET dashboard/upcoming` | DONE | Next 10 reminders. |
| `GET/POST :slug/team`, `POST :slug/team/remove` | PARTIAL | Co-admin by verified account email only; no invitation token flow. |
| `POST :slug/clone` | DONE | |
| `POST :slug/archive` | PARTIAL | Closes the celebration; no pause, resume or separate expire step. |

### Admin

| Route | Status | Note |
|---|---|---|
| `GET admin/access` | DONE | |
| `GET admin/users` | PARTIAL | Read-only list. No suspend or reactivate. |
| `GET admin/reports` | DONE | |
| `POST admin/reports/:id/status` | DONE | Compare-and-set plus audit log. |
| `POST admin/users/:id/name` | DONE | Audit logged. |
| Templates (`AdminTemplatesController`) | Per docs only | List, create, edit, publish, archive with version checks. |

### Auth, profile, templates (verified in code)

- Auth (`auth.ts`): registration, login, email code, session, logout, password recovery.
- Profile (`profile.ts`): profile name, email change with OTP, sessions, soft close, payment history.
- Templates (`templates.ts`): public listing/detail and personal templates.

### Not present in the code that was read

| Area (product map) | Status |
|---|---|
| Invitations (`/invitations/*`, create, accept, revoke, resend) | MISSING (model verified in Prisma schema) |
| Participants list and role change | MISSING (only co-admin add/remove) |
| Message moderation by host (hide, restore, delete, pin) | MISSING |
| `POST /reports` (user report submission) | MISSING |
| Media upload requests and completion | MISSING (`object-storage.ts` adapter only) |
| Gift proposals, votes, final selection | MISSING (only `giftSummary` read model) |
| Financial contribution and payment endpoints, webhooks | MISSING (blocked by provider decision) |
| Refund endpoints | MISSING |
| Delivery configure, deliver, cancel; recipient token access | MISSING (only archive cancels schedules) |
| Reminders CRUD and sending | MISSING (only `dashboard/upcoming`) |
| Notifications API | MISSING (model and queue exist) |
| Share links | MISSING |
| Card Engine / Board Engine APIs (pages, posts, reorder, pin) | NEEDS REDESIGN: card and board are currently a display mode plus an `appearance` JSON on `CelebrationDesign`, not separate engines |
| Calendar, analytics, financial summary | MISSING |
| Admin: suspend/reactivate user, suspend/restore celebration, payments, refunds, audit-log read | MISSING |

## 3. Web app routes (top-level folders verified in code)

`apps/web/app` contains: `(public)`, `account`, `admin`, `celebrations`, `create`, `dashboard`, `login`, `register`.

| Product map page | Status | Note |
|---|---|---|
| Public pages: `/how-it-works`, `/pricing`, `/cards`, `/gifts`, `/enterprise`, `/about`, `/contact`, `/help`, `/faq`, `/blog`, `/privacy`, `/terms` | PARTIAL | Pages exist. Pricing, contact, blog, privacy and terms still need approved content. |
| `/occasions`, `/templates`, `/examples` | Per docs only | Gallery and occasion pages are reported as implemented; route names may differ from the map. |
| `/login`, `/register` | DONE | |
| `/verify`, `/forgot-password`, `/reset-password`, `/onboarding` | PARTIAL | Verification and recovery exist (`/login/reset` per docs); no onboarding page seen. |
| `/dashboard` and sub-pages | PARTIAL | `dashboard` has `design`, `manage`, `preview`. Per-section pages from the map (cards, boards, gifts, contributions, received, invitations, calendar, drafts, archive, notifications) are not present as routes. |
| `/create` wizard | DONE | Single wizard (per docs, three steps plus options and finalisation). |
| Public celebration page (map: `/c/[slug]`) | PARTIAL | Exists as `/celebrations/[slug]` with card/board view and message form. Sub-pages (`sign`, `media`, `vote`, `contribute`, `checkout`, `thank-you`) are not separate routes. |
| `/invite/[token]` | MISSING | |
| `/receive/[token]/*` (countdown, reveal, memories, thank-you) | MISSING | |
| Card Editor `/cards/[id]/edit` | NEEDS REDESIGN | Current editor is a background/typography/icon appearance editor under `dashboard/design`, not a Canva-like canvas with layers and undo/redo. |
| Board Editor `/boards/[id]/edit` | NEEDS REDESIGN | Board is a display mode; no layout, pin, reorder or moderation UI. |
| `/settings/*` | PARTIAL | An `account` area exists; the full settings tree from the map is not verified. |
| `/admin/*` | PARTIAL | Admin has users, reports and templates tabs. Celebrations, assets, payments, refunds, pricing, audit-logs and settings are missing. |

## 4. Business rules check (from the product map, verified where code was read)

| Rule | Status |
|---|---|
| Server-side permission checks | PARTIAL: done per handler through `requireUser` and scoped queries; not centralized. |
| Private message hidden from public API | DONE (`PRIVATE_TO_HOST` visibility, public listing scope). |
| Anonymous identity not exposed publicly | PARTIAL: name is dropped on write; public listing was not re-read. |
| Draft not visible to others | DONE (public scope requires `ACTIVE` and public/unlisted). |
| Duplicate request must not duplicate effects | DONE for celebration creation and plan purchase (idempotency keys). |
| Vote duplicate control | MISSING (no voting). |
| Only confirmed payments count toward collected amount | DONE in dashboard totals (`status: CONFIRMED`). |
| Message deletion must not delete financial record | Not testable yet (no host deletion route). |
| Persian calendar in UI, standard dates in backend | Not verified in this audit. |

## 5. Suggested order for the remaining work

1. Backend hardening: global validation, auth guard, env validation, helmet, shared types, lint, CI (tasks 2 to 10 of the task list).
2. Contributor flow: invitations, moderation, reports, sign and media (tasks 11 to 26).
3. Host management, delivery and recipient experience.
4. Real card and board editors.
5. Gift voting, then a payment interface backed by the simulated adapter. Real payment and SMS are outside the current scope.

## 6. Not covered by this audit

`auth.ts`, `profile.ts`, `templates.ts`, `appearance.ts`, `prisma/schema.prisma`, the contents of web route folders below the top level, tests, and CI configuration were not read in the supplied audit. Statuses that depend on them were marked "per docs only".

## 7. Supplemental verification on 2026-12-07

The files listed as not re-read in the supplied audit were subsequently read at baseline `b53a2e0`:

- `auth.ts`: VERIFIED — registration, password and email-code login, password recovery, session lookup/logout, database throttling, and Persian validation messages are present.
- `profile.ts`: VERIFIED — profile details/update, email change with OTP, other-session revocation, preferences, soft account closure, and payment/plan purchase history are present.
- `templates.ts`: VERIFIED — public listing/detail, personal template listing/detail/create, and administrator list/create/edit/status flows are present. Administrator writes use the required action header and audit logging.
- `schema.prisma`: VERIFIED — the models and constraints referenced throughout this audit exist, including hashed invitation tokens, scheduled delivery, notification delivery, plans/purchases, media metadata, and the current JSON-based `CelebrationDesign` representation.

This supplemental source review changes the relevant “Per docs only” labels to verified findings; it does not constitute runtime verification.

## 8. Stage A implementation update

- Task 2 remains partial. Five feature modules register the existing controllers. Most domain logic still needs to move into services.
- Task 3 remains partial. The global validation pipe checks the email field for email-code requests, password-reset requests, and registration requests. Registration retains its existing checks for the display name and password.
- Task 4 remains partial. Startup validates key API settings and enforces production authentication and SMTP requirements. Full configuration coverage remains pending.
- Task 5 introduced `@gift/shared`, used by the API and web for the creation options type and runtime validation.

The next increment unified session lookup in the auth service and added startup checks for database and browser-origin protocols, checkout flags, and blank infrastructure settings. Tasks 2–4 still have partial coverage.

## 9. Tasks 6–10

- ESLint covers TypeScript and TSX with an initial rule set. Prettier checks the lint and CI configuration through `pnpm check`.
- GitHub Actions runs install, Prisma generation, the workspace checks, API tests, and Playwright. Hosted execution remains unverified until the workflow runs on GitHub.
- HTTP integration tests exercise real Nest feature modules on loopback with fixture Prisma delegates. They cover DTO validation, session scope, and private cache headers. Live PostgreSQL remains unverified.
- Both Playwright scenarios passed in local Chrome. They cover login and the creation wizard using an isolated API fixture.
- Helmet, a per-process IP rate limiter, and a shared session guard are wired into the API. Existing owner and admin authorization stays in the handlers. A loopback test of the production bootstrap wiring verifies Helmet headers, CORS, private cache control, and the Persian 429 response.

## 10. Stage A exit review

- The profile display-name update now uses a DTO and a service. Tasks 2 and 3 still need the remaining controller logic and request contracts migrated.
- API startup now rejects partial SMTP configuration, unsupported storage endpoint protocols, and blank configured credentials. Live dependencies still need an integration run.
- Stage A remains open pending those migrations and verification.

## 11. Stage B implementation

- Task 11 includes owner invitation creation, listing, revocation, and token rotation. Inspection and verified-email acceptance or decline use a hashed token. Decline invalidates the invitation using the revocation field. Creation and rotation attempt delivery through configured SMTP and return delivery status and a manually shareable link token. A replay of the same creation request sends no additional email.
- Task 13 adds a temporary `/c/[slug]` redirect and `GET /api/celebrations/by-slug/:slug`. Both reuse the public celebration view and access scope.
- Task 12 adds the Persian invitation page, inline sign-in, and accept/decline actions. Local Playwright covers acceptance after sign-in and decline with an existing session against the HTTP fixture.
- Tasks 14–17 add message and card-signature inputs, allowlisted colors and fonts, a live preview, emoji insertion, and anonymous and private controls. The contributor form supplies a retry key and the API preserves the legacy request format. The public response excludes private notes and omits the account and email of anonymous authors.
- Migration `20261207160000_contributor_message_appearance` adds defaults for existing notes. Deployment requires applying it before starting the updated API. All 13 migrations applied successfully to an isolated local PostgreSQL 16 database.
- Tasks 18–19 add a paginated public wall and link it from the existing card and board viewer. The wall reuses the public visibility filter and anonymous response mapping.
- Task 20 adds signed-in abuse reporting for public visible messages and a thank-you page after successful message or signature submission. Reports enter the existing moderation model. API tests check the server-side report scope and reporter identity.

Stage B verification included `apps/api/test/stage-b.local.cjs` against isolated PostgreSQL 16 and Mailpit. The smoke test exercises invitation delivery and rotation, account matching, acceptance, decline, revocation, anonymous and private messages, retry handling, and persisted reports over HTTP. The organizer invitation management page is tracked in Stage D.

## 12. Stage C implementation

- Tasks 21–22 started with authenticated media upload requests, completion, owner-only download, and soft deletion. Upload links expire after five minutes. Completion checks length, SHA-256, and the image signature, then stores the verified bytes under a separate read key.
- JPEG, PNG, and WebP up to 5 MiB are supported. Deletion blocks assets already used as a celebration cover or template preview. Object cleanup, full image decoding, and end-to-end MinIO verification remain pending.
- Tasks 23–26 add upload preview and real browser progress, verified-media attachments on signed-in non-anonymous messages, celebration covers, profile avatars, and paginated personal and celebration libraries. The public celebration library lists the cover and publicly visible message attachments. Serving an image through the celebration API keeps the object key private and checks the celebration scope on each request.
- Migration `20261207180000_media_attachments` applied to isolated PostgreSQL. The local HTTP test verified avatar, cover, and message attachment persistence, exclusion of private attachments from the public library, and blocking deletion of attached files.
- Playwright verified the upload flow against an HTTP storage fixture. The pinned MinIO image could not be pulled from Docker Hub or Quay. Production storage CORS and real presigned PUT/GET remain unverified. Image signature checking does not decode the entire image. Object cleanup remains pending.
- The source-based MinIO build and live browser storage test are deferred until the end of the project. The Dockerfile and isolated smoke test are ready to resume in `infra/minio-test` and `apps/api/test/minio.local.cjs`.

## 13. Stage D implementation

- Task 27 includes owner-only pause, resume, close, archive, and a configurable 1–365 day expiry. Closing and archiving make the celebration private and cancel pending deliveries and reminders. Archiving also records its own timestamp. The expiry job checks up to 100 due celebrations every minute. Public reads and message submissions stop at the expiry deadline, even before the job persists the closed status.
- Task 28 adds an overview to the existing owner/co-admin management detail page. It shows message and contribution counts, creation and update timestamps, expiration, archive time, and quick links. Dates render in the Persian calendar for Tehran.
- The new migration and expiry/close/archive flow passed against isolated PostgreSQL. The Chrome management test passed against the HTTP fixture. Tests invoke the expiry job function directly. The real-time timer cadence was not timed in the test.
- Task 29 adds host and co-admin moderation with hide, restore, soft removal, pin, and unpin. Pinned public notes appear at the top of the wall. A PostgreSQL HTTP test verified that removing a financial contribution's message preserves the contribution, payment and transaction while removing the message from public presentation.
- Task 30 adds a management roster and owner invitation page. The owner can add or remove co-admin access and create, resend, or revoke invitations. The roster displays the existing owner and co-admin roles. Owner transfer is outside this scope.
- Task 31 adds a paginated, read-only view of message-only and financial contributions with type and status filters. Anonymous identities stay masked. Refunds and financial writes remain in Stage F.
- All 17 migrations were applied to the project's local `gift_project` PostgreSQL instance. Isolated PostgreSQL verified moderation and access scopes, and Chrome verified the organizer flows against a fixture.
- Task 32 adds an organizer media library and detachment from the cover and messages in that celebration. The original owner asset stays available in their personal library.
- Task 33 adds owner-created seven-day share links, hashed at rest, with validation and revocation. They redirect to active public or unlisted celebrations. Revocation invalidates the alias, while the original public URL follows the celebration's visibility.
- Tasks 34–35 add a recent activity view derived from recorded events and aggregate counts and amounts for contributions, messages, and management members. The activity view is bounded and does not store a separate history of every action.
- Task 35 also records visible loads of the published celebration page. A duplicate request ID counts once. Unique browsers are counted with a separate random identifier per celebration in browser storage, hashed server-side. When browser storage is unavailable, the visit contributes only to the total. The metric begins at deployment and does not count organizer previews. Separate browsers or cleared browser storage can count the same person twice.
- PostgreSQL verified duplicate retries, separate browser totals, paused celebrations, and analytics authorization. Chrome verified that a reload creates a new visit while retaining the browser ID, and a separate browser context uses another ID.
- Task 36 adds owner-only settings for message availability, identity requirements, anonymous and private messages, and public amount display. Existing closed celebrations are read-only.
- The new share-link migration and all five API flows were verified on isolated PostgreSQL. Chrome verified the organizer UI with an HTTP fixture. MinIO verification remains deferred.
## 14. Stage E implementation

- Task 37 adds an authenticated Card Engine at `GET /api/owner/celebrations/:slug/card` and `POST /api/owner/celebrations/:slug/card/edit`. Edit requests carry the current version and a command for save, add, update, reorder, duplicate, or delete. A stale version returns 409. A card retains at least one page.
- Card documents use a versioned JSON schema in a separate table. Existing design JSON and display mode remain intact. Cards without a stored document return a starter page and their prior appearance as a separate fallback. Cloning copies card content to the new draft.
- PostgreSQL verified the migration, owner and co-admin access, rejection of stale writes, persisted ordering, and preservation of legacy appearance.
- Task 38 adds the private card editor at `/dashboard/design/[slug]/card` with a responsive live canvas, pages, text, font, size, color, position, and solid background controls. The original cover is the first page fallback. Saving is explicit and versioned, and a conflict preserves the current edits until the organizer chooses to reload. Chrome verified save, reload, stale-version handling, and layout at desktop and mobile widths against the HTTP fixture.
- Task 39 adds built-in stickers, uploaded image layers, selection, sizing, positioning, reordering and removal. Media references are persisted alongside the versioned document. Only the uploader may introduce a new image. Authorized managers can read and rearrange existing image layers. Cloning keeps image references and layer order. PostgreSQL verified those reference and access rules, and Chrome verified uploading and editing with a storage fixture. Real MinIO checks and public rendering remain pending.
- Task 40 adds a local 40-change undo and redo history, keyboard shortcuts outside form controls, and autosave after one second without edits. Manual save remains available. Version conflicts stop autosave and keep local edits. New edits made during an in-flight save remain in the editor and are saved against the returned version. The history resets on reload.
- PostgreSQL verified that an authorized co-admin can restore a previously attached image after autosave removes its layer. An inactive image link cannot serve the file. The file must still exist and be ready when restored. The Chrome fixture verified autosave, undo/redo, and edits during a pending save.
- Task 41 adds an owner/co-admin Board Engine at `GET /api/owner/celebrations/:slug/board` and `POST /api/owner/celebrations/:slug/board/edit`. Versioned commands support post create, update, delete, reorder, pin, hide, duplicate, and full-document save. Board documents preserve the legacy appearance separately, do not change guest contribution records, and are copied when a celebration is cloned. PostgreSQL verified scopes, stale writes, and persistence.
- Task 42 adds the responsive Board Editor under the celebration design dashboard. It supports live grid and masonry previews, header and theme controls, versioned saves, post moderation, and a link to guest message moderation. Chrome verified editing, persistence, version conflicts, and mobile width.
- Task 43 exposes the versioned built-in design catalog at `GET /api/design-assets` with optional `category=sticker|background|font|theme`. The catalog requires a session and shares identifiers and presets with the editors.
- Task 44 adds saved-draft preview and owner publication at `GET/POST /api/owner/celebrations/:slug/design-publication`. Initial publication can activate a draft at its selected visibility in the same transaction. Later saves preserve the published document until the owner publishes another version. Public responses omit hidden board posts and serve only card images linked to the published version of an accessible celebration. PostgreSQL verified scopes, draft/public isolation and media references. Chrome verified both preview and publication flows. Real MinIO transfers remain deferred.

## 15. Stage F implementation

- Tasks 45–47 add signed-in gift suggestions, one vote per account per celebration, vote cancellation, organizer poll controls and aggregate results, and owner-only final selection. PostgreSQL verified authorization, request replay, concurrent vote submissions, and final selection.
- Task 48 adds the participant routes `/c/[slug]/gift/suggest` and `/c/[slug]/vote` with sign-in return, proposal management, voting and final gift display. Chrome verified the sign-in and proposal/vote round trips and mobile width.
- Task 49 adds organizer proposal and voting pages under celebration management. Chrome verified proposal removal, opening and closing the poll, and confirming a final gift.
- Task 50 adds the simulated payment provider and scoped checkout API under `/api/celebrations/:slug/payments`. Guest checkout uses a hashed browser token when the celebration permits guests. The optional webhook at `POST /api/payments/webhooks/simulated` verifies a hex HMAC-SHA256 in `x-gift-payment-signature` over the compact JSON object with the fields `id, reference, outcome, amount, currency` in that order. PostgreSQL verified replay, ownership, signature rejection, capture, cancellation and goal limits.
- Task 51 adds contribution, checkout, and payment result pages. Chrome verified guest payment with Persian digits, result persistence and browser isolation, and failed and cancelled payments for a signed-in participant.
- Task 52 adds the organizer financial summary and paginated ledger under `/api/owner/celebrations/:slug/finances` and the management dashboard. The summary distinguishes received, refunded, net and pending amounts. PostgreSQL verified scopes and refund arithmetic, and Chrome verified signed amounts and pagination.
- Task 53 adds organizer refund requests and status under `/api/owner/celebrations/:slug/finances/refunds` and admin decisions under `/api/admin/refunds`. The owner submits a full or partial amount, and an authorized admin approves or rejects the request. Successful simulated refunds update the contribution status and net collection figures, and append one ledger entry and one admin audit record. PostgreSQL verified duplicate approvals, concurrent reservation limits, partial and full refunds, and rejection. Chrome verified the organizer and admin workflow.

## 16. Stage G implementation

- Task 54 adds owner-only `GET/POST /api/owner/celebrations/:slug/delivery`. The write accepts `action` (`schedule`, `send`, or `cancel`), a UUID `requestId`, and `previous` (the current delivery key or `null` for the first write). Scheduling also takes a UTC ISO `scheduledFor`. PostgreSQL stores the current schedule and a BullMQ worker advances due deliveries to `SENT` only if the schedule key is still current. Recipient token access and email notification are follow-on tasks.
- Task 55 adds owner issuance and revocation at `POST /api/owner/celebrations/:slug/delivery/recipient` and capability lookup at `GET /api/recipient/:token`. Tokens are hashed at rest, omitted from request logs, and invalidated by rotation, revocation or cancellation. The response is limited to delivery state and timestamps for the upcoming receive page.
- Task 56 adds the private `/receive?token=…` page with a Tehran-time countdown, delivery-state refresh, a keyboard-operable envelope and reduced-motion support. Chrome verified the scheduled, delivered, and invalid-link states.
- Task 57 adds delivered-only recipient content, public-audience messages, and token-scoped images. The receive page presents the published card or board, selected gift, and permitted group gift totals. Chrome verified card and board reveal; PostgreSQL verified pending and revoked tokens cannot read private celebration content.
- Task 58 adds a recipient memory gallery with pagination. PostgreSQL verified cover inclusion and private-message attachment exclusion; Chrome verified loading the next page using fixture images.
- Task 59 adds a delivery-token-scoped thank-you message. It is shown on accessible celebration pages and the participant receipt, and an identical retry does not create another message. PostgreSQL verified access and replay checks; Chrome verified submission.
- Task 60 adds personal reminders at `GET/POST /api/reminders` and version-checked edit/cancel at `POST /api/reminders/:id`. BullMQ creates the in-app reminder and marks the source sent in one transaction at the due time.
- Task 61 adds the private notification inbox, read actions, and a queued SMTP channel with retry tracking. Chrome verified individual and bulk read actions. PostgreSQL, Redis and Mailpit verified reminder email delivery.
- Task 62 checks the saved email preference at dispatch, including retries, and for invitations to registered accounts. A completed delivery produces an owner inbox entry through the same SMTP channel. The in-app inbox remains available when email is disabled.
- Task 63 adds `GET /api/calendar` and the Persian monthly calendar at `/dashboard/calendar`. The API returns personal reminders and managed celebration deliveries within an exclusive-end UTC range. The page computes and displays the month in Tehran time. PostgreSQL verified scopes and date validation.

## 17. Stage H implementation

- Task 64 adds `/settings` with security, sessions, notifications, privacy, payment history and account closure. The existing account surface remains available. The private sessions API lists the current session and up to 50 other active sessions, and supports individual revocation. Chrome verified the mobile settings flow; PostgreSQL verified revocation scope and current-session protection.
