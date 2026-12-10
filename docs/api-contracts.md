# API Contracts — PRSWSSP Enterprise MIS

**Status:** Phase 2 identity platform implemented
**Base path:** `/api/v1`
**Date:** 2026-12-07

## 1. Conventions

- REST over HTTPS; JSON request/response bodies (`application/json`).
- Authentication via secure cookies. Browser clients send credentials; no bearer tokens in browser storage.
- State-changing requests require `X-CSRF-Token`.
- Timestamps are UTC ISO-8601 (`2026-12-04T10:15:30.000Z`). Dates use `YYYY-MM-DD`.
- IDs are UUID strings. Human-readable codes are separate fields.
- Money is a decimal string with a currency code, for example `{ "amount": "1250000.00", "currency": "PKR" }`. Do not send floating-point money.
- Enums are uppercase strings from `@prswssp/shared-types`.
- Unknown request fields are rejected.
- Collection endpoints are paginated and scope-filtered server-side.
- API versioning is URI-based. Breaking changes require a new major version.

## 2. Standard response envelope

Success:

```json
{
  "data": {},
  "meta": {
    "requestId": "01J...",
    "timestamp": "2026-12-04T10:15:30.000Z"
  }
}
```

Paginated:

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 123,
    "totalPages": 7,
    "requestId": "01J...",
    "timestamp": "2026-12-04T10:15:30.000Z"
  }
}
```

Error:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "path": "name", "message": "Required" }
    ],
    "requestId": "01J..."
  }
}
```

Rules:

- `2xx` never contains an `error` key.
- `4xx/5xx` never contains a `data` key.
- Error `message` is safe for display. `details` may contain field errors but never stack traces or SQL.
- `requestId` is always present and matches the `X-Request-Id` response header.

## 3. Pagination, filtering, sorting

Query parameters:

| Parameter | Meaning |
|---|---|
| `page` | 1-based page number, default 1 |
| `pageSize` | Default 20, maximum 100 |
| `sort` | Comma-separated fields; `-` prefix for descending, e.g. `-createdAt,name` |
| `q` | Optional text search where supported |
| `includeDeleted` | Admin-only where supported; default false |

Domain filters are explicit and documented per endpoint, for example `districtId`, `status`, `schemeId`, `from`, `to`.

Invalid sort fields return `400 INVALID_SORT_FIELD`. Unbounded queries are rejected. Cursor pagination may be added for audit logs/notifications without breaking the envelope.

## 4. Error codes

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid payload/query |
| 400 | `INVALID_SORT_FIELD` | Unsupported sort |
| 401 | `AUTHENTICATION_REQUIRED` | No valid session |
| 401 | `TOKEN_EXPIRED` | Access token expired; refresh |
| 401 | `TOKEN_STALE` | Authorization version changed; refresh |
| 401 | `INVALID_CREDENTIALS` | Login failed |
| 403 | `CSRF_TOKEN_INVALID` | Missing/mismatched CSRF |
| 403 | `APPLICATION_ACCESS_DENIED` | No access to this application |
| 403 | `PERMISSION_DENIED` | Missing permission |
| 403 | `ACCOUNT_LOCKED` | Account locked |
| 403 | `ACCOUNT_INACTIVE` | Account not active |
| 404 | `RESOURCE_NOT_FOUND` | Missing or intentionally hidden |
| 409 | `CONFLICT` | Duplicate code, stale version, invalid state |
| 409 | `IDEMPOTENCY_CONFLICT` | Same key, different request |
| 422 | `BUSINESS_RULE_VIOLATION` | Domain rule failed |
| 429 | `RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected failure |
| 503 | `SERVICE_UNAVAILABLE` | Dependency unavailable |

## 5. Authentication endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/auth/csrf` | Public | Issue CSRF token/cookie |
| POST | `/auth/login` | Public + CSRF | Authenticate and create session |
| POST | `/auth/refresh` | Refresh cookie + CSRF | Rotate refresh token, issue access token |
| POST | `/auth/logout` | Authenticated + CSRF | Revoke current session, clear cookies |
| POST | `/auth/logout-all` | Authenticated + CSRF | Revoke all user sessions |
| GET | `/auth/me` | Authenticated | Current user, permissions, accessible apps |
| GET | `/auth/sessions` | Authenticated | List active sessions |
| DELETE | `/auth/sessions/:sessionId` | Authenticated | Revoke one session |
| POST | `/auth/forgot-password` | Public + CSRF | Request reset email |
| POST | `/auth/reset-password` | Public + CSRF | Complete reset |
| POST | `/auth/change-password` | Authenticated + CSRF | Change own password |

