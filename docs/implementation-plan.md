# Implementation Plan — PRSWSSP Enterprise MIS

**Status:** Phase 2 accepted (CI verification complete on 2026-12-09). Phase 3 in progress (2026-12-10 API+UI slice in working tree; CI verification pending; not accepted). Admin unlock remains Phase 2 follow-up (excluded from Phase 3).
**Version:** 0.2
**Date:** 2026-12-05

## 1. Delivery model

- Phase-gated delivery. A phase starts only after the previous phase is approved.
- Each phase ends with a completion report and executable checks.
- Phase 0 is documentation and architecture only.
- No application code is written until Phase 1 is approved.
- Scope changes are recorded, assessed for architecture impact, and approved before implementation.

### Team assumption for estimates

Indicative effort assumes a core team of one technical lead/architect, two full-stack engineers, one QA engineer, and part-time DevOps/UX support. Estimates are planning ranges, not commitments. They must be re-baselined after Phase 1.

## 2. Phase overview

| Phase | Name | Indicative duration | Hard dependency |
|---|---|---|---|
| 0 | Repository analysis and architecture | complete on approval | — |
| 1 | Monorepo foundation | 2–3 weeks | Phase 0 approval |
| 2 | Identity platform (accepted 2026-12-09) | 3–4 weeks | Phase 1 |
| 3 | Central administration | 2–3 weeks | Phase 2 |
| 4 | Village and community management | 3–4 weeks | Phase 3 |
| 5 | Water supply | 4–5 weeks | Phase 4 |
| 6 | Sanitation | 3–4 weeks | Phase 4/5 patterns |
| 7 | Project monitoring | 3–4 weeks | Phase 5/6 |
| 8 | Finance and procurement | 4–6 weeks | Phase 7 |
| 9 | GIS | 3–4 weeks | Phase 8 |
| 10 | Cross-application integration | 2–3 weeks | Phase 9 |
| 11 | Testing and security hardening | 3–4 weeks | Phase 10 |
| 12 | Production readiness | 2–3 weeks | Phase 11 |

Sequencing is deliberate: identity and canonical geography/schemes are stabilized before domain applications build on them. GIS comes late because it depends on canonical locations and stable domain APIs.

## 3. Phase 0 — Repository analysis and architecture

**Status:** documentation complete; awaiting approval.

Deliverables:

- `AGENTS.md`
- `docs/requirements.md`
- `docs/architecture.md`
- `docs/database-design.md`
- `docs/authentication.md`
- `docs/api-contracts.md`
- `docs/deployment.md`
- `docs/implementation-plan.md`
- `README.md`

Exit criteria:

- Repository inspected and state recorded.
- Module boundaries, identity model, data ownership, API conventions, deployment strategy, and phase plan documented.
- Open decisions and assumptions explicit.
- No code or dependencies added.
- Owner approval to proceed.

## 4. Phase 1 — Monorepo foundation

**Goal:** all applications and the API run locally; shared tooling and infrastructure are in place.

Tasks:

1. Initialize Git and the root repository.
2. Add `pnpm-workspace.yaml`, root `package.json`, `packageManager`, `.npmrc`, `.gitignore`, `.editorconfig`.
3. Add Turborepo `turbo.json` with `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:*` tasks and correct caching/inputs.
4. Create shared configs:
   - `packages/config-typescript` (base, Next.js, NestJS, library presets);
   - `packages/config-eslint` (flat config, import ordering, no-floating-promises);
   - `packages/config-tailwind`;
   - Prettier configuration.
5. Create `packages/shared-types`, `packages/utilities`, and `packages/validation` skeletons with build/test setup.
6. Create `packages/ui` with shadcn/ui primitives, Tailwind preset, theme tokens, and a small component test harness.
7. Create `packages/api-client` with the typed fetch wrapper, error normalization, and TanStack Query utilities.
8. Create `packages/auth` with placeholder session/permission helper interfaces (implementation in Phase 2).
9. Create seven Next.js app shells with:
   - app router layout, health route, error/loading/not-found states;
   - validated env module;
   - shared shell and navigation placeholder;
   - independent `package.json`, `tsconfig`, `next.config`, `Dockerfile`.
