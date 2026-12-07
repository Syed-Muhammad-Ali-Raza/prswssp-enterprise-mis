# Deployment and Operations — PRSWSSP Enterprise MIS

**Status:** Phase 0 draft for approval
**Version:** 0.1
**Date:** 2026-12-04

## 1. Environments

| Environment | Purpose | Data | Access |
|---|---|---|---|
| Local | Development and debugging | Synthetic/demo only | Developer machine |
| CI | Automated checks | Ephemeral test database | GitHub Actions |
| Staging | Integration, UAT, release rehearsal | Non-production, sanitized | Project team |
| Production | Live system | Real project data | Restricted operations |

Rules:

- No production data in local or CI environments.
- Staging uses the same container images, migrations, and configuration shape as production.
- Production changes follow the phase gate and change-control process.
- Environment-specific values are injected; images are built once and promoted.

## 2. Topology

```mermaid
flowchart TB
  DNS[DNS + TLS]
  RP[Reverse proxy / load balancer]
  subgraph Web["Next.js containers"]
    A[admin-portal]
    W[water-supply]
    S[sanitation]
    V[village-management]
    M[project-monitoring]
    F[finance-procurement]
    G[gis]
  end
  API[api container]
  PG[(Managed PostgreSQL + PostGIS)]
  S3[(S3-compatible object storage)]
  SMTP[SMTP provider]
  OBS[Logs / metrics / errors]

  DNS --> RP
  RP --> A & W & S & V & M & F & G
  RP --> API
  A & W & S & V & M & F & G --> API
  API --> PG
  API --> S3
  API --> SMTP
  API & Web --> OBS
```

- Reverse proxy terminates TLS, enforces security headers, request size limits, and forwarding headers.
- API and web containers are stateless; sessions live in PostgreSQL (plus a local authorization cache).
- PostgreSQL, object storage, and SMTP are external managed services in production.
- The database migration job runs once per release before the API rollout.

## 3. Domains and cookies

Example layout (actual domains are deployment configuration):

```text
admin.example.gov.pk
water.example.gov.pk
sanitation.example.gov.pk
villages.example.gov.pk
monitoring.example.gov.pk
finance.example.gov.pk
gis.example.gov.pk
api.example.gov.pk
```

- All hosts share the parent domain used by `AUTH_COOKIE_DOMAIN`.
- TLS is mandatory. HSTS is enabled after verification.
- Exact origins are configured in `CORS_ALLOWED_ORIGINS` and `AUTH_ALLOWED_REDIRECT_ORIGINS`.
- No application may be deployed on an unrelated registrable domain under the initial SSO design.

## 4. Container images

| Image | Build context | Notes |
|---|---|---|
| `prswssp-api` | `apps/api` | Multi-stage Node build, non-root user, production dependencies only |
| `prswssp-admin` | `apps/admin-portal` | Next.js standalone output |
| `prswssp-water` | `apps/water-supply` | Next.js standalone output |
| `prswssp-sanitation` | `apps/sanitation` | Next.js standalone output |
| `prswssp-villages` | `apps/village-management` | Next.js standalone output |
| `prswssp-monitoring` | `apps/project-monitoring` | Next.js standalone output |
| `prswssp-finance` | `apps/finance-procurement` | Next.js standalone output |
| `prswssp-gis` | `apps/gis` | Next.js standalone output |

Rules:

- Pin base image digests or minor versions.
- Run as non-root.
- Include a health check.
- Do not bake secrets into images.
- Use Next.js standalone output for smaller runtime images.
- Keep `NEXT_PUBLIC_*` values build-time-safe and non-secret.

## 5. Local infrastructure (`docker-compose.yml`)

Planned services:

| Service | Image | Port | Purpose |
|---|---|---|---|
| `postgres` | `postgis/postgis:16-3.4` | 5432 | Database + PostGIS |
| `minio` | `minio/minio` | 9000/9001 | S3-compatible attachment storage |
| `minio-init` | `minio/mc` | — | Create private bucket |
| `mailpit` | `axllent/mailpit` | 8025 | Local email capture |
| `api` | built locally | 4000 | NestJS API |
| web apps | built locally | 3000–3006 | Optional full-stack profile |