`GET /auth/me` response shape:

```json
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.gov.pk",
      "firstName": "Ayesha",
      "lastName": "Khan",
      "status": "ACTIVE",
      "mustChangePassword": false
    },
    "applications": [
      { "key": "water", "name": "Water Supply", "baseUrl": "https://water.example.gov.pk" }
    ],
    "permissions": ["app.water.access", "water.scheme.read"],
    "assignments": [
      {
        "roleKey": "COMPONENT_MANAGER_WATER",
        "scopeType": "ADMINISTRATIVE_UNIT",
        "scopeId": "uuid",
        "scopeName": "District A"
      }
    ]
  }
}
```

The response is intentionally sufficient for UI gating but is not a security decision source.

## 6. Administration endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/admin/dashboard/summary` | `admin.dashboard.read` | Global admin metrics |
| GET | `/admin/users` | `admin.user.read` | List users |
| POST | `/admin/users` | `admin.user.manage` | Invite/create user |
| GET | `/admin/users/:id` | `admin.user.read` | User detail |
| PATCH | `/admin/users/:id` | `admin.user.manage` | Update profile/status |
| POST | `/admin/users/:id/activate` | `admin.user.manage` | Activate |
| POST | `/admin/users/:id/deactivate` | `admin.user.manage` | Deactivate and revoke sessions |
| POST | `/admin/users/:id/unlock` | `admin.user.manage` | Unlock account |
| POST | `/admin/users/:id/reset-password` | `admin.user.manage` | Trigger reset |
| GET | `/admin/roles` | `admin.role.read` | List roles |
| POST | `/admin/roles` | `admin.role.manage` | Create role |
| PATCH | `/admin/roles/:id` | `admin.role.manage` | Update role |
| PUT | `/admin/roles/:id/permissions` | `admin.role.manage` | Replace role permissions |
| DELETE | `/admin/roles/:id` | `admin.role.manage` | Delete non-system role |
| GET | `/admin/permissions` | `admin.permission.read` | Permission catalog |
| GET | `/admin/applications` | `admin.application.read` | Applications |
| PATCH | `/admin/applications/:id` | `admin.application.manage` | Metadata/active status |
| GET | `/admin/administrative-units` | `admin.hierarchy.read` | Hierarchy |
| POST | `/admin/administrative-units` | `admin.hierarchy.manage` | Create unit |
| PATCH | `/admin/administrative-units/:id` | `admin.hierarchy.manage` | Update unit |
| POST | `/admin/administrative-units/:id/move` | `admin.hierarchy.manage` | Cycle-safe move |
| DELETE | `/admin/administrative-units/:id` | `admin.hierarchy.manage` | Deactivate/delete if unused |
| GET | `/admin/settings` | `admin.setting.read` | Settings |
| PUT | `/admin/settings/:key` | `admin.setting.manage` | Update setting |
| GET | `/admin/audit-logs` | `admin.audit.read` | Search audit |
| GET | `/admin/audit-logs/:id` | `admin.audit.read` | Audit detail |

Role assignment endpoints are nested under users or exposed explicitly:

- `POST /admin/users/:id/role-assignments`
- `PATCH /admin/users/:id/role-assignments/:assignmentId`
- `DELETE /admin/users/:id/role-assignments/:assignmentId`

## 7. Village and beneficiary endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/villages` | `village.village.read` | Scoped list |
| POST | `/villages` | `village.village.manage` | Create |
| GET | `/villages/:id` | `village.village.read` | Detail |
| PATCH | `/villages/:id` | `village.village.manage` | Update |
| DELETE | `/villages/:id` | `village.village.manage` | Soft delete if unused |
| GET | `/villages/:id/households` | `village.household.read` | Households |
| POST | `/villages/:id/households` | `village.household.manage` | Register |
| PATCH | `/households/:id` | `village.household.manage` | Update |
| GET | `/community-organizations` | `village.community.read` | List |
| POST | `/community-organizations` | `village.community.manage` | Create |
| GET | `/community-participations` | `village.community.read` | List |
| POST | `/community-participations` | `village.community.manage` | Record |
| GET | `/villages/:id/coverage` | `village.coverage.read` | Water/sanitation/beneficiary coverage |
| GET | `/beneficiaries` | `beneficiary.beneficiary.read` | Scoped list, masked PII |
| POST | `/beneficiaries` | `beneficiary.beneficiary.manage` | Register |
| GET | `/beneficiaries/:id` | `beneficiary.beneficiary.read` | Detail |
| PATCH | `/beneficiaries/:id` | `beneficiary.beneficiary.manage` | Update |
| POST | `/beneficiaries/:id/reveal-cnic` | `beneficiary.pii.reveal` | Audited reveal |
| POST | `/beneficiaries/:id/enrollments` | `beneficiary.enrollment.manage` | Enroll in scheme |
| DELETE | `/beneficiary-enrollments/:id` | `beneficiary.enrollment.manage` | Remove enrollment |

