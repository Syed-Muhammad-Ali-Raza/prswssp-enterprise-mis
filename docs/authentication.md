# Authentication and Authorization — PRSWSSP Enterprise MIS

**Status:** Phase 0 draft for approval
**Version:** 0.1
**Date:** 2026-12-04

## 1. Goals

- One identity for all seven applications.
- No tokens or credentials exposed to browser JavaScript.
- Server-side enforcement of application access, permissions, and resource scope.
- Prompt revocation and permission-change propagation.
- Auditable authentication and authorization events.
- A design that works with independent frontend deployments on subdomains.

## 2. Threat model (baseline)

| Threat | Control |
|---|---|
| Credential stuffing / brute force | Argon2id, rate limiting, lockout, breached-password screening, generic login errors |
| Session theft via XSS | `HttpOnly` cookies; strict CSP; no token storage in `localStorage`/JS |
| CSRF | `SameSite=Lax`, double-submit token, Origin/Referer validation |
| Refresh-token replay | Rotation, hashed storage, reuse detection, family revocation |
| Privilege escalation | Deny-by-default guards, resource-scope checks, authorization tests |
| Stale permissions | `authz_version`, versioned cache, short access-token lifetime |
| Open redirect after login | `returnTo` validated against an origin allowlist |
| Token leakage in logs | Never log cookies, tokens, passwords, or full PII |
| Cross-site API abuse | CORS allowlist, credentials only for trusted origins, rate limits |
| Insider misuse | Least privilege, segregation of duties, immutable audit trail |

## 3. Identity model

- `User` represents project staff and authorized officials. Beneficiaries are business records, not login accounts.
- A user has one email identity and may hold multiple roles.
- A role grants permissions and may be assigned at a scope:
  - `GLOBAL` — all resources.
  - `ADMINISTRATIVE_UNIT` — the unit and all descendants.
  - `SCHEME` — a specific canonical scheme.
- Application access is derived from effective permissions, specifically `app.<key>.access`:
  - `app.admin.access`, `app.water.access`, `app.sanitation.access`, `app.villages.access`, `app.monitoring.access`, `app.finance.access`, `app.gis.access`.
- The admin portal is the central login UI. The API remains the identity provider.

## 4. Cookie and token design

| Cookie | Contents | Attributes | Lifetime |
|---|---|---|---|
| `prswssp_at` | Access JWT | `HttpOnly; Secure; SameSite=Lax; Path=/; Domain=<parent-domain>` | 15 minutes |
| `prswssp_rt` | Opaque 256-bit refresh token | `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth; Domain=<parent-domain>` | 7-day idle, 30-day absolute |
| `prswssp_csrf` | Random CSRF token | `Secure; SameSite=Lax; Path=/; Domain=<parent-domain>` (readable by JS) | Session / 7 days |

Notes:

- In local development over `http://localhost`, `Secure` is disabled by configuration and the domain attribute is omitted (host-only cookie). Production rejects insecure settings at startup.
- `SameSite=Lax` is sufficient for same-site subdomain requests. It is not sufficient for unrelated registrable domains; see section 14.
- Optional `__Secure-` cookie prefixes are recommended in production if the reverse proxy and browser support matrix are verified.
- Access JWT claims: `sub` (user ID), `sid` (session ID), `ver` (authorization version), `iss`, `aud`, `iat`, `exp`, `jti`. No permission list, email, or PII in the token.
- JWT signing: HMAC-SHA256 with a 256-bit secret from the secret manager. Key rotation supports a current and previous key. If a future service must verify tokens independently, migrate to asymmetric signing.
- Refresh tokens are high-entropy opaque values; only SHA-256 hashes are stored. Do not use Argon2 for high-entropy random tokens.

## 5. Login flow

```mermaid
sequenceDiagram
  participant B as Browser (water app)
  participant A as Admin portal login
  participant API as NestJS API
  participant DB as PostgreSQL

  B->>B: Request protected page without session
  B->>A: Redirect /login?returnTo=<allowlisted URL>
  A->>API: GET /api/v1/auth/csrf
  API-->>A: Set prswssp_csrf cookie + token
  A->>API: POST /api/v1/auth/login (email, password, X-CSRF-Token)
  API->>DB: Load user; verify Argon2id; check status/lockout
  API->>DB: Create session + refresh hash; reset failures
  API-->>A: Set prswssp_at, prswssp_rt, prswssp_csrf
  A-->>B: Redirect to validated returnTo
  B->>API: GET /api/v1/auth/me (cookies)
  API-->>B: user, permissions, accessible applications
```

Login rules:

- Generic failure message: "Invalid email or password." Do not reveal whether the account exists.
- Rate limit by IP and by normalized email.
- After 5 consecutive failures, lock for 15 minutes with progressive backoff; administrators can unlock.
- Inactive, suspended, or deactivated users cannot log in.
- Successful login resets failure counters, records `last_login_at`, and writes an audit event.
- The login response includes the user summary and CSRF token but never the refresh token in the body.