10. Create the NestJS API with:
    - configuration module and env validation;
    - Prisma module and initial multi-schema setup;
    - health module (`/health/live`, `/health/ready`);
    - Swagger setup;
    - global validation, error envelope, request ID, logging, Helmet, CORS skeleton.
11. Add PostgreSQL + PostGIS, MinIO, and Mailpit to `docker-compose.yml`; add volumes, health checks, and a private bucket init job.
12. Add the initial Prisma migration for extensions and empty domain schemas (or a minimal system table), plus migration/seed scripts.
13. Add seed framework and system reference seeds only (applications placeholder may arrive in Phase 2).
14. Add GitHub Actions CI for install, lint, typecheck, test, build, Prisma validate, and Docker build.
15. Write `README.md` quickstart and update docs.

Exit criteria:

- `pnpm install`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `pnpm test` pass.
- `docker compose up -d` starts PostgreSQL, MinIO, and Mailpit; health checks pass.
- All seven web apps render a shell and `/api/health` route.
- API starts, `/health/live` and `/health/ready` pass, Swagger renders.
- CI is green on the initial commit.
- No business features implemented.

Risks:

- Next.js/Turborepo version compatibility; pin versions.
- Docker Desktop resource constraints on Windows.
- Over-building the UI package before real screens; keep Phase 1 primitives minimal.

## 5. Phase 2 - Identity Platform (accepted)

**Goal:** centralized authentication, sessions, RBAC, application access, and audit work across multiple apps.

**Acceptance (2026-12-09):** User formally accepted Phase 2 after CI verification passed (commit 3979b84, run 48276248292: lint/typecheck/test/build, migration+seed+DB integration, Playwright E2E SSO/reset, API image build). Local Docker engine remains unavailable for local Compose/PostGIS runs.

Tasks:

1. Identity schema migration: applications, users, roles, permissions, role permissions, assignments, sessions, user tokens.
2. Seed the seven applications, permission catalog, system roles, and role-permission mappings.
3. Implement Argon2id password hashing, login, lockout, and generic errors.
4. Implement CSRF endpoint and validation; CORS allowlist; secure cookie configuration.
5. Implement access JWT issuance/validation and session lookup with cache.
6. Implement refresh rotation, reuse detection, idle/absolute expiry, logout, logout-all, session listing/revocation.
7. Implement password reset, invitation, forced password change, and admin unlock.
8. Implement authorization guards, permission decorators, scope resolution, and list-query scope helpers.
9. Implement `authz_version` bumping and cache invalidation.
10. Implement audit logging for auth/authz events.
11. Implement `/auth/me` with accessible applications and effective permissions.
12. Implement `@prswssp/auth` session helpers, middleware helper, `SessionProvider`, `Can`, and login redirect handling.
13. Add the central login page to the admin portal and connect at least two other apps.
14. Add unit, integration, and authorization-matrix tests.
15. Update docs and OpenAPI artifact.

Progress (2026-12-07):

- Done in code: identity and audit Prisma schema plus migration; application,
  permission, and system-role seeds; Argon2id passwords with policy and lockout;
  CSRF endpoint and guard; CORS allowlist; secure cookie configuration; access
  JWT with permission and scope guards; refresh rotation and reuse detection;
  logout, logout-all, and session listing/revocation; password reset and forced
  change endpoints; audit logging; `/auth/me`; `@prswssp/auth` server, client,
  React, and proxy helpers; central login, forced password-change, forgot-password,
  and reset-password pages in the admin portal; all seven applications connected
  to central login; bootstrap administrator CLI; unit tests for password, crypto,
  rate limiting, scope authorization, CSRF, permission guards, and password
  reset client calls.