## 8. Project and scheme endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/projects` | `project.project.read` | List |
| POST | `/projects` | `project.project.manage` | Create |
| GET | `/projects/:id` | `project.project.read` | Detail |
| PATCH | `/projects/:id` | `project.project.manage` | Update |
| GET | `/schemes` | `project.scheme.read` | Scoped list |
| POST | `/schemes` | `project.scheme.manage` | Create canonical scheme |
| GET | `/schemes/:id` | `project.scheme.read` | Detail + domain summary |
| PATCH | `/schemes/:id` | `project.scheme.manage` | Update |
| POST | `/schemes/:id/status-transitions` | `project.scheme.manage` | Explicit status transition |
| GET | `/schemes/:id/villages` | `project.scheme.read` | Served villages |
| POST | `/schemes/:id/villages` | `project.scheme.manage` | Link village |
| DELETE | `/schemes/:id/villages/:villageId` | `project.scheme.manage` | Unlink village |
| GET | `/schemes/:id/summary` | `project.scheme.read` | Cross-domain summary |

Status transitions use a body such as `{ "toStatus": "APPROVED", "reason": "..." }` and validate the allowed transition graph.

## 9. Water supply endpoints

All routes are scoped to accessible schemes.

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/water/schemes` | `water.scheme.read` / `water.scheme.manage` |
| GET/PATCH | `/water/schemes/:id` | `water.scheme.read` / `water.scheme.manage` |
| POST | `/water/schemes/:id/commission` | `water.scheme.manage` |
| GET/POST | `/water/sources` | `water.source.read` / `water.source.manage` |
| PATCH | `/water/sources/:id` | `water.source.manage` |
| GET/POST | `/water/pumping-stations` | `water.infrastructure.read` / `water.infrastructure.manage` |
| GET/POST | `/water/tanks` | `water.infrastructure.read` / `water.infrastructure.manage` |
| GET/POST | `/water/distribution-networks` | `water.infrastructure.read` / `water.infrastructure.manage` |
| GET/POST | `/water/pipeline-segments` | `water.infrastructure.read` / `water.infrastructure.manage` |
| GET/POST | `/water/service-connections` | `water.connection.read` / `water.connection.manage` |
| GET/POST | `/water/assets` | `water.asset.read` / `water.asset.manage` |
| PATCH | `/water/assets/:id` | `water.asset.manage` |
| GET/POST | `/water/maintenance-records` | `water.maintenance.read` / `water.maintenance.manage` |
| POST | `/water/maintenance-records/:id/complete` | `water.maintenance.manage` |
| GET/POST | `/water/inspections` | `water.inspection.read` / `water.inspection.manage` |
| POST | `/water/inspections/:id/approve` | `water.inspection.approve` |
| GET | `/water/dashboard/summary` | `water.dashboard.read` |

## 10. Sanitation endpoints

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/sanitation/schemes` | `sanitation.scheme.read` / `sanitation.scheme.manage` |
| GET/PATCH | `/sanitation/schemes/:id` | `sanitation.scheme.read` / `sanitation.scheme.manage` |
| POST | `/sanitation/schemes/:id/commission` | `sanitation.scheme.manage` |
| GET/POST | `/sanitation/sewer-networks` | `sanitation.infrastructure.read` / `sanitation.infrastructure.manage` |
| GET/POST | `/sanitation/sewer-segments` | `sanitation.infrastructure.read` / `sanitation.infrastructure.manage` |
| GET/POST | `/sanitation/treatment-plants` | `sanitation.infrastructure.read` / `sanitation.infrastructure.manage` |
| GET/POST | `/sanitation/drainage-networks` | `sanitation.infrastructure.read` / `sanitation.infrastructure.manage` |
| GET/POST | `/sanitation/drainage-segments` | `sanitation.infrastructure.read` / `sanitation.infrastructure.manage` |
| GET/POST | `/sanitation/assets` | `sanitation.asset.read` / `sanitation.asset.manage` |
| GET/POST | `/sanitation/maintenance-records` | `sanitation.maintenance.read` / `sanitation.maintenance.manage` |
| POST | `/sanitation/maintenance-records/:id/complete` | `sanitation.maintenance.manage` |
| GET/POST | `/sanitation/inspections` | `sanitation.inspection.read` / `sanitation.inspection.manage` |
| POST | `/sanitation/inspections/:id/approve` | `sanitation.inspection.approve` |
| GET/POST | `/sanitation/service-coverage` | `sanitation.coverage.read` / `sanitation.coverage.manage` |
| GET | `/sanitation/dashboard/summary` | `sanitation.dashboard.read` |

