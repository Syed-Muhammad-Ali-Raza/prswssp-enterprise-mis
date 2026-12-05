# Requirements — PRSWSSP Enterprise MIS

**Status:** Phase 0 draft for approval
**Version:** 0.1
**Date:** 2026-12-04
**Owner:** Technical Lead / Architecture
**Traceability:** Phase mapping is defined in `docs/implementation-plan.md`.

## 1. Purpose

Build a secure, modular Management Information System for the Punjab Rural Sustainable Water Supply and Sanitation Project (PRSWSSP). The system supports planning, delivery, monitoring, financing, procurement, and geographic oversight of rural water supply and sanitation investments.

The platform consists of:

- one shared backend platform (NestJS modular monolith);
- one central administration portal;
- six independently deployable business applications: Water Supply, Sanitation, Village & Community, Project Monitoring, Finance & Procurement, and GIS Infrastructure Mapping;
- shared frontend packages for UI, authentication, API access, types, and validation.

## 2. Scope

### 2.1 In scope

- Central identity, role-based access control, application access, administrative hierarchy, audit, and system configuration.
- Canonical geographic hierarchy and village/community/household/beneficiary records.
- Canonical project and scheme registry shared by all domains.
- Water supply and sanitation infrastructure, assets, service connections, maintenance, inspections, and coverage.
- Project milestones, progress, field inspections, KPIs, reports, evidence, and dashboards.
- Budgets, scheme allocations, expenditures, commitments, procurement, tenders, contractors, and contracts.
- GIS visualization and spatial filtering over canonical domain data.
- Reporting, exports, notifications, and cross-application navigation.
- Secure deployment, backup, monitoring, and operational documentation.

### 2.2 Out of scope for the initial platform

- Public citizen portal or mobile field application (may be added later).
- Online payment gateway or bank integration.
- Payroll, HR, or general ledger accounting.
- Full document management system; the platform stores evidence attachments only.
- SMS gateway, WhatsApp, or push notifications.
- Offline-first field data capture.
- Legacy data migration until source systems and data quality are assessed.
- Donor-specific portal or external BI platform.
- Microservices, event streaming platforms, or multi-region active-active deployment.

## 3. Actors and personas

| Actor | Primary needs | Typical scope |
|---|---|---|
| Super Administrator | Bootstrap, emergency access, full configuration | Global, break-glass |
| System Administrator | Users, roles, permissions, applications, hierarchy, settings, audit | Global or delegated |
| Project Director | Portfolio oversight, approvals, cross-domain dashboards | Global / project |
| Component Manager (Water/Sanitation) | Manage schemes, assets, maintenance, inspections | Assigned component / district |
| District Officer | Coordinate village, water, sanitation, monitoring activities | District |
| Tehsil / Union Council Officer | Local verification and data entry | Tehsil / UC |
| Field Inspector | Inspections, evidence, progress verification | Assigned schemes / area |
| Data Entry Operator | Register villages, households, beneficiaries, assets | Assigned area |
| Finance Officer | Budgets, allocations, expenditures, utilization | Finance scope |
| Procurement Officer | Plans, tenders, contracts, contractor records | Procurement scope |
| GIS Analyst | Layers, spatial filters, maps, geographic reports | GIS scope |
| Auditor | Read-only review of records and audit trail | Global or delegated |
| Executive Viewer | Read-only dashboards and reports | Global / delegated |

Users may hold multiple roles and may access multiple applications. A user's effective access is the union of active role assignments, constrained by administrative or scheme scope.

## 4. Application requirements

### 4.1 Central Administration Portal (`admin`)

| ID | Requirement | Phase |
|---|---|---|
| FR-ADM-001 | Authenticate users through the shared identity platform and host the central login page. | 2 |
| FR-ADM-002 | Provide a global dashboard of users, applications, schemes, data quality, and recent audit activity. | 3 |
| FR-ADM-003 | Create, invite, activate, deactivate, lock, unlock, and reset users. | 3 |
| FR-ADM-004 | Manage roles, role-permission mappings, and user-role assignments with scope and validity dates. | 3 |
| FR-ADM-005 | Maintain the permission catalog and map permissions to applications. | 3 |
| FR-ADM-006 | Register applications, display names, base URLs, sort order, and active status. | 3 |
| FR-ADM-007 | Maintain the administrative hierarchy (province, division, district, tehsil, union council) with cycle-safe moves. | 3 |
| FR-ADM-008 | Manage non-secret system settings with validation and audit. | 3 |
| FR-ADM-009 | Search and inspect audit logs by actor, action, entity, application, and date. | 3 |
| FR-ADM-010 | Show which applications a user can access and why (effective permissions). | 3 |

### 4.2 Identity and access platform (shared)