## 6. Access-token validation

On every protected request the API:

1. Reads `prswssp_at`.
2. Verifies signature, issuer, audience, expiry, and required claims.
3. Checks the session referenced by `sid` is active (cached up to 30 seconds; cache invalidated on logout/revocation).
4. Loads the user's authorization snapshot (`status`, `authz_version`, roles, permissions, scopes) from a versioned cache.
5. Rejects the token if the user is not active or the token's `ver` is older than the current authorization version. The client refreshes to obtain a new token.
6. Checks application access and required permission.
7. Applies resource-scope checks in the service.

Authorization cache:

- Key: `userId`.
- Value: status, `authz_version`, effective permissions, assignments with scopes.
- TTL: 60 seconds, plus explicit invalidation on assignments, role permissions, user status, and permission catalog changes.
- Version mismatch forces a refresh; it does not silently upgrade the existing token.
- Multi-instance deployments must move this cache to Redis or invalidate through a shared channel. Redis is not part of the initial stack because the API starts as a single deployment unit; the cache interface allows replacement.

## 7. Refresh, rotation, and logout

### Refresh

`POST /api/v1/auth/refresh` with the refresh cookie:

1. Hash the presented token and find the session.
2. Reject if missing, expired, revoked, or already rotated.
3. If a rotated token is reused, revoke the entire session family and audit `AUTH_REFRESH_REUSE_DETECTED`.
4. Rotate: create a new refresh token, update the session hash, set `replaced_by_session_id`, and issue a new access token with the current `authz_version`.
5. Enforce the absolute expiry; idle expiry extends only within the absolute limit.

Refresh is single-flight on the client to avoid concurrent rotation races.

### Logout

`POST /api/v1/auth/logout`:

- Requires a valid CSRF token.
- Revokes the current session and clears all three cookies on the shared parent domain.
- Writes an audit event.
- `logout-all` revokes all active sessions for the user.

Because cookies are shared at the parent domain, logout ends the session for every application.

## 8. CSRF protection

- `GET /api/v1/auth/csrf` issues a random token in a readable cookie and returns the same value in the response.
- The client sends `X-CSRF-Token` on every `POST`, `PUT`, `PATCH`, and `DELETE`.
- The API compares the header with the cookie using a timing-safe comparison.
- The API also validates `Origin` (and `Referer` when Origin is absent) against the exact CORS allowlist.
- Login, refresh, logout, password reset, and all mutations require CSRF protection. `GET`/`HEAD`/`OPTIONS` do not.
- A missing or mismatched token returns `403 CSRF_TOKEN_INVALID`.

`SameSite=Lax` is defense in depth, not a replacement for CSRF validation.

## 9. CORS

- Allowed origins are exact scheme+host+port values from `CORS_ALLOWED_ORIGINS`.
- `credentials: true` is enabled only for those origins.
- Allowed methods: `GET, POST, PUT, PATCH, DELETE, OPTIONS`.
- Allowed headers: `Content-Type, X-CSRF-Token, Idempotency-Key, X-Request-Id`.
- Exposed headers: `X-Request-Id`.
- Wildcard origins are forbidden when credentials are enabled.
- The API rejects disallowed origins before controller execution.

## 10. Authorization model

### Permission keys

Format: `<application>.<resource>.<action>`.

Examples:

- `admin.user.read`, `admin.user.manage`, `admin.role.manage`, `admin.audit.read`
- `village.village.read`, `village.village.manage`, `village.household.manage`
- `beneficiary.beneficiary.read`, `beneficiary.beneficiary.manage`
- `project.scheme.read`, `project.scheme.manage`
- `water.scheme.read`, `water.asset.manage`, `water.maintenance.manage`, `water.inspection.approve`
- `sanitation.scheme.read`, `sanitation.asset.manage`, `sanitation.inspection.approve`
- `monitoring.milestone.manage`, `monitoring.inspection.approve`, `monitoring.report.publish`
- `finance.budget.manage`, `finance.budget.approve`, `finance.expenditure.manage`, `finance.expenditure.approve`
- `procurement.plan.manage`, `procurement.tender.award`, `procurement.contract.manage`
- `gis.layer.read`, `gis.savedview.manage`, `gis.export`
- `report.read`, `report.export`
- `app.admin.access`, `app.water.access`, `app.sanitation.access`, `app.villages.access`, `app.monitoring.access`, `app.finance.access`, `app.gis.access`

Actions are deliberately small: `read`, `manage`, `approve`, `export`, `publish`, `award`. A full permission catalog is seeded in Phase 2 and reviewed by the business owners.

