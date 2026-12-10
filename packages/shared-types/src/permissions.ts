import type { AppKey } from "./index";

export interface PermissionDefinition {
  key: string;
  application: AppKey;
  resource: string;
  action: string;
  name: string;
}

const permission = (
  key: string,
  application: AppKey,
  resource: string,
  action: string,
  name: string,
): PermissionDefinition => ({ key, application, resource, action, name });

/**
 * Canonical permission catalog.
 *
 * Format: `<application>.<resource>.<action>`.
 * The catalog is seeded idempotently and must stay aligned with
 * `docs/authentication.md` and the route decorators in the API.
 */
export const PERMISSIONS: readonly PermissionDefinition[] = [
  // Application access (one permission per application).
  permission("app.admin.access", "admin", "app", "access", "Access central administration"),
  permission("app.water.access", "water", "app", "access", "Access water supply"),
  permission("app.sanitation.access", "sanitation", "app", "access", "Access sanitation"),
  permission("app.villages.access", "villages", "app", "access", "Access village management"),
  permission("app.monitoring.access", "monitoring", "app", "access", "Access project monitoring"),
  permission("app.finance.access", "finance", "app", "access", "Access finance and procurement"),
  permission("app.gis.access", "gis", "app", "access", "Access GIS"),

  // Administration.
  permission("admin.dashboard.read", "admin", "dashboard", "read", "Read admin dashboard"),
  permission("admin.user.read", "admin", "user", "read", "Read users"),
  permission("admin.user.manage", "admin", "user", "manage", "Manage users"),
  permission("admin.role.read", "admin", "role", "read", "Read roles"),
  permission("admin.role.manage", "admin", "role", "manage", "Manage roles"),
  permission("admin.permission.read", "admin", "permission", "read", "Read permission catalog"),
  permission("admin.application.read", "admin", "application", "read", "Read applications"),
  permission("admin.application.manage", "admin", "application", "manage", "Manage applications"),
  permission("admin.hierarchy.read", "admin", "hierarchy", "read", "Read administrative hierarchy"),
  permission("admin.hierarchy.manage", "admin", "hierarchy", "manage", "Manage administrative hierarchy"),
  permission("admin.admin_unit.read", "admin", "admin_unit", "read", "Read administrative units"),
  permission("admin.admin_unit.manage", "admin", "admin_unit", "manage", "Manage administrative units"),
  permission("admin.setting.read", "admin", "setting", "read", "Read system settings"),
  permission("admin.setting.manage", "admin", "setting", "manage", "Manage system settings"),
  permission("admin.settings.manage", "admin", "settings", "manage", "Manage system settings"),
  permission("admin.audit.read", "admin", "audit", "read", "Read audit logs"),

  // Villages, households, beneficiaries.
  permission("village.village.read", "villages", "village", "read", "Read villages"),
  permission("village.village.manage", "villages", "village", "manage", "Manage villages"),
  permission("village.household.read", "villages", "household", "read", "Read households"),
  permission("village.household.manage", "villages", "household", "manage", "Manage households"),
  permission("village.community.read", "villages", "community", "read", "Read community organizations"),
  permission(
    "village.community.manage",
    "villages",
    "community",
    "manage",
    "Manage community organizations",
  ),
  permission("beneficiary.beneficiary.read", "villages", "beneficiary", "read", "Read beneficiaries"),
  permission(
    "beneficiary.beneficiary.manage",
    "villages",
    "beneficiary",
    "manage",
    "Manage beneficiaries",
  ),
  permission(
    "beneficiary.enrollment.manage",
    "villages",
    "enrollment",
    "manage",
    "Manage beneficiary enrollments",
  ),

  // Projects and schemes.
  permission("project.project.read", "monitoring", "project", "read", "Read projects"),
  permission("project.project.manage", "monitoring", "project", "manage", "Manage projects"),
  permission("project.scheme.read", "monitoring", "scheme", "read", "Read schemes"),
  permission("project.scheme.manage", "monitoring", "scheme", "manage", "Manage schemes"),

  // Water supply.
  permission("water.scheme.read", "water", "scheme", "read", "Read water schemes"),
  permission("water.scheme.manage", "water", "scheme", "manage", "Manage water schemes"),
  permission("water.asset.read", "water", "asset", "read", "Read water assets"),
  permission("water.asset.manage", "water", "asset", "manage", "Manage water assets"),
  permission("water.maintenance.read", "water", "maintenance", "read", "Read water maintenance"),
  permission("water.maintenance.manage", "water", "maintenance", "manage", "Manage water maintenance"),
  permission("water.inspection.read", "water", "inspection", "read", "Read water inspections"),
  permission("water.inspection.approve", "water", "inspection", "approve", "Approve water inspections"),

  // Sanitation.
  permission("sanitation.scheme.read", "sanitation", "scheme", "read", "Read sanitation schemes"),
  permission("sanitation.scheme.manage", "sanitation", "scheme", "manage", "Manage sanitation schemes"),
  permission("sanitation.asset.read", "sanitation", "asset", "read", "Read sanitation assets"),
  permission("sanitation.asset.manage", "sanitation", "asset", "manage", "Manage sanitation assets"),
  permission(
    "sanitation.maintenance.manage",
    "sanitation",
    "maintenance",
    "manage",
    "Manage sanitation maintenance",
  ),
  permission(
    "sanitation.inspection.read",
    "sanitation",
    "inspection",
    "read",
    "Read sanitation inspections",
  ),
  permission(
    "sanitation.inspection.approve",
    "sanitation",
    "inspection",
    "approve",
    "Approve sanitation inspections",
  ),

  // Monitoring.
  permission("monitoring.milestone.read", "monitoring", "milestone", "read", "Read milestones"),
  permission("monitoring.milestone.manage", "monitoring", "milestone", "manage", "Manage milestones"),
  permission("monitoring.progress.manage", "monitoring", "progress", "manage", "Record progress"),
  permission("monitoring.inspection.read", "monitoring", "inspection", "read", "Read field inspections"),
  permission(
    "monitoring.inspection.manage",
    "monitoring",
    "inspection",
    "manage",
    "Manage field inspections",
  ),
  permission(
    "monitoring.inspection.approve",
    "monitoring",
    "inspection",
    "approve",
    "Approve field inspections",
  ),
  permission("monitoring.kpi.manage", "monitoring", "kpi", "manage", "Manage KPIs"),
  permission("monitoring.report.read", "monitoring", "report", "read", "Read reports"),
  permission("monitoring.report.publish", "monitoring", "report", "publish", "Publish reports"),

  // Finance.
  permission("finance.funding.read", "finance", "funding", "read", "Read funding sources"),
  permission("finance.funding.manage", "finance", "funding", "manage", "Manage funding sources"),
  permission("finance.budget.read", "finance", "budget", "read", "Read budgets"),
  permission("finance.budget.manage", "finance", "budget", "manage", "Manage budgets"),
  permission("finance.budget.approve", "finance", "budget", "approve", "Approve budgets"),
  permission("finance.expenditure.read", "finance", "expenditure", "read", "Read expenditures"),
  permission("finance.expenditure.manage", "finance", "expenditure", "manage", "Manage expenditures"),
  permission("finance.expenditure.approve", "finance", "expenditure", "approve", "Approve expenditures"),
  permission("finance.report.read", "finance", "report", "read", "Read finance reports"),

  // Procurement and contractors.
  permission("procurement.plan.read", "finance", "plan", "read", "Read procurement plans"),
  permission("procurement.plan.manage", "finance", "plan", "manage", "Manage procurement plans"),
  permission("procurement.tender.read", "finance", "tender", "read", "Read tenders"),
  permission("procurement.tender.manage", "finance", "tender", "manage", "Manage tenders"),
  permission("procurement.tender.award", "finance", "tender", "award", "Award tenders"),
  permission("procurement.contract.read", "finance", "contract", "read", "Read contracts"),
  permission("procurement.contract.manage", "finance", "contract", "manage", "Manage contracts"),
  permission("procurement.contractor.read", "finance", "contractor", "read", "Read contractors"),
  permission("procurement.contractor.manage", "finance", "contractor", "manage", "Manage contractors"),

  // GIS.
  permission("gis.layer.read", "gis", "layer", "read", "Read GIS layers"),
  permission("gis.savedview.manage", "gis", "savedview", "manage", "Manage saved views"),
  permission("gis.export", "gis", "export", "export", "Export GIS data"),

  // Reporting (shared across applications).
  permission("report.read", "admin", "report", "read", "Read reports"),
  permission("report.export", "admin", "report", "export", "Export reports"),
];

export const PERMISSION_KEYS = PERMISSIONS.map((entry) => entry.key);

export const APP_ACCESS_PERMISSIONS: Record<AppKey, string> = {
  admin: "app.admin.access",
  water: "app.water.access",
  sanitation: "app.sanitation.access",
  villages: "app.villages.access",
  monitoring: "app.monitoring.access",
  finance: "app.finance.access",
  gis: "app.gis.access",
};

export const SYSTEM_ROLE_KEYS = [
  "SUPER_ADMIN",
  "SYSTEM_ADMIN",
  "PROJECT_DIRECTOR",
  "COMPONENT_MANAGER_WATER",
  "COMPONENT_MANAGER_SANITATION",
  "DISTRICT_OFFICER",
  "UC_OFFICER",
  "FIELD_INSPECTOR",
  "DATA_ENTRY_OPERATOR",
  "FINANCE_OFFICER",
  "PROCUREMENT_OFFICER",
  "GIS_ANALYST",
  "AUDITOR",
  "EXECUTIVE_VIEWER",
] as const;

export type SystemRoleKey = (typeof SYSTEM_ROLE_KEYS)[number];