| ID | Requirement | Phase |
|---|---|---|
| FR-IDN-001 | Secure login with Argon2id password verification, rate limiting, and lockout. | 2 |
| FR-IDN-002 | Short-lived access JWT and rotating, revocable refresh session. | 2 |
| FR-IDN-003 | Secure cookie attributes, CSRF protection, and CORS allowlisting. | 2 |
| FR-IDN-004 | Logout, logout-all, session listing, and administrative session revocation. | 2 |
| FR-IDN-005 | Password reset, forced password change, and account invitation flows. | 2 |
| FR-IDN-006 | RBAC with application access, permission keys, and resource scopes. | 2 |
| FR-IDN-007 | Server-side enforcement on every protected route; deny by default. | 2 |
| FR-IDN-008 | Versioned authorization cache so role changes and deactivation take effect promptly. | 2 |
| FR-IDN-009 | Audit authentication and authorization events without logging secrets. | 2 |
| FR-IDN-010 | Single sign-on across all applications on the shared parent domain. | 2 |

### 4.3 Village and Community Management (`villages`)

| ID | Requirement | Phase |
|---|---|---|
| FR-VIL-001 | View the canonical administrative hierarchy and villages within a user's scope. | 4 |
| FR-VIL-002 | Create and maintain villages with unique codes, union council, coordinates, population, and status. | 4 |
| FR-VIL-003 | Register households with unique household codes, address/coordinates, member counts, and masked sensitive identifiers. | 4 |
| FR-VIL-004 | Maintain community organizations and participation activities. | 4 |
| FR-VIL-005 | Prevent duplicate village and household codes; enforce canonical village identity. | 4 |
| FR-VIL-006 | Show village-level service coverage using water, sanitation, and beneficiary data. | 4 |
| FR-VIL-007 | Search and filter villages by hierarchy, name, code, and coverage status. | 4 |
| FR-VIL-008 | Export scoped village and household lists with permission checks. | 4 |

### 4.4 Beneficiary management (shared module, surfaced in Village app)

| ID | Requirement | Phase |
|---|---|---|
| FR-BEN-001 | Register beneficiaries linked to a canonical village and optional household. | 4 |
| FR-BEN-002 | Deduplicate beneficiaries by keyed CNIC hash while encrypting the CNIC value. | 4 |
| FR-BEN-003 | Enroll beneficiaries in schemes with status and benefit type. | 4 |
| FR-BEN-004 | Mask PII by default; reveal only with explicit permission and audit the reveal. | 4 |
| FR-BEN-005 | Report beneficiary counts by village, scheme, and status. | 4 |

### 4.5 Water Supply Management (`water`)

| ID | Requirement | Phase |
|---|---|---|
| FR-WAT-001 | Maintain water supply scheme details linked 1:1 to a canonical scheme. | 5 |
| FR-WAT-002 | Register water sources, pumping stations, tanks, distribution networks, and pipeline segments. | 5 |
| FR-WAT-003 | Register service connections linked to households where applicable. | 5 |
| FR-WAT-004 | Maintain a water asset register with condition, status, and location. | 5 |
| FR-WAT-005 | Record preventive and corrective maintenance with scheduling, completion, and cost. | 5 |
| FR-WAT-006 | Record water supply inspections, findings, scores, and evidence. | 5 |
| FR-WAT-007 | Track scheme lifecycle transitions (planned, approved, under construction, commissioned, suspended, closed). | 5 |
| FR-WAT-008 | Show scheme-level infrastructure, coverage, maintenance, and inspection summaries. | 5 |
| FR-WAT-009 | Enforce that assets, connections, and maintenance belong to an accessible scheme. | 5 |
| FR-WAT-010 | Export scoped water supply registers and inspection reports. | 5 |

### 4.6 Sanitation Management (`sanitation`)

| ID | Requirement | Phase |
|---|---|---|
| FR-SAN-001 | Maintain sanitation scheme details linked 1:1 to a canonical scheme. | 6 |
| FR-SAN-002 | Register sewer networks, sewer segments, treatment plants, drainage networks, and drainage segments. | 6 |
| FR-SAN-003 | Maintain a sanitation asset register with condition, status, and location. | 6 |
| FR-SAN-004 | Record maintenance with scheduling, completion, cost, and responsible party. | 6 |
| FR-SAN-005 | Record sanitation inspections, findings, scores, and evidence. | 6 |
| FR-SAN-006 | Record service coverage by scheme and village over time. | 6 |
| FR-SAN-007 | Show scheme-level infrastructure, coverage, maintenance, and inspection summaries. | 6 |
| FR-SAN-008 | Export scoped sanitation registers and inspection reports. | 6 |

### 4.7 Project Monitoring and Reporting (`monitoring`)