### Enforcement layers

1. **Route guard:** authenticated session, required application access, required permission.
2. **Service policy:** resource scope and workflow state.
3. **Query scope:** list/count/export queries filter by permitted administrative units/schemes.
4. **UI:** hides unavailable actions; never the authority.
5. **Audit:** records allow/deny decisions for sensitive actions.

### Scope resolution

For a permission check, the caller supplies resource context:

```ts
authorize(user, "water.scheme.read", {
  administrativeUnitId: scheme.administrativeUnitId,
  schemeId: scheme.id,
});
```

Algorithm:

- Any active `GLOBAL` assignment granting the permission → allow.
- Any active `SCHEME` assignment for the same `schemeId` → allow.
- Any active `ADMINISTRATIVE_UNIT` assignment whose unit is an ancestor of the resource unit (path prefix) → allow.
- Otherwise deny.
- If a resource has no scope context and the user has no global assignment → deny.
- Expired (`ends_at`) and future (`starts_at`) assignments are ignored.
- Multiple assignments are additive; there are no explicit deny rules in the initial model.

For lists, the service builds a scope predicate:

- global: no scope restriction;
- unit: `administrative_unit.path LIKE :unitPath || '%'` or a precomputed descendant ID set;
- scheme: `scheme_id = any(:schemeIds)`;
- mixed assignments: union of the above.

The query is filtered in SQL before pagination. Post-filtering is prohibited because it leaks totals and breaks pagination.

### Example

A District Officer assigned `monitoring.inspection.approve` at District A:

- can approve inspections for schemes under District A;
- cannot approve inspections under District B;
- can list only District A inspections;
- sees "not found" for out-of-scope records rather than "forbidden" where existence is sensitive.

## 11. Seed role templates

| Role key | Scope | Summary |
|---|---|---|
| `SUPER_ADMIN` | Global | Break-glass full access; MFA required in production; tightly audited |
| `SYSTEM_ADMIN` | Global/delegated | Users, roles, applications, hierarchy, settings, audit; no financial approval |
| `PROJECT_DIRECTOR` | Global/project | Portfolio read, milestone/report/budget approvals |
| `COMPONENT_MANAGER_WATER` | District/component | Water scheme, asset, maintenance, inspection management |
| `COMPONENT_MANAGER_SANITATION` | District/component | Sanitation scheme, asset, maintenance, inspection management |
| `DISTRICT_OFFICER` | District | Cross-domain read, village/monitoring verification, limited approvals |
| `UC_OFFICER` | Union council | Village/household data entry and verification |
| `FIELD_INSPECTOR` | Scheme/area | Inspections, evidence, progress updates |
| `DATA_ENTRY_OPERATOR` | Unit/area | Register villages, households, beneficiaries, assets |
| `FINANCE_OFFICER` | Finance scope | Budgets, allocations, expenditures (no self-approval) |
| `PROCUREMENT_OFFICER` | Procurement scope | Plans, tenders, contracts (no self-award where segregation applies) |
| `GIS_ANALYST` | GIS scope | Layers, saved views, spatial reports |
| `AUDITOR` | Global/delegated | Read-only records and audit logs |
| `EXECUTIVE_VIEWER` | Global/delegated | Read-only dashboards and reports |

Role keys are stable. Display names may change. System roles cannot be deleted.

## 12. Frontend integration

`@prswssp/auth` provides:

- `getSession()` — server-side `/auth/me` call with cookie forwarding.
- `requireSession()` — redirect to central login when unauthenticated.
- `SessionProvider` and `useSession()` — client cache of the current identity.
- `useCan(permission, scope?)` and `<Can>` — UX gating only.
- `createAuthMiddleware({ appKey })` — cookie-presence check and login redirect, mounted through each app's `proxy.ts` file (Next.js 16 renamed middleware to proxy).
- `getAccessibleApps()` — app switcher data from `/auth/me`.
- `buildLoginUrl(returnTo)` and `validateReturnTo()` — allowlist enforcement.

The admin portal exposes the central sign-in page plus `forgot-password` and
`reset-password` pages. Every other application links to the same sign-in page
and validates `returnTo` against `AUTH_ALLOWED_REDIRECT_ORIGINS` before using it.

Rules:

- The proxy does not verify JWTs; it only avoids rendering protected shells for obviously anonymous users.
- Layouts validate the session through the API.
- On `401 TOKEN_EXPIRED`, the client refreshes once and retries; on `401 TOKEN_STALE`, it refreshes and retries; on repeated failure, redirect to login.
- Never read `prswssp_at` or `prswssp_rt` in JavaScript. Only `prswssp_csrf` is readable.
- The `returnTo` origin must match `AUTH_ALLOWED_REDIRECT_ORIGINS`.

## 13. Password and account lifecycle