- Migrated the front-end session gate from the deprecated Next.js `middleware`
  convention to `proxy.ts` in every application.
- Added a committed OpenAPI artifact at `apps/api/openapi.json`, a generator that
  builds it from the same metadata as the served Swagger UI, and a CI check that
  fails when the artifact drifts from the implementation.
- Verified on this machine: lint, TypeScript typecheck, API unit tests (10 suites,
  77 tests), auth package tests (3 suites, 18 tests), the full monorepo build,
  and `openapi:check`. The built admin portal returned 200 for `/login`,
  `/forgot-password`, and `/reset-password`, and redirected an anonymous `/` to
  the central login page.
- Verified the password reset flow in a browser against a local API and
  PostgreSQL instance: the forgot form returned the generic result, an invalid
  reset token produced the expected error, a valid token reset the password, and
  the new password signed in to the admin portal with all seven applications
  listed. The same run exercised the server-side reset-token exposure flag; no
  token or credential is recorded in this repository.
- Verified in CI: the `Migration and seed check` job applies the migration,
  verifies migration status, seeds twice to prove idempotency, and runs the
  DB-backed auth integration tests against the `postgis/postgis:16-3.4` service.
  All three CI jobs passed on commit `43340ad`; an earlier run failed because
  `db:seed` assumed a generated Prisma client, which the seed and bootstrap
  scripts now generate themselves.
- Added DB-backed Supertest integration tests for the Phase 2 identity flow
  (`apps/api/test/integration/auth.integration.spec.ts`): CSRF enforcement,
  login + `/auth/me`, permission/application visibility, refresh rotation and
  reuse detection, password reset revocation, and forced password change. They
  are gated by `RUN_DB_TESTS=true` and run in CI. Verified locally on 2026-12-09
  against a local PostgreSQL 18 instance (6 passed). Docker/PostGIS was still not
  available locally.
- Added Playwright browser E2E coverage in `packages/e2e` (central login,
  invalid-credential handling, sign-out, password reset flow, and cross-app SSO
  across all seven applications). The CI workflow includes an `E2E (Playwright)`
  job that runs against PostGIS 16, the built API, and all seven built Next.js
  apps. Verified in CI on commit `3979b84` (run 48276248292): all four CI jobs
  passed, including E2E. Local Docker engine remains unavailable, so local
  Compose E2E was not run.
- Not yet implemented: invitation emails, admin unlock/activation workflows,
  `authz_version` cache eviction integration tests, and database-backed
  authorization-matrix tests. Phase 2 task 7 names admin unlock, while Phase 3
  task 2 assigns the administration user workflows; the identity-side
  `invalidateAuthorization` hook exists, but the admin API and UI are deferred
  until that ownership conflict is resolved.

Exit criteria:

- Login once on the admin portal; access admin, water, and village apps without re-login (staging/local domain simulation).
- Refresh works transparently; reused refresh token revokes the family.
- CSRF and CORS negative tests pass.
- Deactivation and role changes take effect within the documented cache window and via explicit invalidation.
- Audit entries exist for login, logout, failure, reset, and assignment changes.
- No tokens in browser storage; cookies have the documented attributes.
- All checks pass.

Risks:

- Cookie domain behavior differs across browsers; test Chrome/Edge/Firefox and document.
- Clock skew and token expiry; use server time and a small leeway.
- Scope cache correctness; extensive tests required.

### Phase 2 acceptance record

- Acceptance decision: approved by user on 2026-12-09.
- Evidence: CI run 48276248292 for commit 3979b84 passed (Lint/typecheck/test/build, Migration and seed check including DB-backed auth integration tests, E2E Playwright SSO/reset, Build API image).
- Local limitation: Docker engine unavailable locally; local Compose/PostGIS E2E not executed on this machine.
- Deferred follow-ups (not Phase 2 blockers unless re-scoped): invitation emails, admin unlock/activation ownership decision, authz_version cache eviction integration tests, DB-backed authorization-matrix tests, and the Phase 3 start gate (explicit approval + unlock ownership decision).

