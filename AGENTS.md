# AGENTS.md — PRSWSSP Enterprise MIS

**Current phase:** Phase 2 - Identity Platform (verification in progress)
**Last updated:** 2026-12-07
**Repository state:** Phase 1 monorepo scaffold and the Phase 2 identity platform are implemented. All seven applications use the central login, the admin portal hosts password reset, the OpenAPI artifact is committed and checked in CI, unit tests, lint, typecheck, and build pass, and the migration plus idempotent seed plus DB-backed auth integration tests pass in CI against PostgreSQL 16 with PostGIS. Playwright browser E2E coverage for login/reset and cross-app SSO passes in CI (commit 3979b84). Local Docker engine is still unavailable; Phase 2 should be formally accepted before starting Phase 3.

These instructions apply to every human or AI agent working in this repository. Read them before changing files.

## 1. Mandatory reading order

1. `docs/requirements.md` — scope, actors, functional and non-functional requirements.
2. `docs/architecture.md` — system structure, boundaries, decisions.
3. `docs/database-design.md` — schema ownership and data rules.
4. `docs/authentication.md` — identity, sessions, RBAC, scoping.
5. `docs/api-contracts.md` — API conventions and endpoint catalog.
6. `docs/deployment.md` — environments, containers, CI/CD, operations.
7. `docs/implementation-plan.md` — phase gates and deliverables.

If documents conflict, stop and raise the conflict. Do not silently choose one.

## 2. Phase discipline

- Implement **only** the phase that has been explicitly approved.
- Phase 0 is documentation only. Do not scaffold monorepo files, install dependencies, generate Prisma schemas, or create application code until Phase 1 is approved.
- Do not start a later phase early, even if it appears trivial.
- At the end of a phase, run the relevant checks, fix failures, and produce the completion report defined in section 16.
- Update `docs/implementation-plan.md` and this file when a phase is approved or completed.
- Preserve unrelated user work. Inspect before overwriting. Never delete files without clear justification.

## 3. Target repository map

```text
prswssp/
├── apps/
│   ├── admin-portal/          # central administration + central login
│   ├── water-supply/
│   ├── sanitation/
│   ├── village-management/
│   ├── project-monitoring/
│   ├── finance-procurement/
│   ├── gis/
│   └── api/                   # NestJS modular monolith + Prisma
├── packages/
│   ├── ui/                    # presentational design system
│   ├── auth/                  # session/permission helpers (no IdP logic)
│   ├── api-client/            # typed HTTP client + TanStack Query helpers
│   ├── shared-types/          # enums, contract types, envelopes
│   ├── validation/            # shared Zod contract schemas
│   ├── utilities/             # framework-agnostic helpers
│   ├── config-eslint/
│   ├── config-typescript/
│   └── config-tailwind/
├── infrastructure/
│   ├── docker/
│   ├── database/              # init scripts, backup/restore scripts
│   └── deployment/            # reverse proxy, orchestrator manifests
├── docs/
├── .github/workflows/
├── turbo.json
├── pnpm-workspace.yaml
├── docker-compose.yml
└── README.md
```

`packages/config-tailwind` and the `projects` backend module are deliberate additions; rationale is recorded in `docs/architecture.md`.

## 4. Technology baseline

- Node.js 22 LTS, pnpm 9/10 (pin via `packageManager`), Turborepo.
- Frontend: Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, React Hook Form, Zod, TanStack Query, TanStack Table, Recharts, MapLibre GL JS (GIS only).
- Backend: NestJS, REST, JWT access tokens in secure cookies, RBAC, Swagger/OpenAPI.
- Data: PostgreSQL 16+, Prisma ORM, Prisma Migrate. PostGIS enabled for GIS.
- Testing: Jest/Supertest for API, Vitest/Testing Library for packages, Playwright for E2E.
- Infra: Docker, Docker Compose, GitHub Actions, ESLint, Prettier.

Do not introduce microservices, Supabase, MongoDB, a second identity provider, or a second ORM.

## 5. Backend architecture rules

