# PRSWSSP Enterprise MIS

Enterprise Management Information System for the Punjab Rural Sustainable Water Supply and Sanitation Project (PRSWSSP).

A secure, modular platform for planning, delivery, monitoring, financing, procurement, and geographic oversight of rural water supply and sanitation investments.

## Current status

- **Phase 1 scaffold:** complete. The monorepo, seven Next.js applications, NestJS API, shared packages, Docker Compose services, and health endpoints exist.
- **Phase 2 identity platform:** implemented in code. It covers cookie based sessions, rotating refresh tokens, CSRF protection, Argon2id passwords, role and scope authorization, audit events, the identity seed catalog, and the central login flow.
- **Frontend integration:** the admin portal hosts the central login, forced password change, forgot password, and reset password pages. All seven applications are connected to central login through shared proxy and server session helpers. The business workspaces remain placeholders until their approved phases.
- **API contract:** the OpenAPI artifact is committed at `apps/api/openapi.json` and generated from the Nest controller metadata.
- **Verification (CI):** PostgreSQL migration, idempotent seed, DB-backed auth integration tests, and Playwright E2E SSO/reset coverage pass in CI against `postgis/postgis:16-3.4` (commit 3979b84, run 48276248292). Phase 2 was formally accepted by the user on 2026-12-09. Local Docker engine is still unavailable on this machine, so local Compose/PostGIS E2E was not run.
- **Documentation:** `docs/` is synchronized with the implemented identity layer, including the outstanding verification items.

## Architecture

- **One backend:** NestJS modular monolith with a REST API, Swagger, and Prisma.
- **One database:** PostgreSQL with domain owned schemas and a PostGIS path for GIS.
- **Seven frontends:** Admin Portal, Water Supply, Sanitation, Village Management, Project Monitoring, Finance and Procurement, and GIS.
- **Shared packages:** UI, authentication helpers, typed API client, shared types, validation, utilities, and configuration.
- **Infrastructure:** Turborepo, pnpm, Docker, GitHub Actions, health checks, backups, and observability.

The platform is deliberately a modular monolith, not a microservice system. Domain boundaries are enforced in code and in database ownership before any extraction is considered.

## Technology

- Node.js 22 LTS, pnpm, Turborepo
- Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui
- TanStack Query, React Hook Form, Zod, Recharts, MapLibre GL JS
- NestJS, Prisma, PostgreSQL, PostGIS
- Jest, Supertest, Vitest, Playwright
- Docker, Docker Compose, GitHub Actions

## Repository layout

```text
apps/
  admin-portal/
  water-supply/
  sanitation/
  village-management/
  project-monitoring/
  finance-procurement/
  gis/
  api/
packages/
  ui/
  auth/
  api-client/
  shared-types/
  validation/
  utilities/
  config-eslint/
  config-typescript/
  config-tailwind/
infrastructure/
docs/
.github/workflows/
```

## Local development

Prerequisites: Node.js 22 LTS, pnpm, Docker Desktop or Docker Engine with Compose, and Git.

```bash
docker compose up -d postgres minio minio-init mailpit
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Planned ports: admin 3000, water 3001, sanitation 3002, villages 3003, monitoring 3004, finance 3005, GIS 3006, API 4000.

Seed data contains reference and system records only. Create the first administrator explicitly with the bootstrap command, which reads the password from the environment and never stores it in a file:

```bash
BOOTSTRAP_ADMIN_EMAIL=admin@example.gov.pk \
BOOTSTRAP_ADMIN_PASSWORD='<at least 12 characters>' \
pnpm --filter @prswssp/api db:bootstrap-admin
```

On PowerShell, set `$env:BOOTSTRAP_ADMIN_EMAIL` and `$env:BOOTSTRAP_ADMIN_PASSWORD` for the current session before running the command. The account is forced to change its password at first login. Sign in through the central login page on the admin portal at `http://localhost:3000/login`.

Password reset emails are captured by Mailpit at `http://localhost:8025`. In development, `AUTH_EXPOSE_RESET_TOKEN=true` also returns the reset token in the forgot-password response so the flow can be tested without an email client; the flag is ignored when `NODE_ENV=production`.

Useful checks:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm --filter @prswssp/api openapi:check
```

Database-backed API integration tests run against a real PostgreSQL instance when `RUN_DB_TESTS=true`:

```bash
DATABASE_URL=postgresql://prswssp:prswssp@localhost:5432/prswssp?schema=public \
RUN_DB_TESTS=true \
pnpm --filter @prswssp/api test:db
```

Playwright end-to-end tests (run in CI against a real PostGIS + built apps stack):

```bash
pnpm test:e2e
```

## Security baseline

Implemented in the identity layer:

- HttpOnly, Secure, SameSite=Lax cookies for sessions.
- Short lived JWT access tokens and opaque, rotated, hashed refresh tokens.
- Refresh token reuse detection with session family revocation.
- CSRF double submit tokens plus Origin and Referer allowlist validation.
- Argon2id password hashing with a minimum length policy.
- Deny by default route guards, application access checks, and resource scope checks.
- Server components read identity through cookie forwarding; the application proxy is a UX gate only and never replaces API authorization.
- No session or refresh tokens are stored in browser JavaScript; only the CSRF token is readable.
- Append only audit events for authentication and session activity.
- Environment validation with no production fallback secrets.

Before production use, the team must verify migrations and integration tests on a real database, run dependency and secret scans, confirm production cookie and secret settings, review PII encryption, and keep the committed OpenAPI artifact synchronized with the API.

Never commit `.env` files, credentials, tokens, or real personal data. Development credentials in Docker Compose are local only.

## Documentation

Read in this order:

1. [`AGENTS.md`](AGENTS.md): working rules, boundaries, and definition of done.
2. [`docs/requirements.md`](docs/requirements.md): scope, actors, functional and non functional requirements.
3. [`docs/architecture.md`](docs/architecture.md): system design, module boundaries, and decisions.
4. [`docs/database-design.md`](docs/database-design.md): schemas, tables, ownership, and data rules.
5. [`docs/authentication.md`](docs/authentication.md): identity, sessions, RBAC, scopes, and SSO.
6. [`docs/api-contracts.md`](docs/api-contracts.md): API conventions and endpoint catalog.
7. [`docs/deployment.md`](docs/deployment.md): environments, containers, CI/CD, backups, and operations.
8. [`docs/implementation-plan.md`](docs/implementation-plan.md): phases, deliverables, exit criteria, and risks.

## Branding

Use a plain text wordmark such as `PRSWSSP MIS`. Do not use AI generated icons or artwork. If an icon is needed later, use a properly licensed open source set and record the license in the repository.

## License

To be confirmed by the project owner. No license is granted by this repository at this stage.