| ID | Requirement | Phase |
|---|---|---|
| FR-MON-001 | Define project and scheme milestones with planned/actual dates, weight, and status. | 7 |
| FR-MON-002 | Record periodic physical and financial progress updates. | 7 |
| FR-MON-003 | Conduct field inspections with findings, scores, coordinates, and evidence attachments. | 7 |
| FR-MON-004 | Define KPIs, targets, periods, and values at project or scheme level. | 7 |
| FR-MON-005 | Generate progress reports with draft, submitted, approved, and published states. | 7 |
| FR-MON-006 | Identify delayed milestones and schemes using configurable thresholds. | 7 |
| FR-MON-007 | Provide portfolio and scheme dashboards with progress, delay, and KPI trends. | 7 |
| FR-MON-008 | Export reports and dashboards with permission and scope enforcement. | 7 |
| FR-MON-009 | Preserve an audit trail for approvals and published reports. | 7 |

### 4.8 Finance and Procurement (`finance`, `procurement`)

| ID | Requirement | Phase |
|---|---|---|
| FR-FIN-001 | Maintain project budgets by fiscal year, funding source, and status. | 8 |
| FR-FIN-002 | Allocate budgets to canonical schemes and revise allocations with audit. | 8 |
| FR-FIN-003 | Record commitments and expenditures with unique numbers and approval states. | 8 |
| FR-FIN-004 | Prevent expenditures from exceeding available allocation unless an authorized exception is recorded. | 8 |
| FR-FIN-005 | Report budget utilization, financial progress, and scheme-level spending. | 8 |
| FR-PRO-001 | Maintain procurement plans and packages linked to projects/schemes. | 8 |
| FR-PRO-002 | Record tenders, bids, evaluation status, and award decisions. | 8 |
| FR-PRO-003 | Maintain contractor registration, status, and performance reviews. | 8 |
| FR-PRO-004 | Maintain contracts, values, dates, status, and variations. | 8 |
| FR-PRO-005 | Emit contract award events that finance records as commitments. | 8 |
| FR-PRO-006 | Report procurement pipeline, awards, and contract status. | 8 |
| FR-PRO-007 | Enforce segregation of duties for approval actions where configured. | 8 |
| FR-PRO-008 | Export finance and procurement reports within scope. | 8 |

### 4.9 GIS Infrastructure Mapping (`gis`)

| ID | Requirement | Phase |
|---|---|---|
| FR-GIS-001 | Display water supply schemes, sanitation infrastructure, villages, and monitoring locations on a map. | 9 |
| FR-GIS-002 | Filter features by layer, administrative unit, scheme, status, and bounding box. | 9 |
| FR-GIS-003 | Store and serve coordinates and geometries from canonical domain records. | 9 |
| FR-GIS-004 | Display village boundaries where authoritative boundary data exists. | 9 |
| FR-GIS-005 | Support point, line, and polygon layers with configurable styling and zoom limits. | 9 |
| FR-GIS-006 | Save user-specific map views and shared views. | 9 |
| FR-GIS-007 | Produce geographic summaries and exports respecting permissions and scope. | 9 |

### 4.10 Cross-application capabilities

| ID | Requirement | Phase |
|---|---|---|
| FR-XAP-001 | Shared navigation, application switcher, profile, and logout across applications. | 10 |
| FR-XAP-002 | Consistent entity identifiers and links between village, scheme, asset, inspection, and financial records. | 10 |
| FR-XAP-003 | Shared notification center with read/unread state. | 10 |
| FR-XAP-004 | Permission-filtered global search across villages, schemes, and key records. | 10 |
| FR-XAP-005 | Consistent cross-application permission checks and session identity. | 10 |
| FR-XAP-006 | Shared reporting entry points and export conventions. | 10 |

### 4.11 Reporting, notifications, and audit

| ID | Requirement | Phase |
|---|---|---|
| FR-RPT-001 | Provide a report catalog with parameters, permissions, and scope. | 7+ |
| FR-RPT-002 | Export CSV and XLSX; PDF where justified by an approved report. | 7+ |
| FR-NOT-001 | Deliver in-app notifications for assignments, approvals, and failures. | 10 |
| FR-NOT-002 | Support email notifications for account and critical workflow events. | 2+ |
| FR-AUD-001 | Record append-only audit entries for authentication, authorization, and mutations. | 2 |
| FR-AUD-002 | Capture actor, action, entity, before/after (redacted), request ID, IP, and user agent. | 2 |
| FR-AUD-003 | Allow auditors to search audit logs without modifying them. | 3 |
| FR-AUD-004 | Retain audit logs according to the approved government retention policy. | 12 |

## 5. Non-functional requirements

### Security