## 6. Phase 3 - Central administration

**Status:** in progress (2026-12-10 slice; not accepted).

**Implemented (CI pending):**
- API: dashboard summary; users list/detail/create/update/activate/deactivate/reset-password (no unlock); roles create/list/detail/update + permission replace; permission catalog; applications list/create/update; user role assignments create/remove (GLOBAL/ADMINISTRATIVE_UNIT validated; SCHEME deferred); effective-access; admin hierarchy CRUD with cycle-safe move; system settings list/get/upsert; audit log list/detail. Server-side RBAC + audit on mutations.
- DB: migration `20261209000000_phase3_admin` adds `admin.administrative_units` and `admin.system_settings`.
- UI: admin-portal pages (dashboard/users/roles/permissions/applications/admin-units/settings/audit-logs) with permission-aware nav and basic workflows.
- OpenAPI regenerated (`apps/api/openapi.json`).

**Remaining:** richer role/permission editor + scope picker UX; dedicated tests for hierarchy/assignment/audit flows; CI DB/E2E verification; Phase 3 acceptance.

**Exit criteria:** scoped user provisioned end-to-end through UI; authorization matrix tests pass for representative roles/scopes.

## 7. Phase 4 — Village and community management

**Goal:** canonical geography, villages, households, community organizations, and beneficiaries.

Tasks:

1. Migrations and seeds for administrative units (approved source), villages, households, community organizations, participations, beneficiaries, enrollments.
2. Village CRUD with code uniqueness, scope enforcement, and soft delete rules.
3. Household registration with PII encryption/keyed hash, masking, and audited reveal.
4. Community organization and participation workflows.
5. Beneficiary registration, deduplication, enrollment, and PII reveal permission.
6. Village coverage endpoint aggregating water/sanitation/beneficiary data (initially zero-safe).
7. Village app UI: list, filters, detail tabs, forms, import-template download.
8. Export village/household lists with scope filtering.
9. Tests for scope filtering, duplicate codes/CNIC hash, PII masking, and reveal audit.

Exit criteria:

- Villages are canonical and referenced by ID; no duplicate village records per app.
- A district-scoped user sees only their district's villages and households.
- PII is encrypted at rest and masked in default responses/logs.
- CSV export respects scope and permissions.
- All checks pass.

## 8. Phase 5 — Water supply

**Goal:** complete water supply scheme and asset management.

Tasks:

1. Migrations for water tables; 1:1 detail against canonical schemes.
2. Water scheme create/update/commission workflow and status history integration.
3. Sources, pumping stations, tanks, networks, pipeline segments, connections, assets.
4. Maintenance scheduling/completion and cost capture.
5. Inspections with evidence attachments and approval.
6. Water dashboard summary and scheme detail tabs.
7. Water app UI with scope-aware lists, forms, detail pages, and map placeholders.
8. Exports for registers and inspections.
9. Tests for 1:1 scheme linkage, scope, maintenance transitions, and inspection approval.

Exit criteria:

- Every water record is reachable from a canonical scheme.
- Commissioning requires valid state and permission.
- Maintenance and inspection workflows enforce transitions and audit.
- Assets/connections cannot be created for an inaccessible scheme.
- All checks pass.

## 9. Phase 6 — Sanitation

**Goal:** complete sanitation infrastructure and coverage management.

Tasks:

1. Migrations for sanitation tables.
2. Sanitation scheme create/update/commission.
3. Sewer networks/segments, treatment plants, drainage networks/segments, assets.
4. Maintenance and inspection workflows.
5. Service coverage capture by scheme/village.
6. Sanitation dashboard and scheme detail tabs.
7. Sanitation app UI and exports.
8. Tests mirroring water plus coverage uniqueness.

Exit criteria:

- Sewer/drainage segments and treatment plants are linked to canonical schemes.
- Coverage is unique per scheme/village/date and scope-filtered.
- Inspection approval and maintenance transitions are audited.
- All checks pass.

