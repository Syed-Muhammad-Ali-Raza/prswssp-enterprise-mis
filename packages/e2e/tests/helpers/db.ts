import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const apiDir = path.resolve(here, "../../../../apps/api");
const { PrismaClient } = require(require.resolve("@prisma/client", { paths: [apiDir] }));
const argon2 = require(require.resolve("argon2", { paths: [apiDir] }));

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://prswssp:prswssp@localhost:5432/prswssp?schema=public";

export const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });

const APP_ACCESS_KEYS = [
  "app.admin.access",
  "app.water.access",
  "app.sanitation.access",
  "app.villages.access",
  "app.monitoring.access",
  "app.finance.access",
  "app.gis.access",
];

export async function ensureBootstrapAdmin(input: {
  email: string;
  password: string;
  roleKey?: string;
}) {
  const roleKey = input.roleKey ?? "E2E_ALL_APPS";
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  const adminApp = await prisma.application.findUnique({ where: { key: "admin" } });
  if (!adminApp) throw new Error("Application 'admin' not found. Did you run db:seed?");

  // Ensure an E2E role that can access all applications (test-only; not a system role).
  const role = await prisma.role.upsert({
    where: { key: roleKey },
    update: { name: "E2E All Apps", isSystem: false, applicationId: adminApp.id },
    create: {
      key: roleKey,
      name: "E2E All Apps",
      description: "E2E test role with access to all applications.",
      isSystem: false,
      applicationId: adminApp.id,
    },
  });

  const permissions = await prisma.permission.findMany({
    where: { key: { in: APP_ACCESS_KEYS } },
    select: { id: true, key: true },
  });
  const found = new Set(permissions.map((p: { key: string }) => p.key));
  const missing = APP_ACCESS_KEYS.filter((k) => !found.has(k));
  if (missing.length > 0) {
    throw new Error(`Missing seeded permissions: ${missing.join(", ")}. Did you run db:seed?`);
  }

  for (const permission of permissions as Array<{ id: string }>) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
      update: {},
      create: { roleId: role.id, permissionId: permission.id },
    });
  }

  const existing = await prisma.user.findFirst({ where: { email: input.email, deletedAt: null } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        passwordHash,
        status: "ACTIVE",
        mustChangePassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        deletedAt: null,
        authzVersion: { increment: 1 },
      },
    });
    const assignment = await prisma.userRoleAssignment.findFirst({
      where: { userId: existing.id, roleId: role.id, scopeType: "GLOBAL", scopeId: null },
    });
    if (!assignment) {
      await prisma.userRoleAssignment.create({
        data: { userId: existing.id, roleId: role.id, scopeType: "GLOBAL" },
      });
    }
    return existing.id;
  }

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      firstName: "E2E",
      lastName: "Administrator",
      status: "ACTIVE",
      mustChangePassword: false,
      assignments: { create: { roleId: role.id, scopeType: "GLOBAL" } },
    },
  });
  return user.id;
}