## 11. Monitoring endpoints

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/monitoring/milestones` | `monitoring.milestone.read` / `monitoring.milestone.manage` |
| PATCH | `/monitoring/milestones/:id` | `monitoring.milestone.manage` |
| GET/POST | `/monitoring/progress-updates` | `monitoring.progress.read` / `monitoring.progress.manage` |
| GET/POST | `/monitoring/inspections` | `monitoring.inspection.read` / `monitoring.inspection.manage` |
| POST | `/monitoring/inspections/:id/approve` | `monitoring.inspection.approve` |
| GET/POST | `/monitoring/kpis` | `monitoring.kpi.read` / `monitoring.kpi.manage` |
| GET/POST | `/monitoring/kpi-values` | `monitoring.kpi.read` / `monitoring.kpi.manage` |
| GET/POST | `/monitoring/reports` | `monitoring.report.read` / `monitoring.report.manage` |
| POST | `/monitoring/reports/:id/submit` | `monitoring.report.manage` |
| POST | `/monitoring/reports/:id/approve` | `monitoring.report.approve` |
| POST | `/monitoring/reports/:id/publish` | `monitoring.report.publish` |
| GET | `/monitoring/dashboard/summary` | `monitoring.dashboard.read` |
| GET | `/monitoring/delayed-items` | `monitoring.dashboard.read` |

## 12. Finance and procurement endpoints

| Method | Path | Permission |
|---|---|---|
| GET/POST | `/finance/funding-sources` | `finance.funding.read` / `finance.funding.manage` |
| GET/POST | `/finance/budgets` | `finance.budget.read` / `finance.budget.manage` |
| PATCH | `/finance/budgets/:id` | `finance.budget.manage` |
| POST | `/finance/budgets/:id/approve` | `finance.budget.approve` |
| GET/POST | `/finance/budget-allocations` | `finance.allocation.read` / `finance.allocation.manage` |
| GET/POST | `/finance/expenditures` | `finance.expenditure.read` / `finance.expenditure.manage` |
| POST | `/finance/expenditures/:id/approve` | `finance.expenditure.approve` |
| GET | `/finance/commitments` | `finance.commitment.read` |
| GET | `/finance/dashboard/summary` | `finance.dashboard.read` |
| GET | `/finance/budget-utilization` | `finance.report.read` |
| GET/POST | `/procurement/plans` | `procurement.plan.read` / `procurement.plan.manage` |
| GET/POST | `/procurement/packages` | `procurement.package.read` / `procurement.package.manage` |
| GET/POST | `/procurement/tenders` | `procurement.tender.read` / `procurement.tender.manage` |
| POST | `/procurement/tenders/:id/open` | `procurement.tender.manage` |
| POST | `/procurement/tenders/:id/award` | `procurement.tender.award` |
| GET/POST | `/procurement/bids` | `procurement.bid.read` / `procurement.bid.manage` |
| GET/POST | `/procurement/contracts` | `procurement.contract.read` / `procurement.contract.manage` |
| POST | `/procurement/contracts/:id/terminate` | `procurement.contract.manage` |
| GET/POST | `/procurement/contract-variations` | `procurement.contract.read` / `procurement.contract.manage` |
| GET/POST | `/contractors` | `procurement.contractor.read` / `procurement.contractor.manage` |
| GET/POST | `/contractors/:id/reviews` | `procurement.contractor.read` / `procurement.contractor.manage` |
| GET | `/procurement/dashboard/summary` | `procurement.dashboard.read` |

Finance and procurement approval/award/payment mutations require `Idempotency-Key`.

## 13. GIS endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/gis/layers` | `gis.layer.read` | Layer catalog |
| GET | `/gis/layers/:key/features` | `gis.feature.read` | GeoJSON with `bbox`, filters, limit |
| GET | `/gis/features/:layerKey/:featureId` | `gis.feature.read` | Feature detail |
| GET | `/gis/statistics` | `gis.feature.read` | Counts/aggregates by layer and area |
| GET | `/gis/saved-views` | `gis.savedview.read` | Own/shared views |
| POST | `/gis/saved-views` | `gis.savedview.manage` | Save view |
| PATCH | `/gis/saved-views/:id` | `gis.savedview.manage` | Update view |
| DELETE | `/gis/saved-views/:id` | `gis.savedview.manage` | Delete view |
| POST | `/gis/exports` | `gis.export` | Request geographic export |