## 10. Phase 7 — Project monitoring

**Goal:** milestones, progress, inspections, KPIs, reports, and dashboards.

Tasks:

1. Migrations for milestones, progress updates, field inspections, KPIs, KPI values, reports.
2. Milestone CRUD with weights, dates, and progress calculation.
3. Progress updates and delayed-item detection.
4. Field inspections with coordinates and attachments; approval workflow.
5. KPI definitions/values and project/scheme targets.
6. Report draft/submit/approve/publish workflow.
7. Monitoring dashboards and delayed-project views.
8. CSV/XLSX exports for approved reports.
9. Cross-domain scheme progress integration via public services/events.
10. Tests for progress math, delay thresholds, report transitions, and scope.

Exit criteria:

- Milestone progress rolls up consistently; weights validate to 100% where required.
- Delayed items are computed by documented thresholds.
- Published reports are immutable except through a new revision.
- Evidence is retrievable through signed URLs with permission checks.
- All checks pass.

## 11. Phase 8 — Finance and procurement

**Goal:** budgets, allocations, expenditures, plans, tenders, contractors, contracts, and utilization.

Tasks:

1. Migrations for finance, procurement, and contractor tables.
2. Funding sources and budgets with approval workflow.
3. Scheme allocations and revisions with audit.
4. Commitments from contract awards and expenditure recording/approval.
5. Available-balance checks and authorized exception handling.
6. Procurement plans, packages, tenders, bids, award, contracts, variations.
7. Contractor registry and performance reviews.
8. Segregation-of-duties checks for approval/award actions.
9. Finance/procurement dashboards, utilization, and pipeline reports.
10. Idempotency for critical mutations; reconciliation report for contract references.
11. Tests for money math, over-allocation, approval separation, idempotency, and award events.

Exit criteria:

- Budget utilization reconciles allocation, commitments, and expenditures.
- Over-expenditure is blocked unless an authorized, audited exception exists.
- Tender award creates exactly one contract/commitment under retries.
- Contract variations update totals under concurrency control.
- All checks pass.

## 12. Phase 9 — GIS

**Goal:** map canonical infrastructure and village data with spatial filters and reports.

Tasks:

1. Enable PostGIS and add geometry columns/indexes via additive migrations.
2. Backfill geometry from coordinates where reliable; flag missing/invalid coordinates.
3. Layer catalog seed and layer query services with allowlisted fields.
4. GeoJSON endpoints with bbox, administrative scope, status, and scheme filters.
5. Village boundary import/validation (if authoritative data is approved).
6. GIS app with MapLibre, layer control, legend, popups, filters, and saved views.
7. Spatial statistics and geographic export.
8. Performance testing for feature queries; decide on vector tiles.
9. Tests for scope leaks, invalid geometry, bbox filters, and permission checks.

Exit criteria:

- Users see only permitted features in map and popups.
- Point/line/polygon layers render; filters and saved views work.
- Spatial queries are indexed and meet the agreed latency target.
- Geometry provenance is recorded and invalid data is not silently displayed.
- All checks pass.

## 13. Phase 10 — Cross-application integration

**Goal:** coherent navigation, notifications, search, and reporting across apps.

Tasks:

1. Shared app shell: app switcher, profile, logout, notifications.
2. Cross-app deep links and canonical identifier display.
3. Notification center, preferences, and outbox-driven delivery.
4. Permission-filtered global search for villages, schemes, and key records.
5. Unified report entry points and export conventions.
6. Consistent permission checks and session refresh behavior across apps.
7. Cross-app E2E tests: login, switch apps, deep link, notification, search.
8. Update docs and navigation configuration.

Exit criteria:

- Login once and switch among all permitted apps.
- No cross-app link exposes an inaccessible record.
- Global search returns only permitted results and respects scope.
- Notifications are delivered once and survive outbox retries.
- All checks pass.