- One NestJS application, organized by business domain under `apps/api/src/modules/`.
- Canonical modules: `auth`, `users`, `roles`, `permissions`, `administration`, `projects`, `villages`, `beneficiaries`, `water-supply`, `sanitation`, `monitoring`, `finance`, `procurement`, `contractors`, `gis`, `reporting`, `notifications`, `audit-logs`.
- Each module owns controllers, services, DTOs, policies, repositories, domain types, and tests.
- Controllers are thin: parse/validate input, call a service, map the result. No business rules in controllers.
- Services own business logic and transactions. Repositories are the only place that calls Prisma for a module's tables.
- A module may read another domain only through that domain's exported service/query port or a reporting view. It may **never** write another module's tables.
- Cross-domain side effects use in-process domain events. Critical financial/procurement events use the transactional outbox.
- No circular module dependencies. If a dependency would be circular, use an event or invert the dependency through a port.
- Shared code lives in `src/common` only for genuinely cross-cutting concerns (guards, interceptors, filters, pagination, config, Prisma, audit, storage). It is not a dumping ground.
- Every endpoint must declare its required permission and application access. Deny by default.
- Every mutation must be auditable. Never log secrets, tokens, passwords, full CNIC values, or unmasked PII.

## 6. Database rules

- One PostgreSQL database, domain-owned PostgreSQL schemas: `identity`, `admin`, `village`, `beneficiary`, `project`, `water`, `sanitation`, `monitoring`, `finance`, `procurement`, `contractor`, `gis`, `platform`, `audit`, `reporting`.
- A table has exactly one owning module. Ownership is documented in `docs/database-design.md`.
- Use UUID v7 identifiers, `timestamptz`, `numeric(18,2)` for money, and explicit check constraints.
- Use foreign keys for business relationships. Exceptions (polymorphic references, actor IDs, cross-domain cycle avoidance) are documented and validated in application code.
- Use soft deletion (`deleted_at`) only for master/config data; never for audit logs or financial ledger entries. Use partial unique indexes for active rows.
- Use Prisma Migrate for all schema changes. Never use `db push` outside throwaway local experiments. Never edit an applied migration.
- Migrations must be backward-compatible and follow expand/migrate/contract for production.
- Seed data must be idempotent. Production seeds contain reference/system data only, never demo business records. Bootstrap the first administrator through an explicit CLI command, not a hard-coded password.
- Use transactions for multi-table writes and stock/accounting-style operations.

## 7. Frontend rules

- Seven independent Next.js applications. Each has its own `package.json`, environment schema, build, test setup, and Docker image.
- Use React Server Components by default. Add `"use client"` only for interactivity, browser APIs, forms, charts, maps, or TanStack Query hooks.
- Use TanStack Query for client-side server state. Do not copy query data into global state.
- Use shared `@prswssp/ui` components. Do not fork primitives per app; extend via composition and documented variants.
- Use React Hook Form + Zod resolver. Import shared contract schemas from `@prswssp/validation` where they exist.
- Never read or write auth tokens in browser JavaScript. Authentication is cookie-based; use `@prswssp/auth` helpers.
- Only `NEXT_PUBLIC_*` values may reach the browser. Validate environment variables at startup with Zod.
- Each app owns its navigation configuration and passes it to the shared app shell.
- Frontend permission checks are UX only. The API is the security boundary.

## 8. Authentication and authorization rules

- The NestJS API is the identity provider and policy enforcement point.
- Access tokens are short-lived JWTs in `HttpOnly`, `Secure`, `SameSite=Lax` cookies. Refresh tokens are opaque, rotated, hashed at rest, and revocable.
- CSRF protection is mandatory for state-changing requests (double-submit token + Origin check).
- Never duplicate login/session logic in an application. Use `@prswssp/auth` and the central login page hosted by the admin portal.
- Permission keys follow `<application>.<resource>.<action>`, for example `water.scheme.read`.
- Every permission check must include resource scope when the resource belongs to an administrative unit or scheme. Do not check only the permission key.
- List endpoints must apply scope filters in the database query, not by post-filtering results.
- Session revocation and role changes must take effect without waiting for access-token expiry (versioned authorization cache).
- Do not rely on frontend route guards as authorization.

