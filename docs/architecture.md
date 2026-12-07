# Architecture — PRSWSSP Enterprise MIS

**Status:** Phase 0 draft for approval
**Version:** 0.1
**Date:** 2026-12-04

## 1. Executive summary

The platform is a **modular monolith backend + seven independently deployable frontends**. A single NestJS API owns authentication, authorization, business rules, and persistence. PostgreSQL is the system of record, with domain-owned schemas and Prisma migrations. Each frontend is a Next.js App Router application with its own build, environment, and deployment target.

This shape is deliberate: the business domains are coupled through shared geography, schemes, and reporting, so microservices would add operational and consistency cost before the domain boundaries are proven. Domain modules and PostgreSQL schemas preserve extraction options later.

## 2. Repository assessment

The workspace `C:\Users\Ali\Desktop\MIS` was inspected on 2026-12-04.

| Item | Finding |
|---|---|
| Existing application code | None |
| Existing documentation | None |
| Git repository | Not initialized |
| Node.js | v22.23.2 |
| pnpm | Installed (available on PATH) |
| Docker | 29.8.2 |
| Existing conventions to preserve | None |

This is a greenfield build. The proposed structure is adopted with the justified additions listed in section 5.

## 3. Architecture principles

1. **One identity, many applications.** The API is the identity provider and policy enforcement point.
2. **One canonical entity per concept.** A village, scheme, contractor, or user has one owning domain.
3. **Thin controllers, rich services.** Controllers adapt HTTP; services enforce rules and transactions.
4. **Database ownership.** A table is written by exactly one module. Cross-module reads use public services or reporting views.
5. **Deny by default.** Authentication, application access, permission, and resource scope are checked server-side.
6. **Contract-first integration.** OpenAPI and shared Zod schemas define the boundary; frontends never import backend internals.
7. **Boring, operable infrastructure.** Docker, PostgreSQL, object storage, CI/CD, logs, metrics, backups. No premature platform complexity.
8. **Phase-gated delivery.** No phase starts before the previous phase is approved and its checks pass.

## 4. System context

```mermaid
flowchart TB
  subgraph Users
    U[Authorized project staff and officials]
  end

  subgraph Frontends["Seven Next.js applications"]
    A[Admin Portal]
    W[Water Supply]
    S[Sanitation]
    V[Village Management]
    M[Project Monitoring]
    F[Finance and Procurement]
    G[GIS]
  end

  API[NestJS Modular Monolith<br/>/api/v1]
  DB[(PostgreSQL + PostGIS)]
  OBJ[(S3-compatible object storage)]
  MAIL[SMTP / email provider]
  OBS[Logs, metrics, error tracking]

  U --> A & W & S & V & M & F & G
  A & W & S & V & M & F & G -->|HTTPS, secure cookies| API
  API --> DB
  API --> OBJ
  API --> MAIL
  API --> OBS
  A & W & S & V & M & F & G --> OBS
```

### Runtime responsibilities

- **Frontends:** rendering, forms, tables, maps, client-side query caching, UX-level permission gating. No business authority.
- **API:** authentication, authorization, validation, workflows, transactions, audit, integrations, OpenAPI.
- **PostgreSQL:** canonical data, constraints, indexes, reporting views, spatial data.
- **Object storage:** private evidence attachments and generated exports.
- **SMTP:** account and workflow email.
- **Observability:** structured logs, metrics, traces, alerts.

## 5. Repository structure

```text
prswssp/
├── apps/
│   ├── admin-portal/
│   ├── water-supply/
│   ├── sanitation/
│   ├── village-management/
│   ├── project-monitoring/
│   ├── finance-procurement/
│   ├── gis/
│   └── api/
├── packages/
│   ├── ui/
│   ├── auth/
│   ├── api-client/
│   ├── shared-types/
│   ├── validation/
│   ├── utilities/
│   ├── config-eslint/
│   ├── config-typescript/
│   └── config-tailwind/
├── infrastructure/
│   ├── docker/
│   ├── database/
│   └── deployment/
├── docs/
├── .github/workflows/
├── turbo.json
├── pnpm-workspace.yaml
├── docker-compose.yml
└── README.md
```

### Justified additions to the requested structure