Developer workflow (after Phase 1 approval):

```bash
docker compose up -d postgres minio minio-init mailpit
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Local ports:

```text
admin       3000
water       3001
sanitation  3002
villages    3003
monitoring  3004
finance     3005
gis         3006
api         4000
```

## 6. Configuration and secrets

- Validate environment variables at startup with Zod; fail fast on missing/invalid values.
- Commit `.env.example` files with placeholders only.
- Production secrets live in the platform secret manager or GitHub Environments, never in Git.
- Separate secrets for JWT signing, PII encryption, database, SMTP, and object storage.
- Rotate JWT signing keys with an overlap window; rotate database and storage credentials per policy.
- Do not expose server secrets through `NEXT_PUBLIC_*`.

Representative variables:

```text
NODE_ENV
DATABASE_URL
DATABASE_URL_REPORTING
API_PUBLIC_URL
ADMIN_PORTAL_URL
AUTH_JWT_SECRET
AUTH_JWT_ISSUER
AUTH_JWT_AUDIENCE
AUTH_ACCESS_TOKEN_TTL_SECONDS
AUTH_REFRESH_IDLE_TTL_SECONDS
AUTH_REFRESH_ABSOLUTE_TTL_SECONDS
AUTH_COOKIE_DOMAIN
AUTH_ALLOWED_REDIRECT_ORIGINS
AUTH_PASSWORD_RESET_TTL_MINUTES
CORS_ALLOWED_ORIGINS
PII_ENCRYPTION_KEY
PII_HASH_KEY
S3_ENDPOINT
S3_REGION
S3_BUCKET
S3_ACCESS_KEY_ID
S3_SECRET_ACCESS_KEY
SMTP_HOST
SMTP_PORT
SMTP_SECURE
SMTP_USER
SMTP_PASSWORD
SMTP_FROM
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_AUTH_LOGIN_URL
NEXT_PUBLIC_APP_URLS
```

`AUTH_EXPOSE_RESET_TOKEN` is a development-only testing aid and is ignored when
`NODE_ENV=production`. Never enable it in a deployed environment.

## 7. CI/CD (GitHub Actions)

### Pull request pipeline

1. Checkout, install pnpm from `packageManager`, restore cache.
2. `pnpm install --frozen-lockfile`.
3. Prisma validate and migration drift check.
4. Lint, typecheck, unit tests, integration tests.
5. Build affected apps/packages with Turborepo.
6. OpenAPI contract check.
7. Docker build for affected images (no push on PRs).
8. Security: dependency review, `pnpm audit` (high/critical), CodeQL, secret scanning.

### Main/staging pipeline

1. Run the PR checks.
2. Build and push immutable images tagged with commit SHA.
3. Run migrations against staging as a one-off job.
4. Deploy staging; run smoke tests and Playwright critical paths.
5. Publish deployment metadata (image digests, migration version).

### Production pipeline

1. Manual approval (GitHub Environment protection).
2. Tag a release; promote the already-tested image digests.
3. Back up the database and verify the backup job.
4. Run expand migrations.
5. Roll out API, then web apps, with readiness checks.
6. Run smoke tests and post-deploy verification.
7. Record release notes and known issues.

Do not rebuild different images for production. Promote the same digests.

## 8. Database migrations

- Prisma Migrate generates SQL; every migration is reviewed.
- Migration job uses the `prswssp_migrator` role; the API uses `prswssp_app`.
- Production follows expand/migrate/contract:
  1. add new structures/columns (nullable/defaulted);
  2. deploy code that writes both/reads new;
  3. backfill in batches;
  4. remove old structures in a later release.
- Take a backup/snapshot before destructive or large migrations.
- Never run automatic migrations from every API replica at startup.
- Test migrations against a restored production-like snapshot before release.

## 9. Backups and restoration

- Automated daily full backups plus continuous WAL archiving for PITR where the managed service supports it.
- Object storage versioning or lifecycle policy for attachments.
- Proposed objectives (confirm before production): RPO ≤ 15 minutes, RTO ≤ 4 hours.
- Restore drill quarterly:
  1. provision an isolated database;
  2. restore the latest backup/PITR;
  3. run integrity checks and application smoke tests;
  4. record duration and issues.
- Encrypt backups and restrict restore access.
- Document retention according to government policy.

## 10. Observability

- Structured JSON logs to stdout; collected by the platform.
- Request ID propagated from proxy to API to logs.
- Metrics: request rate, 4xx/5xx, p95/p99 latency, DB connections, slow queries, outbox lag, failed jobs.
- Error tracking with release/version and request ID correlation.
- Alerts:
  - API 5xx rate above threshold;
  - readiness failures;
  - database storage/connection saturation;
  - backup failure;
  - outbox backlog;
  - repeated authentication failures or CSRF rejections.
- Dashboards for each application's critical endpoints and the shared authentication flow.

## 11. Health checks

- `GET /health/live` — process liveness, no dependencies.
- `GET /health/ready` — database connectivity, migration compatibility, critical configuration.
- Web apps expose a lightweight health route.
- Container orchestrators use readiness before routing traffic.
- Health endpoints do not expose secrets, versions with known vulnerabilities, or stack traces.

## 12. Scaling

- API and web containers scale horizontally; no sticky sessions required.
- PostgreSQL vertical scaling first; add read replicas for reporting when measured.
- Move the authorization cache to Redis when the API runs multiple replicas and immediate invalidation is required.
- Object storage and SMTP scale independently.
- Use connection pooling (PgBouncer or managed pooler) before increasing API replicas significantly.
- GIS tile generation may be separated if feature volume justifies it.

## 13. Security hardening checklist

- TLS/HSTS, secure cookies, strict CORS, CSRF.
- Helmet headers, CSP tuned for Next.js and MapLibre.
- Rate limits at proxy and application layers.
- Least-privilege database roles.
- Private object storage; signed URLs; upload validation.
- Secrets in a manager; no secrets in images or build logs.
- Dependency and container scanning.
- Admin and API documentation endpoints protected in production.
- Audit logging enabled and tested.
- Backup encryption and restore access restricted.
- Run OWASP ZAP baseline and authorization tests before production.

## 14. Rollback

- Application rollback: redeploy the previous image digests.
- Database rollback: prefer forward fixes; restore from backup only for data corruption or a failed irreversible migration.
- Because migrations are expand/contract, the previous application version must remain compatible during rollout.
- Document rollback steps per release and test the critical path in staging.

## 15. Disaster recovery

- Maintain an infrastructure-as-configuration record of domains, DNS, proxy, secrets, and storage buckets.
- Recovery order: database → object storage → API → web apps → proxy/DNS verification.
- Validate authentication, one business app, and one report after recovery.
- Record actual RTO/RPO after each drill.

## 16. Production readiness gate (Phase 12)

- [ ] Production images built from approved commits and scanned.
- [ ] Migrations tested on a production-like snapshot.
- [ ] Backups and restore drill completed.
- [ ] TLS, cookie domain, CORS, and redirect allowlists verified on every subdomain.
- [ ] Secrets configured and rotation procedure documented.
- [ ] Monitoring, alerts, and log retention active.
- [ ] Health checks and smoke tests passing.
- [ ] Authorization matrix and E2E suites passing.
- [ ] Security review findings closed or accepted.
- [ ] Runbooks for auth incidents, rollback, backup restore, and certificate renewal.
- [ ] Known limitations documented and accepted by the project owner.

## 17. Open deployment decisions

1. Hosting provider and whether PostgreSQL is managed with PITR.
2. Approved production domain names and TLS ownership.
3. Object storage provider and retention/versioning policy.
4. SMTP provider and sender-domain authentication (SPF/DKIM/DMARC).
5. Log/metric retention periods and whether an external SIEM is required.
6. Change-control and production approval workflow.
