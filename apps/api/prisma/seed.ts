import type { PrismaClient } from "@prisma/client";
import {
  PERMISSIONS,
  type PermissionDefinition,
  type SystemRoleKey,
} from "@prswssp/shared-types";

const SETTINGS = [
  {
    key: "platform.name",
    value: "PRSWSSP Enterprise MIS",
    description: "Display name of the platform.",
  },
  {
    key: "platform.timezone",
    value: "Asia/Karachi",
    description: "Default reporting timezone. All stored timestamps remain UTC.",
  },
  {
    key: "platform.currency",
    value: "PKR",
    description: "Default reporting currency code.",
  },
] as const;

interface ApplicationSeed {
  key: string;
  name: string;
  baseUrl: string;
  sortOrder: number;
}

const APPLICATIONS: readonly ApplicationSeed[] = [
  {
    key: "admin",
    name: "Central Administration",
    baseUrl: "http://localhost:3000",
    sortOrder: 1,
  },
  {
    key: "water",
    name: "Water Supply",
    baseUrl: "http://localhost:3001",
    sortOrder: 2,
  },
  {
    key: "sanitation",
    name: "Sanitation",
    baseUrl: "http://localhost:3002",
    sortOrder: 3,
  },
  {
    key: "villages",
    name: "Village Management",
    baseUrl: "http://localhost:3003",
    sortOrder: 4,
  },
  {
    key: "monitoring",
    name: "Project Monitoring",
    baseUrl: "http://localhost:3004",
    sortOrder: 5,
  },
  {
    key: "finance",
    name: "Finance and Procurement",
    baseUrl: "http://localhost:3005",
    sortOrder: 6,
  },
  {
    key: "gis",
    name: "GIS",
    baseUrl: "http://localhost:3006",
    sortOrder: 7,
  },
];

interface RoleSeed {
  key: SystemRoleKey;
  name: string;
  description: string;
  application: string;
}

const ROLES: readonly RoleSeed[] = [
  {
    key: "SUPER_ADMIN",
    name: "Super Administrator",
    description:
      "Break-glass full access across every application. Requires MFA in production and is tightly audited.",
    application: "admin",
  },
  {
    key: "SYSTEM_ADMIN",
    name: "System Administrator",
    description:
      "Manages users, roles, applications, hierarchy, settings, and audit logs. No financial approval.",
    application: "admin",
  },
  {
    key: "PROJECT_DIRECTOR",
    name: "Project Director",
    description: "Portfolio oversight with milestone, report, and budget approvals.",
    application: "monitoring",
  },
  {
    key: "COMPONENT_MANAGER_WATER",
    name: "Water Component Manager",
    description: "Manages water schemes, assets, maintenance, and inspections.",
    application: "water",
  },
  {
    key: "COMPONENT_MANAGER_SANITATION",
    name: "Sanitation Component Manager",
    description: "Manages sanitation schemes, assets, maintenance, and inspections.",
    application: "sanitation",
  },
  {
    key: "DISTRICT_OFFICER",
    name: "District Officer",
    description:
      "Cross-domain read access with village/monitoring verification and limited approvals for a district.",
    application: "villages",
  },
  {
    key: "UC_OFFICER",
    name: "Union Council Officer",
    description: "Village, household, and beneficiary data entry and verification.",
    application: "villages",
  },
  {
    key: "FIELD_INSPECTOR",
    name: "Field Inspector",
    description: "Records inspections, evidence, and progress for schemes in an assigned area.",
    application: "monitoring",
  },
  {
    key: "DATA_ENTRY_OPERATOR",
    name: "Data Entry Operator",
    description: "Registers villages, households, beneficiaries, and assets for an assigned area.",
    application: "villages",
  },
  {
    key: "FINANCE_OFFICER",
    name: "Finance Officer",
    description: "Prepares budgets, allocations, and expenditures without self-approval.",
    application: "finance",
  },
  {
    key: "PROCUREMENT_OFFICER",
    name: "Procurement Officer",
    description: "Prepares plans, tenders, and contracts without self-award.",
    application: "finance",
  },
  {
    key: "GIS_ANALYST",
    name: "GIS Analyst",
    description: "Manages layers, saved views, and spatial reports.",
    application: "gis",
  },
  {
    key: "AUDITOR",
    name: "Auditor",
    description: "Read-only access to records and audit logs for delegated scope.",
    application: "admin",
  },
  {
    key: "EXECUTIVE_VIEWER",
    name: "Executive Viewer",
    description: "Read-only dashboards and reports across the portfolio.",
    application: "admin",
  },
];

function keysMatching(predicate: (definition: PermissionDefinition) => boolean): string[] {
  return PERMISSIONS.filter(predicate).map((definition) => definition.key);
}