| Addition | Reason |
|---|---|
| `packages/config-tailwind` | One Tailwind preset shared by the UI package and all apps; avoids style drift and duplicated configuration. |
| `projects` backend module (`project` schema) | Canonical `Project` and `Scheme` registry. Water, sanitation, monitoring, finance, procurement, and GIS all reference the same scheme identity. Without a shared registry, domains would duplicate schemes or create circular dependencies. |
| `platform` schema | Technical cross-cutting tables (attachments, notifications, idempotency keys, outbox, code sequences) that are not owned by a business domain. |
| `reporting` schema | Read-only views and materialized views owned by the reporting module; never written by other modules. |
| `docs/authentication.md`, `docs/api-contracts.md`, `docs/deployment.md` | Required to make the Phase 0 architecture actionable and reviewable. |

## 6. Frontend architecture

### 6.1 Application shells

Each app is an independent Next.js App Router project with:

```text
apps/<app>/
├── src/
│   ├── app/                 # routes, layouts, loading/error boundaries
│   ├── features/            # feature modules (components, hooks, api)
│   ├── components/          # app-specific composition
│   ├── lib/                 # env, query client, navigation config
│   └── proxy.ts             # Next.js 16 session-cookie presence + redirect only
├── public/
├── Dockerfile
├── next.config.ts
├── package.json
└── tsconfig.json
```

- Server Components are the default.
- Client Components are used for forms, interactive tables, charts, maps, and TanStack Query hooks.
- Each app owns its navigation model and passes it to the shared `AppShell`.
- The admin portal additionally hosts the central login, logout, and application-switcher entry points.

### 6.2 Shared packages

| Package | Responsibility | Must not |
|---|---|---|
| `@prswssp/ui` | Presentational primitives, layouts, tables, dialogs, form controls, loading/error/empty states, pagination, filters. | Call APIs, read cookies, or encode business rules. |
| `@prswssp/auth` | Server session helpers, client session context, `Can` component, proxy helper, app-switcher data. | Implement login/password/token logic; that belongs to the API. |
| `@prswssp/api-client` | Typed fetch wrapper, error normalization, CSRF header handling, TanStack Query utilities, generated OpenAPI types. | Contain domain business logic or secrets. |
| `@prswssp/shared-types` | Enums, response envelopes, pagination types, shared contract interfaces. | Import app or backend-internal code. |
| `@prswssp/validation` | Zod schemas for cross-boundary forms and API payloads, grouped by domain with subpath exports. | Import Prisma types or server-only modules. |
| `@prswssp/utilities` | Dates, money formatting, codes, safe parsing, framework-agnostic helpers. | Depend on React, Next.js, or NestJS. |
| `@prswssp/config-*` | Shared TypeScript, ESLint, Tailwind configuration. | Contain runtime application logic. |

Dependency direction is one-way:

```text
apps/*  →  auth, api-client, ui, validation, shared-types, utilities, config-*
auth    →  api-client, shared-types
api-client → shared-types
validation → shared-types
ui      → utilities
```

No package imports an app. No shared package imports another app's feature code. `ui` stays presentational.

### 6.3 Data fetching

- TanStack Query owns client-side server state.
- The typed API client normalizes responses and errors, sends credentials, and attaches the CSRF header.
- Server Components forward the incoming cookie header to the API for session-aware rendering.
- On access-token expiry, the client performs a single-flight refresh and retries once.
- Mutations invalidate relevant query keys; no global cache duplication.

### 6.4 Rendering and authorization

- The Next.js 16 proxy checks only for the presence of the session cookie and redirects to central login. It does not validate signatures or permissions.
- Layouts call the API `/auth/me`; invalid sessions redirect to login with a validated `returnTo`.
- UI permission checks improve UX only. Every API call is authorized again.
- Permission-denied pages use a consistent state and never leak entity existence.

### 6.5 Cross-application navigation

- Shared header shows the current app, app switcher, notifications, profile, and logout.
- The app switcher is built from `/auth/me` accessible applications, not from hard-coded links.
- Cross-app deep links use canonical UUIDs and human-readable codes.
- Logout clears the shared parent-domain cookies, ending the session for all apps.

## 7. Backend architecture

