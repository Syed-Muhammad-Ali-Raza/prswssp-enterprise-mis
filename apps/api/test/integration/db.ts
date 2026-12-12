import { PrismaClient } from "@prisma/client";

let prisma: PrismaClient | undefined;

export function getTestPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for DB integration tests.");
  }

  prisma ??= new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
  });

  return prisma;
}

export async function resetDatabase(client: PrismaClient): Promise<void> {
  // Ordered for FK safety. Identity and audit tables only.
  await client.auditLog.deleteMany();
  await client.userToken.deleteMany();
  await client.session.deleteMany();
  await client.userRoleAssignment.deleteMany();
  await client.rolePermission.deleteMany();
  await client.user.deleteMany();
  await client.permission.deleteMany();
  await client.role.deleteMany();
  await client.systemSetting.deleteMany();
  await client.administrativeUnit.deleteMany();
  await client.application.deleteMany();
  await client.platformSetting.deleteMany();
}

export async function disconnectTestPrisma(): Promise<void> {
  await prisma?.$disconnect();
  prisma = undefined;
}