- NFR-SEC-001: Server-side authorization on every protected endpoint; no client-only enforcement.
- NFR-SEC-002: OWASP ASVS Level 2 as the baseline for authentication, session, access control, validation, and logging.
- NFR-SEC-003: TLS everywhere in deployed environments; HSTS; secure cookie flags.
- NFR-SEC-004: Encrypt PII at rest at the application layer; mask it in logs and default views.
- NFR-SEC-005: Secrets managed outside source control and rotated on a documented schedule.
- NFR-SEC-006: Dependency and container vulnerability scanning in CI.
- NFR-SEC-007: No secrets in browser bundles. Only explicitly public configuration may be exposed.
- NFR-SEC-008: File uploads validated, privately stored, and served through short-lived signed URLs.

### Performance and scalability

- NFR-PERF-001: Common read APIs should achieve p95 ≤ 300 ms at expected load, excluding exports.
- NFR-PERF-002: List endpoints are paginated; maximum page size 100.
- NFR-PERF-003: Dashboards use indexed queries or materialized views; no unbounded table scans.
- NFR-PERF-004: The architecture supports horizontal scaling of stateless API and web containers.
- NFR-PERF-005: Large exports run asynchronously when they exceed a documented threshold.

### Availability and recovery

- NFR-AVL-001: Health endpoints distinguish liveness and readiness.
- NFR-AVL-002: Database backups are automated; restoration is tested at least quarterly.
- NFR-AVL-003: Target recovery point objective (RPO) and recovery time objective (RTO) are confirmed before production. Proposed: RPO ≤ 15 minutes with PITR, RTO ≤ 4 hours.
- NFR-AVL-004: Planned deployments support rolling replacement without dropping in-flight requests where the platform permits.

### Usability and accessibility

- NFR-UX-001: Responsive layouts for desktop and tablet; field use on small screens is prioritized for inspections.
- NFR-UX-002: WCAG 2.1 AA target for core workflows.
- NFR-UX-003: Consistent loading, empty, error, and permission-denied states.
- NFR-UX-004: English UI initially; copy centralized for future Urdu/RTL support.

### Maintainability

- NFR-MNT-001: Strict TypeScript, shared lint/format rules, and CI checks.
- NFR-MNT-002: Domain ownership and dependency rules enforced by review and automated checks where practical.
- NFR-MNT-003: Documentation updated in the same change as code.
- NFR-MNT-004: No duplicate identity implementation and no duplicate canonical entity definitions.

### Observability

- NFR-OBS-001: Structured JSON logs with request ID, user ID (where safe), route, status, and latency.
- NFR-OBS-002: Error tracking and alerting for API and web applications.
- NFR-OBS-003: Metrics for request rate, errors, latency, database health, and job/outbox lag.
- NFR-OBS-004: Audit logs are separate from application logs and are not used for debugging only.

### Compliance and data protection

- NFR-CMP-001: Follow applicable Punjab Government data protection, retention, and access policies; confirm specifics before production.
- NFR-CMP-002: Collect only necessary PII and document its purpose and retention.
- NFR-CMP-003: Support lawful export and deletion workflows for master data, while preserving audit and financial records as required.

## 6. Assumptions

1. Users are project staff and authorized officials, not the general public.
2. Deployment uses a shared parent domain so cookie-based SSO works across subdomains.
3. The primary currency is PKR; multi-currency fields exist but conversion is out of scope.
4. Authoritative administrative hierarchy and village codes will be provided or approved by the project.
5. GIS boundary data quality and licensing will be confirmed before Phase 9.
6. Email is available for account and workflow notifications; SMS is not required initially.
7. Field inspections are online; offline capture is a future enhancement.
8. A single PostgreSQL cluster is sufficient initially; read replicas may be added later.
9. External government SSO is not required initially; local identity is the source of truth.
10. Approval workflows are configurable only to the extent documented; complex BPM is out of scope.

## 7. Open decisions requiring approval

| Decision | Proposed default | Impact |
|---|---|---|
| Production domain strategy | One parent domain with application subdomains | Enables cookie SSO; changing later requires auth rework |
| Identity federation | Local identity first; government SSO as future adapter | Avoids blocking Phase 2 |
| Hosting model | Cloud or government data center with Docker + managed PostgreSQL | Affects backup, TLS, and object storage choices |
| MFA | Required for super admins in production; optional for others | Security hardening in Phase 12 |
| Audit retention | 7 years, configurable | Storage and partitioning |
| PII encryption | Application-level AES-GCM with KMS/secret-manager key | Key management and rotation |
| GIS boundary source | Official revenue/village boundary dataset | Licensing and data preparation |
| Approval thresholds | Simple role-based approvals initially | Complex delegation deferred |
| Localization | English first, Urdu/RTL later | UI and content architecture |
| Legacy migration | Separate assessment after Phase 4 | Timeline and data model impact |

## 8. Acceptance criteria for Phase 0

- Repository inspected and current state documented.
- Architecture, module boundaries, authentication, data ownership, API conventions, deployment strategy, and phased plan documented.
- No application code or dependencies added.
- Open decisions and assumptions explicitly listed.
- Approval requested before Phase 1.