### 7.1 Module catalog

| Module | Schema | Responsibility |
|---|---|---|
| `auth` | identity | Login, refresh, logout, sessions, password reset, CSRF, current identity. |
| `users` | identity | User lifecycle and profile administration. |
| `roles` | identity | Roles, role-permission mappings, assignments. |
| `permissions` | identity | Permission catalog and application mapping. |
| `administration` | admin | Administrative hierarchy, system settings, admin dashboard. |
| `projects` | project | Canonical projects, schemes, scheme villages, scheme status history. |
| `villages` | village | Villages, households, community organizations, participation. |
| `beneficiaries` | beneficiary | Beneficiaries and scheme enrollments. |
| `water-supply` | water | Water schemes, sources, pumping, tanks, networks, connections, assets, maintenance, inspections. |
| `sanitation` | sanitation | Sanitation schemes, sewerage, treatment, drainage, assets, maintenance, inspections, coverage. |
| `monitoring` | monitoring | Milestones, progress, field inspections, KPIs, progress reports. |
| `finance` | finance | Funding sources, budgets, allocations, commitments, expenditures. |
| `procurement` | procurement | Plans, packages, tenders, bids, contracts, variations. |
| `contractors` | contractor | Contractor registry and performance reviews. |
| `gis` | gis | Layer catalog, spatial queries, saved views, geographic summaries. |
| `reporting` | reporting | Report catalog, read-only views, exports. |
| `notifications` | platform | In-app notifications, preferences, email dispatch. |
| `audit-logs` | audit | Append-only audit trail and search. |

Infrastructure code (not business modules): `common` (guards, interceptors, filters, pagination, decorators), `config`, `prisma`, `storage`, `health`, `outbox`.

### 7.2 Module internals

```text
modules/<domain>/
├── <domain>.module.ts
├── controllers/
├── services/
├── repositories/
├── dto/
├── policies/
├── events/
├── domain/            # domain types and invariants
└── __tests__/
```

- Controllers: HTTP mapping, validation pipe, permission decorators.
- Services: use cases, transactions, domain invariants, audit calls.
- Repositories: Prisma access for the module's own tables.
- Policies: resource-scope decisions that are too rich for a guard.
- Events: in-process domain events and handlers.
- DTOs: Zod-backed request/response contracts.

### 7.3 Dependency direction

```mermaid
flowchart LR
  identity[Identity: auth/users/roles/permissions]
  admin[Administration]
  village[Villages]
  project[Projects and Schemes]
  water[Water Supply]
  sanitation[Sanitation]
  beneficiary[Beneficiaries]
  monitoring[Monitoring]
  finance[Finance]
  contractor[Contractors]
  procurement[Procurement]
  gis[GIS]
  reporting[Reporting]
  audit[Audit]
  notify[Notifications]

  identity --> admin
  admin --> village
  village --> project
  project --> water
  project --> sanitation
  village --> beneficiary
  project --> monitoring
  project --> finance
  project --> procurement
  contractor --> procurement
  finance --> procurement
  village --> gis
  project --> gis
  water --> gis
  sanitation --> gis
  monitoring --> gis
  identity --> notify
  identity --> audit
  water --> reporting
  sanitation --> reporting
  monitoring --> reporting
  finance --> reporting
  procurement --> reporting
  village --> reporting
  gis --> reporting
```

Solid arrows mean "may call the public service of". Reporting reads all domains through read-only views, not domain services. Audit and notifications are side-effect sinks; domains publish events rather than depending on them where practical.

### 7.4 Cross-module rules

- A module may not import another module's repository or Prisma models.
- A module may not write another module's tables.
- Cross-domain reads use a public query service or a reporting view.
- Cross-domain side effects use events. Critical financial/procurement events use the transactional outbox.
- No circular module dependencies. If a cycle appears, invert the dependency with a port or move the shared concept to its owner.
- Shared code is limited to `common`; it must not become a domain logic layer.

### 7.5 Request pipeline

1. Reverse proxy / TLS.
2. Request ID and structured logging interceptor.
3. Helmet, CORS, compression, body limits.
4. Cookie parsing and JWT authentication guard.
5. Application-access guard.
6. Permission guard.
7. Zod validation pipe.
8. Controller → service → repository/Prisma.
9. Resource-scope authorization inside the service.
10. Audit and domain events.
11. Standard response/error mapping.