## 9. API rules

- Base path `/api/v1`. JSON only. UTC ISO-8601 timestamps. UUIDs as strings.
- All responses use the standard envelope and error shape in `docs/api-contracts.md`.
- Validate all input with Zod-backed DTOs. Reject unknown fields.
- Paginate every collection. Enforce a maximum page size.
- Document every endpoint in OpenAPI. Keep the committed OpenAPI artifact in sync with code.
- Use stable machine-readable error codes. Do not expose stack traces or database errors in production.
- Use `Idempotency-Key` for payment, expenditure, budget, tender-award, and contract mutations.
- Workflow transitions are explicit action endpoints, not arbitrary status PATCHes.

## 10. Security rules

- Passwords: Argon2id, minimum 12 characters, breached-password screening where available, rate limiting, lockout.
- Enforce CORS allowlists, Helmet security headers, request size limits, and login/refresh throttling.
- Encrypt sensitive PII (CNIC, phone, MFA secret) at the application layer; store a keyed hash for exact-match deduplication. Mask PII in logs and default list views.
- Validate file type, size, and ownership before storing attachments. Use private object storage and short-lived signed URLs.
- Never commit secrets. Use `.env.example` with placeholders and a secret manager in deployed environments.
- Security-sensitive changes require tests for both allow and deny paths.

## 11. Testing rules

- Add tests with the feature, not after the phase.
- Unit test services, policies, scope resolution, money calculations, and workflow transitions.
- Integration test controllers with a real PostgreSQL instance (Testcontainers or Compose), including authorization failures.
- Add Playwright E2E coverage for each application's critical path and cross-app SSO.
- Maintain an authorization matrix test suite covering roles, permissions, scopes, and resource ownership.
- Contract tests must fail when the OpenAPI artifact and implementation diverge.
- Do not claim tests pass unless they were executed in this environment and the output is recorded.

## 12. Documentation rules

- Keep `docs/` synchronized with implementation in the same change.
- Record architectural decisions in `docs/architecture.md` (ADR table) before implementing them.
- Update `docs/database-design.md` in the same change as a migration.
- Update `docs/api-contracts.md` and the OpenAPI artifact in the same change as an endpoint.
- Document incomplete functionality explicitly in the phase completion report.

## 13. Code quality

- TypeScript `strict` mode. No `any` without a written justification and a narrow scope.
- ESLint and Prettier are mandatory. Do not disable rules inline without a comment explaining why.
- Prefer small, named functions and explicit domain types. Avoid premature abstraction.
- Use Conventional Commits, for example `feat(water): add scheme commissioning workflow`.
- Keep PRs phase-scoped and reviewable. Do not mix refactors with feature work unless required.

## 14. Definition of done

A task is done only when:

1. Behaviour matches the approved phase scope.
2. Permissions and scope checks are implemented server-side.
3. Audit events are recorded for mutations.
4. Tests are added and passing.
5. Lint, typecheck, and build pass for affected packages.
6. OpenAPI and documentation are updated.
7. No secrets, PII, or debug artifacts are committed.
8. Known limitations are disclosed.

## 15. Planned commands (available from Phase 1)

```bash
pnpm install
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm db:migrate
pnpm db:seed
docker compose up -d
```

Until Phase 1 is approved and implemented, these commands are not expected to work.

## 16. Phase completion report

Report exactly:

- what was implemented;
- files created or modified;
- architectural decisions made;
- database changes;
- API endpoints added;
- applications affected;
- tests executed and their results;
- build/lint/typecheck results;
- known issues and incomplete functionality;
- remaining tasks;
- proposed next phase.

Never claim a check passed unless it was actually executed.

## 17. Escalation

Stop and ask when a decision materially affects architecture, security, data ownership, or scope. Examples: changing the identity model, adding a service/database, changing canonical entity ownership, introducing a new external integration, or handling a new class of PII. Do not make these decisions silently.
