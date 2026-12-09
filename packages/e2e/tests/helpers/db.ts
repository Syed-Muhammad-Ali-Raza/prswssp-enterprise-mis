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

export async function ensureBootstrapAdmin(input: {
  email: string;
  password: string;
  roleKey?: string;
}) {
  const roleKey = input.roleKey ?? "SYSTEM_ADMIN";
  const role = await prisma.role.findUnique({ where: { key: roleKey } });
  if (!role) throw new Error(`Role not found: ${roleKey}. Did you run db:seed?`);

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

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
      firstName: "System",
      lastName: "Administrator",
      status: "ACTIVE",
      mustChangePassword: false,
      assignments: { create: { roleId: role.id, scopeType: "GLOBAL" } },
    },
  });
  return user.id;
}