## 14. Phase 11 — Testing and security hardening

**Goal:** prove correctness, authorization, and resilience.

Tasks:

1. Raise unit/integration coverage for auth, authorization, finance, procurement, and workflows.
2. Complete authorization matrix tests for every role and scope type.
3. Add Playwright E2E for each application's critical path and cross-app SSO.
4. API contract tests and OpenAPI diff gate.
5. Performance tests (k6 or equivalent) for login, lists, dashboards, GIS, and exports.
6. Security review:
   - OWASP ASVS Level 2 checklist;
   - dependency/container scans;
   - ZAP baseline against staging;
   - file upload and PII handling review;
   - rate-limit and lockout verification.
7. Fix findings; document accepted risks.
8. Accessibility checks (axe) for core workflows.
9. Backup restore drill and migration rehearsal.

Exit criteria:

- No open critical/high security findings.
- Authorization matrix green.
- Critical E2E paths green in staging.
- Performance targets met or deviations accepted.
- Restore drill successful and recorded.
- All checks pass.

## 15. Phase 12 — Production readiness

**Goal:** deploy and operate safely.

Tasks:

1. Production images, immutable tags, and image scanning.
2. Production compose/manifests, reverse proxy, TLS, and security headers.
3. Secret management and environment validation on every host.
4. Migration job, backup job, and PITR configuration.
5. Monitoring dashboards, alerts, log retention, and error tracking.
6. Health checks, smoke tests, and deployment verification script.
7. Runbooks: auth incident, rollback, restore, certificate renewal, key rotation.
8. Production smoke test and UAT sign-off.
9. Documentation finalization and handover.

Exit criteria:

- Production readiness checklist in `docs/deployment.md` complete.
- Backups and restore verified.
- Monitoring/alerts active.
- Security and UAT sign-off recorded.
- Rollback rehearsed.
- Known limitations accepted.

## 16. Cross-phase workstreams

| Workstream | Activities |
|---|---|
| Security | Threat model updates, dependency scanning, authz tests, PII review, secret rotation |
| Documentation | Keep docs and OpenAPI synchronized each phase |
| Testing | Unit/integration with features, E2E incrementally, contract checks |
| DevOps | CI/CD improvements, backup drills, observability, environment parity |
| Data quality | Codes, hierarchy source, duplicate detection, coordinate validation |
| UX | Consistent states, accessibility, field usability, review with business users |

## 17. Traceability summary

| Requirement area | Phases |
|---|---|
| Identity, RBAC, audit | 2, 11 |
| Administration | 3 |
| Villages, households, beneficiaries | 4 |
| Water supply | 5 |
| Sanitation | 6 |
| Monitoring and reporting | 7 |
| Finance and procurement | 8 |
| GIS | 9 |
| Cross-app integration | 10 |
| Security/performance | 11 |
| Production | 12 |

## 18. Key risks

| Risk | Mitigation |
|---|---|
| Unclear canonical geography/village codes | Approve source and data owner before Phase 4 |
| PII/key management delay | Decide encryption approach before Phase 4 |
| Finance workflow ambiguity | Business-owner workshops before Phase 8 |
| GIS data licensing/quality | Start data assessment during Phase 4, not Phase 9 |
| SSO domain constraints | Confirm deployment domains before Phase 2 |
| Scope creep from donor reporting | Report catalog and change control in Phase 7/8 |
| Performance of dashboards | Query budgets, indexes, materialized views, load tests |
| Approval bottlenecks | Phase gates with named approvers and review SLAs |

## 19. Approval gate

Phase 1 will not start until the repository owner approves:

1. The architecture and module boundaries.
2. The canonical `projects`/`schemes` ownership model.
3. The cookie-based SSO design and shared parent-domain requirement.
4. The database ownership and PII approach.
5. The phase plan and priorities.
6. Open decisions with proposed defaults in `docs/requirements.md` and `docs/authentication.md`.

Upon approval, Phase 1 begins with the monorepo foundation only.