## 8. Identity and authorization summary

Full design: `docs/authentication.md`.

- API-issued access JWT in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie (15 minutes).
- Opaque refresh token in a restricted-path cookie (7-day idle, 30-day absolute), rotated on every refresh, hashed at rest, reuse detection.
- CSRF double-submit token plus Origin/Referer validation for state-changing requests.
- Central login page hosted by the admin portal; all apps share the parent-domain cookies.
- RBAC with permissions named `<application>.<resource>.<action>`.
- Role assignments carry a scope: global, administrative unit (including descendants), or scheme.
- The API resolves effective permissions and checks resource scope; list queries apply scope filters in SQL.
- A versioned authorization cache makes deactivation and role changes take effect promptly.
- Access tokens contain identity and session references only, not the full permission list.

Deployment constraint: cookie SSO requires applications on a shared parent domain. If that is impossible, the approved fallback is a central auth gateway/BFF on a common origin; that is not part of Phase 1.

## 9. Data architecture summary

Full design: `docs/database-design.md`.

- One PostgreSQL database, many domain-owned schemas.
- Canonical entities: `User`, `AdministrativeUnit`, `Village`, `Scheme`, `Contractor`.
- Water and sanitation schemes are 1:1 detail records against the canonical `Scheme`.
- GIS geometry lives with the owning domain entity; GIS module provides query and layer services.
- Reporting uses a read-only database role and views/materialized views.
- Migrations are Prisma Migrate; production uses expand/migrate/contract.
- Soft delete only for master/config data; audit and ledgers are append-only.
- PII is encrypted at the application layer with keyed hashes for deduplication.

## 10. API and integration architecture

Full conventions and endpoint catalog: `docs/api-contracts.md`.

- REST, base path `/api/v1`, JSON, UTC ISO-8601 timestamps.
- Standard success/error envelopes, stable error codes, request IDs.
- Pagination on every collection, maximum page size 100.
- OpenAPI generated from NestJS; committed artifact; generated TypeScript types for `api-client`.
- Shared Zod contract schemas in `@prswssp/validation`; backend uses them through Zod-backed DTOs.
- Explicit workflow endpoints for approvals, awards, commissioning, and publishing.
- `Idempotency-Key` for financial and procurement mutations.
- No webhooks or public API in the initial scope.

## 11. GIS architecture

- PostGIS extension is enabled in Phase 1 infrastructure but spatial columns and indexes are introduced in Phase 9, with additive migrations.
- Coordinates are stored as `numeric(9,6)` latitude/longitude in early phases for map display and validation.
- Phase 9 adds `geography(Point,4326)` / `geometry(LineString|Polygon,4326)` columns owned by the relevant domain tables, with GiST indexes.
- Area and length calculations use EPSG:32643 (UTM zone 43N); storage/display use EPSG:4326.
- Initial layer delivery uses permission-filtered GeoJSON endpoints with bounding-box and attribute filters.
- If feature volume or tile latency requires it, add `ST_AsMVT` vector tiles behind the API or a tile service. Decision deferred with a measured threshold.
- The GIS module owns layer metadata and saved views, not the canonical geometry.
- Authoritative village boundaries are loaded only after licensing and quality approval.

## 12. Reporting architecture

- `reporting` schema contains read-only views and materialized views.
- The API uses a separate read-only database connection for report queries.
- Reports are parameterized; no dynamic SQL from user input.
- CSV is streamed; XLSX uses a server-side workbook library; PDF is added only for approved report templates.
- Long exports run asynchronously with a job record and downloadable signed URL.
- Dashboards use indexed views; materialized views are refreshed on a schedule and expose freshness metadata.

## 13. Files, notifications, and audit

- Attachments: private S3-compatible storage (MinIO locally), metadata in `platform.attachments`, short-lived signed URLs, MIME/size validation, optional malware scanning.
- Notifications: in-app first, email for account/critical workflow events; transactional outbox prevents lost side effects.
- Audit: append-only `audit.audit_logs`; authentication/admin events and domain mutations are recorded; secrets and full PII are never written.

