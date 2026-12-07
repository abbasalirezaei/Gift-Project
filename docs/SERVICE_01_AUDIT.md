# Service 01 implementation audit

Audit date: 2026-12-07  
Audited baseline: `b53a2e0` (`main`)  
Scope: Celebrations & Group Gifting

This document records evidence visible in the repository. An item is only described as implemented when a code path or schema definition exists; runtime-dependent behavior is called out separately.

## Verified architecture

- The repository is a pnpm monorepo containing `apps/web` (Next.js 16 and React 19) and `apps/api` (NestJS 11 and Prisma 6).
- The HTTP prefix is `/api`, configured by `app.setGlobalPrefix('api')` in `apps/api/src/main.ts`.
- PostgreSQL, Redis, MinIO, Mailpit, and Adminer are declared in `compose.yaml` for local development.
- API request logging is structured through Pino, assigns an `x-request-id`, and does not include query strings in the logged path.
- Controllers are currently registered in one root `AppModule`. Persistence and most business rules are still implemented directly inside flat controller files. Feature modules, application services, global DTO validation, and a central authentication guard are absent at this baseline.
- Authentication uses database-backed sessions. Email/password registration and login, email-code login, password reset, logout, and account lookup are present in `auth.ts`.
- Account profile, preferences, session revocation, email change, and account closure are present in `profile.ts`.
- Public, personal, and administrator template endpoints are present in `templates.ts`. Premium access is checked when a template is applied to a celebration.
- Administrator identity is configured by `ADMIN_USER_IDS`; sensitive administrator writes require `x-gift-admin-action: 1` and create `AdminAuditLog` rows in the implemented write paths.

## Verified data model

`apps/api/prisma/schema.prisma` contains models for users and sessions, celebrations and members, beneficiaries, settings, contributions and messages, payments and refunds, moderation reports, audit logs, media assets, templates and categories, celebration design, invitations, reminders, notifications and deliveries, scheduled delivery, plans, and plan purchases.

Notable constraints already represented in the schema:

- Invitation tokens are stored in `tokenHash`, not as a plaintext token.
- Payment provider events have a compound uniqueness constraint for idempotent ingestion.
- Celebration membership has a compound uniqueness constraint per user and celebration.
- `CelebrationDesign` preserves the existing `displayMode` plus JSON design representation.

The presence of a model does not imply that its API, worker, or UI has been implemented.

## Implemented product surface

- Celebration creation, owner listing/detail/edit, publishing, cloning/archive-related management controls, display mode and appearance updates.
- Public celebration detail at `/celebrations/:slug` and public message pagination.
- Guest message submission with settings for identity, email, membership, anonymous messages, and private messages.
- Co-administrator membership by email.
- Template catalogue, personal templates, administrator template management, and template application.
- Simulated plan checkout/settlement. No real payment gateway is connected.
- Administrator access, user listing/rename, moderation report listing/status changes, and audit records for implemented sensitive writes.
- Queue and object-storage adapters exist, but their existence alone does not complete invitation, upload, notification, or scheduled-delivery workflows.

## Service 01 gaps at the baseline

- Invitation API and `/invite/[token]` UI.
- `/c/[slug]` alias and participant message/signing flows.
- Host message moderation and end-user abuse reporting.
- Presigned media upload API, file validation, ownership checks, UI upload, and media libraries.
- Gift proposals, voting, contribution ledger, refund workflow, and their UI.
- Scheduled delivery API/worker and recipient `/receive` experience.
- Reminder/notification CRUD and workers, calendar, sharing links, and analytics.
- Layered card/board engines and editors.
- Administrator user blocking, celebration suspension, finance/refund management, and system settings.
- Production deployment, backup, monitoring, OpenAPI, and complete security/performance/accessibility review.

## Technical risks and required hardening

1. Split the flat controllers into feature modules and services without changing route paths or response shapes.
2. Add global DTO validation while preserving Persian user-facing errors.
3. Validate all API environment configuration at startup rather than interpreting values ad hoc.
4. Introduce a shared package for contracts and validation schemas used by both applications.
5. Add formatting/linting, CI, integration tests, browser tests, Helmet, rate limiting, and a central Nest authentication guard.
6. Preserve private response caching rules and enforce authorization server-side as endpoints are moved.

## Verification status

This audit is a source review of the baseline commit. It confirms the listed files, routes, and schema declarations. It does not claim that PostgreSQL-, Redis-, MinIO-, email-, or browser-dependent behavior ran successfully. Those behaviors require the corresponding test commands and local services and must be recorded separately when executed.