const ROLE_PERMISSIONS: Record<SystemRoleKey, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((definition) => definition.key),
  SYSTEM_ADMIN: [
    ...keysMatching((definition) => definition.key.startsWith("admin.")),
    "app.admin.access",
    "report.read",
    "report.export",
  ],
  PROJECT_DIRECTOR: [
    "app.admin.access",
    "app.monitoring.access",
    "app.finance.access",
    "app.water.access",
    "app.sanitation.access",
    "app.villages.access",
    "app.gis.access",
    "admin.dashboard.read",
    "project.project.read",
    "project.scheme.read",
    "monitoring.milestone.read",
    "monitoring.inspection.read",
    "monitoring.inspection.approve",
    "monitoring.kpi.manage",
    "monitoring.report.read",
    "monitoring.report.publish",
    "finance.budget.read",
    "finance.budget.approve",
    "finance.expenditure.read",
    "finance.expenditure.approve",
    "finance.report.read",
    "village.village.read",
    "water.scheme.read",
    "sanitation.scheme.read",
    "gis.layer.read",
    "report.read",
    "report.export",
  ],
  COMPONENT_MANAGER_WATER: [
    "app.water.access",
    "app.monitoring.access",
    "project.scheme.read",
    "water.scheme.read",
    "water.scheme.manage",
    "water.asset.read",
    "water.asset.manage",
    "water.maintenance.read",
    "water.maintenance.manage",
    "water.inspection.read",
    "water.inspection.approve",
    "monitoring.milestone.read",
    "monitoring.progress.manage",
    "monitoring.inspection.read",
    "report.read",
  ],
  COMPONENT_MANAGER_SANITATION: [
    "app.sanitation.access",
    "app.monitoring.access",
    "project.scheme.read",
    "sanitation.scheme.read",
    "sanitation.scheme.manage",
    "sanitation.asset.read",
    "sanitation.asset.manage",
    "sanitation.maintenance.manage",
    "sanitation.inspection.read",
    "sanitation.inspection.approve",
    "monitoring.milestone.read",
    "monitoring.progress.manage",
    "monitoring.inspection.read",
    "report.read",
  ],
  DISTRICT_OFFICER: [
    "app.villages.access",
    "app.monitoring.access",
    "app.water.access",
    "app.sanitation.access",
    "village.village.read",
    "village.household.read",
    "village.community.read",
    "beneficiary.beneficiary.read",
    "project.project.read",
    "project.scheme.read",
    "monitoring.milestone.read",
    "monitoring.inspection.read",
    "monitoring.inspection.approve",
    "monitoring.report.read",
    "water.scheme.read",
    "water.inspection.read",
    "sanitation.scheme.read",
    "sanitation.inspection.read",
    "report.read",
  ],
  UC_OFFICER: [
    "app.villages.access",
    "app.monitoring.access",
    "village.village.read",
    "village.village.manage",
    "village.household.read",
    "village.household.manage",
    "village.community.read",
    "village.community.manage",
    "beneficiary.beneficiary.read",
    "beneficiary.beneficiary.manage",
    "beneficiary.enrollment.manage",
    "monitoring.progress.manage",
    "report.read",
  ],
  FIELD_INSPECTOR: [
    "app.water.access",
    "app.sanitation.access",
    "app.monitoring.access",
    "water.scheme.read",
    "water.inspection.read",
    "sanitation.scheme.read",
    "sanitation.inspection.read",
    "monitoring.milestone.read",
    "monitoring.progress.manage",
    "monitoring.inspection.read",
    "monitoring.inspection.manage",
  ],
  DATA_ENTRY_OPERATOR: [
    "app.villages.access",
    "village.village.read",
    "village.village.manage",
    "village.household.read",
    "village.household.manage",
    "village.community.read",
    "beneficiary.beneficiary.read",
    "beneficiary.beneficiary.manage",
    "beneficiary.enrollment.manage",
  ],
  FINANCE_OFFICER: [
    "app.finance.access",
    "finance.funding.read",
    "finance.funding.manage",
    "finance.budget.read",
    "finance.budget.manage",
    "finance.expenditure.read",
    "finance.expenditure.manage",
    "finance.report.read",
    "procurement.plan.read",
    "procurement.tender.read",
    "procurement.contract.read",
    "report.read",
  ],
  PROCUREMENT_OFFICER: [
    "app.finance.access",
    "procurement.plan.read",
    "procurement.plan.manage",
    "procurement.tender.read",
    "procurement.tender.manage",
    "procurement.contract.read",
    "procurement.contract.manage",
    "procurement.contractor.read",
    "procurement.contractor.manage",
    "finance.budget.read",
    "finance.expenditure.read",
    "report.read",
  ],
  GIS_ANALYST: [
    "app.gis.access",
    "app.monitoring.access",
    "gis.layer.read",
    "gis.savedview.manage",
    "gis.export",
    "project.project.read",
    "project.scheme.read",
    "report.read",
  ],
  AUDITOR: [
    "app.admin.access",
    "app.villages.access",
    "app.monitoring.access",
    "app.water.access",
    "app.sanitation.access",
    "app.finance.access",
    "app.gis.access",
    "admin.dashboard.read",
    "admin.audit.read",
    "admin.user.read",
    "admin.role.read",
    "admin.permission.read",
    "admin.application.read",
    "admin.hierarchy.read",
    "village.village.read",
    "village.household.read",
    "beneficiary.beneficiary.read",
    "project.project.read",
    "project.scheme.read",
    "water.scheme.read",
    "sanitation.scheme.read",
    "monitoring.milestone.read",
    "monitoring.inspection.read",
    "monitoring.report.read",
    "finance.budget.read",
    "finance.expenditure.read",
    "finance.report.read",
    "procurement.plan.read",
    "procurement.tender.read",
    "procurement.contract.read",
    "gis.layer.read",
    "report.read",
    "report.export",
  ],
  EXECUTIVE_VIEWER: [
    "app.admin.access",
    "app.villages.access",
    "app.monitoring.access",
    "app.water.access",
    "app.sanitation.access",
    "app.finance.access",
    "app.gis.access",
    "admin.dashboard.read",
    "village.village.read",
    "project.project.read",
    "project.scheme.read",
    "monitoring.milestone.read",
    "monitoring.report.read",
    "water.scheme.read",
    "sanitation.scheme.read",
    "finance.budget.read",
    "finance.report.read",
    "gis.layer.read",
    "report.read",
    "report.export",
  ],
};