## 14. Observability and operations

- Structured JSON logs with request ID, route, status, latency, and safe actor ID.
- Health: `/health/live` and `/health/ready` (database and critical dependency checks).
- Metrics: request rate/errors/latency, DB pool, outbox lag, job failures.
- Error tracking for API and web apps with release/version tags.
- Backups: automated PostgreSQL backups plus PITR; quarterly restore drill.
- Deployment topology and runbooks: `docs/deployment.md`.

## 15. Architecture decision records

| ADR | Decision | Rationale |
|---|---|---|
| ADR-001 | Modular monolith, not microservices | Shared geography/scheme data and transactional workflows dominate; microservices add cost before boundaries are proven. |
| ADR-002 | Seven independent Next.js frontends | Required independent ownership, build, and deployment; shared packages prevent duplication. |
| ADR-003 | API is the identity provider | Centralizes authentication and policy; avoids seven login implementations. |
| ADR-004 | Cookie-based sessions with CSRF protection | Prevents token exposure to browser JS; supports SSO across subdomains. |
| ADR-005 | RBAC plus hierarchical/scheme scopes | Matches government administrative reality and scheme-level responsibility. |
| ADR-006 | Canonical `projects` module | One scheme identity across water, sanitation, monitoring, finance, procurement, and GIS; avoids circular ownership. |
| ADR-007 | PostgreSQL schema per business domain | Makes ownership explicit and enables a read-only reporting role and future extraction. |
| ADR-008 | Prisma Migrate with SQL escape hatches | Productive ORM with controlled migrations; raw SQL for PostGIS and reporting views. |
| ADR-009 | Shared Zod contracts + OpenAPI-generated types | Single validated contract for forms and API; client types generated from the public surface. |
| ADR-010 | Read-only reporting role and views | Prevents reporting from mutating domain data and protects transactional tables. |
| ADR-011 | S3-compatible object storage | Durable, private evidence storage without database blobs. |
| ADR-012 | No Redis in the initial stack | PostgreSQL-backed sessions and a versioned in-memory cache suffice; add Redis only when multi-instance rate limiting or cache requirements justify it. |
| ADR-013 | In-process events + transactional outbox for critical events | Keeps the monolith simple while preventing lost financial/procurement side effects. |
| ADR-014 | Central login UI in the admin portal | One login experience; the API remains the identity source of truth. A dedicated auth app can be extracted later. |
| ADR-015 | MapLibre, TanStack Table, Recharts | Open, vendor-neutral GIS and data-display libraries that fit the shadcn/Tailwind stack. |
| ADR-016 | Next.js 16 `proxy.ts` for session redirects | Next.js deprecated `middleware.ts`; the proxy convention keeps the cheap cookie-presence gate explicit and separate from API authorization. |

## 16. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Domain ownership erosion | Duplicate entities, inconsistent reporting | Schema ownership matrix, code review, dependency checks, no cross-module writes |
| Auth misconfiguration across domains | Session leakage or broken SSO | Shared parent domain, strict cookie/CORS/CSRF tests, staging verification |
| PII exposure | Legal and reputational harm | Field encryption, masking, least privilege, audit, no PII in logs |
| Finance/procurement control gaps | Audit findings, fraud risk | Segregation of duties, idempotency, immutable ledger entries, approval audit |
| GIS data quality | Misleading maps | Authoritative source validation, provenance fields, quality checks before publication |
| Reporting performance | Slow dashboards | Indexed views, materialized views, pagination, query budgets |
| Scope creep | Delayed delivery | Phase gates, explicit out-of-scope list, change control |
| Deployment coupling | Fragile releases | Independent images, backward-compatible migrations, health checks |

## 17. Decisions required before Phase 1

1. Confirm the shared parent-domain deployment model for SSO.
2. Confirm the initial hosting target and managed PostgreSQL availability.
3. Confirm local identity first (versus government SSO in Phase 2).
4. Confirm PII encryption/key-management approach.
5. Confirm audit retention and financial record retention.
6. Confirm the authoritative administrative hierarchy and village code source.

Defaults and impact are listed in `docs/requirements.md` and `docs/authentication.md`.