Feature responses use GeoJSON `FeatureCollection`. Limits and simplification are enforced. The API never accepts raw SQL, table names, or column names.

## 14. Reporting, notifications, and audit

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/reports/catalog` | `report.read` | Available reports |
| GET | `/reports/:reportKey` | `report.read` | Run report (JSON) |
| POST | `/reports/:reportKey/exports` | `report.export` | Request export |
| GET | `/reports/exports/:id` | `report.export` | Export status/download URL |
| GET | `/notifications` | Authenticated | Own notifications |
| POST | `/notifications/:id/read` | Authenticated | Mark read |
| POST | `/notifications/read-all` | Authenticated | Mark all read |
| GET | `/notifications/preferences` | Authenticated | Preferences |
| PUT | `/notifications/preferences` | Authenticated | Update preferences |
| GET | `/audit-logs` | `admin.audit.read` | Audit search (admin route alias) |
| GET | `/search` | Authenticated | Permission-filtered global search (Phase 10) |

## 15. Idempotency

- Header: `Idempotency-Key` (UUID or opaque string, 16–128 chars).
- Required for expenditure create/approve, budget approve/revise, tender award, contract create/terminate, and export creation where duplicates are costly.
- The server stores a request hash and the completed response for 24 hours.
- Same key + same request returns the stored response. Same key + different request returns `409 IDEMPOTENCY_CONFLICT`.
- Concurrent requests with the same key return `409` or wait according to the implementation; no duplicate side effect is allowed.

## 16. OpenAPI and client generation

- NestJS generates the OpenAPI 3.0 document from controller metadata.
- The artifact is committed at `apps/api/openapi.json`. Regenerate it with
  `pnpm --filter @prswssp/api openapi:generate`.
- CI runs `pnpm --filter @prswssp/api openapi:check` and fails when the runtime
  schema and committed artifact diverge.
- `packages/api-client` may generate TypeScript path/component types from the
  artifact when those types are needed.
- Frontends never import NestJS DTO classes or Prisma types.

## 17. API change management

- Additive fields and endpoints are backward compatible.
- Removing/renaming a field, changing a type, or changing validation semantics requires a major version.
- New enum values must be tolerated by clients; clients must have a safe unknown-value fallback.
- Deprecations are documented in OpenAPI and announced for at least one release cycle.

## 18. Rate limits (initial)

| Scope | Limit |
|---|---|
| Login | 5 attempts / 15 minutes per email + IP, then lockout/backoff |
| Refresh | 30 / minute per session |
| Password reset request | 3 / hour per email + IP |
| General authenticated API | 300 / minute per user (configurable) |
| Export creation | 5 / hour per user |
| GIS feature queries | 120 / minute per user |

Limits are configuration, not hard-coded. `429` responses include `Retry-After`.

## 19. Open API decisions

1. Confirm whether a public or partner API is required later.
2. Confirm report export formats and maximum sizes.
3. Confirm whether GIS needs vector tiles from day one or GeoJSON is sufficient.
4. Confirm naming and approval semantics for finance/procurement workflows with business owners.
## 9. Phase 3 admin endpoints (implemented slice)

All endpoints are under `/api/v1/admin/*`, require authenticated session + CSRF for mutations, and are server-authorized by `app.admin.access` plus a resource permission.
- `GET /admin/dashboard/summary` (`admin.dashboard.read`)
- `GET/POST /admin/users`, `GET/PATCH /admin/users/:id`
- `POST /admin/users/:id/activate`, `/deactivate`, `/reset-password` (`admin.user.*`) — **no unlock endpoint** (Phase 2 follow-up)
- `GET /admin/users/:id/effective-access` (`admin.user.read`)
- `POST/DELETE /admin/users/:id/assignments...` (`admin.user.manage`) — GLOBAL/ADMINISTRATIVE_UNIT validated; SCHEME deferred until scheme module exists
- `GET/POST/PATCH /admin/roles`, `PUT /admin/roles/:id/permissions` (`admin.role.*`)
- `GET /admin/permissions` (`admin.permission.read`)
- `GET/POST/PATCH /admin/applications` (`admin.application.*`)
- `GET/POST/PATCH /admin/administrative-units` (`admin.admin_unit.*`) — cycle-safe parent move enforced
- `GET/PUT /admin/settings/:key`, `GET /admin/settings` (`admin.setting.*`)
- `GET /admin/audit-logs`, `GET /admin/audit-logs/:id` (`admin.audit.read`)

OpenAPI source of truth: `apps/api/openapi.json` (regenerated).
