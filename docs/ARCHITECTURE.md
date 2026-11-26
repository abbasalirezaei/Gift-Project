# Gift Project — Current Architecture Audit

Audit task: `GP-001`<br>
Audit date: 2026-11-26<br>
Audited commit: `11e6e7c573eb1f3cb9827869989d1e8f4d49bae3`

## System context

Gift Project is currently a Persian RTL web application for creating celebrations, publishing a themed card, inviting guests, collecting messages, and managing user/admin access. The planned product is broader: group greeting cards and boards, media, invitations, scheduled delivery, optional gift collection, templates, notifications, billing, and administration.

## Repository topology

```text
gift-project/
├── apps/
│   ├── web/                 Next.js 16 / React 19 App Router
│   └── api/                 NestJS 11 HTTP API + Prisma 6
├── compose.yaml             PostgreSQL, Redis, MinIO, Mailpit, Adminer
├── package.json             pnpm workspace orchestration
├── pnpm-workspace.yaml
└── README.md                local setup and operating guide
```

The repository is a small pnpm monorepo with two applications. There are no shared packages yet for domain types, validation, UI, configuration, or testing.

## Runtime architecture

- Web: server-rendered Next.js App Router pages with server actions/forms and Persian RTL styling.
- API: a single Nest application exposing 21 controller routes under `/api`.
- Data: Prisma Client connects to PostgreSQL. Five migrations cover the initial schema, email authentication, card theme, registration changes, and the co-admin membership role.
- Authentication: database-backed sessions and email/password or email-code flows; local email is delivered to Mailpit.
- Background work: BullMQ uses a persistent local Redis service, with retry/backoff defaults and graceful queue shutdown.
- Media storage: an S3-compatible adapter targets local MinIO; Compose provisions a persistent bucket for local development.
- API operations: all routes are under `/api`; error responses keep Nest's existing error payloads, requests carry a UUID correlation header, and structured logs redact credential fields.
- Local infrastructure: host ports bind to loopback; PostgreSQL, Redis, MinIO, Mailpit, and Adminer are configured by Compose.

## Implemented product surface

- Public homepage and public/unlisted celebration detail.
- Email registration, verification, password login, email-code login, session lookup, and logout.
- Account profile update.
- Owner dashboard to create, edit, preview, and publish celebrations.
- Guest message submission controlled by celebration settings.
- Basic admin access, user listing/rename, moderation report listing/status update, and audit logging.
- Card theme selection and an RTL presentation layer.

These features predate the Master Backlog audit. Their corresponding backlog tasks remain pending until individually matched to acceptance criteria and tested.

## Data model assessment

The schema includes `User`, authentication models, `Celebration`, `CelebrationMember`, `Beneficiary`, `CelebrationSettings`, contributions/messages, payment/refund records, moderation/audit records, `MediaAsset`, `CardTemplate`, localized hierarchical `OccasionCategory`, versioned `CelebrationDesign`, `Invitation`, `OccasionReminder`, and `Notification`. `CelebrationMember` supports `OWNER` and `CO_ADMIN`. Payment provider event IDs are idempotently unique per provider, and transaction metadata is reserved for sanitized, non-secret audit context. Card templates support Card/Board modes, publication lifecycle, free/premium access, JSON design data, and optional preview media. Invitation tokens are stored as hashes and expire/revoke independently of membership.

Key gaps against the planned Service 01 domain include occasion, design, invitation, reminder, and notification APIs; notification delivery attempts, scheduled card delivery, plans/orders for premium features, media attached to messages, and production storage/provider integration.

## Architecture findings

### Strengths

- Clear separation between web and API applications.
- Database changes are migration-backed and the current Prisma schema validates.
- Local secrets are excluded through `.gitignore`; a documented `.env.example` exists.
- PostgreSQL health checking and local email testing are documented.
- Public read models use explicit Prisma selections rather than returning full rows.

### Gaps and risks

- Nest controllers directly contain persistence and business logic; there are no domain/application services or feature modules.
- Request validation is mostly handwritten and there is no global validation pipe or shared DTO contract.
- API conventions, request IDs, structured logging, and a centralized exception filter are established; request DTO validation and shared contracts remain incomplete.
- API and web duplicate contracts rather than consuming a shared schema/type package.
- Redis queues and an S3 storage adapter are implemented, but no business producer/consumer workflow or upload endpoint uses them yet.
- `MediaAsset` stores optional metadata; upload authorization, enforced size/type validation, and media processing remain future work.
- Unit tests and root workspace checks are available; database integration and live queue/storage checks require local services.
- Compose is local development infrastructure; production topology, secrets, and scaling are intentionally undefined.
- Environment variables are loaded and interpreted ad hoc; startup validation is incomplete.

## Recommended dependency order

1. `GP-003`: stabilize monorepo conventions and shared boundaries without prematurely splitting every feature.
2. `GP-004`–`GP-005`: establish frontend/backend foundations, including quality scripts and module boundaries.
3. `GP-006`–`GP-009`: verify database, Prisma, Compose, and typed environment configuration.
4. `GP-010`–`GP-014`: establish queue/storage adapters and API operational conventions.
5. `GP-015`: keep this architecture record aligned with verified implementation.
6. `GP-016`–`GP-040`: evolve the schema through reviewed migrations and integrity tests.

## Audit conclusion

The repository is a working prototype with a sound two-app foundation, not an empty project. The safest path is incremental hardening: preserve the current vertical features, add workspace quality gates and module boundaries, then introduce queue/storage and the expanded domain model. A wholesale rewrite is not justified by the evidence.