- Argon2id with tuned memory/time parameters (baseline: 64 MiB, 3 iterations, parallelism 1). Parameters are encoded in the hash and can be upgraded on login.
- Minimum 12 characters, maximum 128. Screen against a breached-password list when available. No forced composition rules.
- Password reset tokens: 32 bytes, hashed at rest, single use, 30-minute expiry. The central login page links to a request form, and the emailed link opens the reset page on the admin portal.
- Reset emails are sent over SMTP. Local development captures them in Mailpit at `http://localhost:8025`. Outside production, setting `AUTH_EXPOSE_RESET_TOKEN=true` also returns the token in the forgot-password response for automated tests; the flag is ignored when `NODE_ENV=production`.
- Invitations: 7-day expiry, single use, force password change on first login.
- Administrators cannot view existing passwords. Resetting a password revokes other sessions.
- Email change requires re-verification and is audited.
- Deactivation revokes sessions and bumps `authz_version`.

## 14. Cross-application SSO and deployment constraint

SSO relies on cookies scoped to a shared parent domain, for example `.example.gov.pk`, with applications at `admin.`, `water.`, `sanitation.`, `villages.`, `monitoring.`, `finance.`, `gis.`, and `api.`.

Requirements:

- All applications and the API are served over HTTPS.
- The parent-domain cookie attribute is configured through `AUTH_COOKIE_DOMAIN`.
- Exact origins are registered in `CORS_ALLOWED_ORIGINS` and `AUTH_ALLOWED_REDIRECT_ORIGINS`.
- No application uses a different registrable domain.

If applications cannot share a parent domain, the approved fallback is a central authentication gateway/BFF on a common origin that proxies API calls. That is a separate architecture decision and is **not** assumed by Phase 1. Using `SameSite=None` across unrelated sites is not an acceptable substitute.

## 15. Audit events

Record at minimum:

- `AUTH_LOGIN_SUCCEEDED`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `AUTH_LOGOUT_ALL`
- `AUTH_REFRESH_REUSE_DETECTED`, `AUTH_SESSION_REVOKED`
- `AUTH_PASSWORD_RESET_REQUESTED`, `AUTH_PASSWORD_RESET_COMPLETED`, `AUTH_PASSWORD_CHANGED`
- `AUTH_ACCOUNT_LOCKED`, `AUTH_ACCOUNT_UNLOCKED`, `AUTH_ACCOUNT_DEACTIVATED`
- `AUTHZ_ROLE_ASSIGNED`, `AUTHZ_ROLE_REVOKED`, `AUTHZ_ROLE_PERMISSIONS_CHANGED`
- `AUTHZ_ACCESS_DENIED` for sensitive resources
- `ADMIN_APPLICATION_ACCESS_CHANGED`

Audit entries include actor, target, request ID, IP, user agent, and safe metadata. Never include passwords, tokens, cookie values, or full CNIC.

## 16. Authorization test matrix

| Case | Expected |
|---|---|
| Valid credentials | Session created; cookies set; audit success |
| Invalid password five times | Account locked; generic error |
| Deactivated user | Login denied; existing sessions revoked |
| Expired access token, valid refresh | Single refresh; request retried |
| Rotated refresh token reused | Session family revoked; audit event |
| Missing CSRF header on POST | `403 CSRF_TOKEN_INVALID` |
| Disallowed Origin | CORS rejection |
| User lacks `app.water.access` | `403 APPLICATION_ACCESS_DENIED` |
| User lacks route permission | `403 PERMISSION_DENIED` |
| User has permission but wrong district | `404`/`403` per resource policy; no data leak |
| Role removed | New request rejects stale token; refresh yields reduced permissions |
| Deactivation | Session rejected within cache TTL; explicit invalidation where possible |
| Out-of-scope list query | Only in-scope rows and totals returned |
| Open redirect attempt | Rejected; safe default redirect |

## 17. Operational runbook

- **Suspected session theft:** revoke the user's sessions, bump `authz_version`, rotate the JWT signing key if token forgery is suspected, review audit logs.
- **Mass permission change:** update role mappings, bump affected users' `authz_version`, verify via `/auth/me`, monitor deny rates.
- **Signing-key rotation:** add new key as current, keep previous for verification during the access-token lifetime, retire after 30 minutes (or the configured overlap).
- **Lockout support:** verify identity through an approved channel; unlock and force password reset.
- **Cookie/domain misconfiguration:** verify `Set-Cookie` attributes in staging for every subdomain before production.

## 18. Open decisions

1. Is government SSO required in Phase 2, or is local identity acceptable initially?
2. Is MFA mandatory for all administrators in production, or only super admins?
3. What are the approved session idle/absolute timeouts for government users?
4. Is the shared parent-domain deployment model approved?
5. Which authority approves role templates and segregation-of-duties rules?