/**
 * Idempotent reference seed for the platform and identity schemas.
 * Demo or business records must never be seeded in production.
 */
export async function seed(prisma: PrismaClient): Promise<void> {
  for (const setting of SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: {
        value: setting.value,
        description: setting.description,
      },
      create: {
        key: setting.key,
        value: setting.value,
        description: setting.description,
      },
    });
  }

  for (const application of APPLICATIONS) {
    await prisma.application.upsert({
      where: { key: application.key },
      update: {
        name: application.name,
        baseUrl: application.baseUrl,
        sortOrder: application.sortOrder,
        isActive: true,
      },
      create: {
        key: application.key,
        name: application.name,
        baseUrl: application.baseUrl,
        sortOrder: application.sortOrder,
        isActive: true,
      },
    });
  }

  const applicationRecords = await prisma.application.findMany({
    select: { id: true, key: true },
  });
  const applicationIds = new Map(
    applicationRecords.map((application) => [application.key, application.id]),
  );

  const permissionApplicationMismatch = PERMISSIONS.filter(
    (definition) => !applicationIds.has(definition.application),
  );
  if (permissionApplicationMismatch.length > 0) {
    throw new Error(
      `Permission catalog references unknown applications: ${permissionApplicationMismatch
        .map((definition) => definition.key)
        .join(", ")}`,
    );
  }

  for (const definition of PERMISSIONS) {
    const applicationId = applicationIds.get(definition.application);
    if (!applicationId) {
      throw new Error(`Missing application for permission ${definition.key}.`);
    }

    await prisma.permission.upsert({
      where: { key: definition.key },
      update: {
        name: definition.name,
        resource: definition.resource,
        action: definition.action,
        applicationId,
      },
      create: {
        key: definition.key,
        name: definition.name,
        resource: definition.resource,
        action: definition.action,
        applicationId,
      },
    });
  }

  const permissionRecords = await prisma.permission.findMany({
    select: { id: true, key: true },
  });
  const permissionIds = new Map(
    permissionRecords.map((permission) => [permission.key, permission.id]),
  );

  for (const role of ROLES) {
    const applicationId = applicationIds.get(role.application);
    if (!applicationId) {
      throw new Error(`Missing application for role ${role.key}.`);
    }

    const roleRecord = await prisma.role.upsert({
      where: { key: role.key },
      update: {
        name: role.name,
        description: role.description,
        applicationId,
        isSystem: true,
      },
      create: {
        key: role.key,
        name: role.name,
        description: role.description,
        applicationId,
        isSystem: true,
      },
    });

    const expectedPermissions = ROLE_PERMISSIONS[role.key];
    const missing = expectedPermissions.filter((key) => !permissionIds.has(key));
    if (missing.length > 0) {
      throw new Error(`Role ${role.key} references unknown permissions: ${missing.join(", ")}`);
    }

    await prisma.rolePermission.deleteMany({ where: { roleId: roleRecord.id } });
    await prisma.rolePermission.createMany({
      data: expectedPermissions.map((key) => ({
        roleId: roleRecord.id,
        permissionId: permissionIds.get(key) as string,
      })),
      skipDuplicates: true,
    });
  }

  console.log(
    `Seeded ${SETTINGS.length} settings, ${APPLICATIONS.length} applications, ${PERMISSIONS.length} permissions, and ${ROLES.length} system roles.`,
  );
}

async function main(): Promise<void> {
  const { PrismaClient: PrismaClientConstructor } = await import("@prisma/client");
  const prisma = new PrismaClientConstructor();

  try {
    await seed(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.env.NODE_ENV !== "test") {
  void main().catch((error: unknown) => {
    console.error("Seeding failed:", error);
    process.exitCode = 1;
  });
}
