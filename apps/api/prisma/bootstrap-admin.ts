import { PrismaClient } from "@prisma/client";
import { z } from "zod";

import { AppException } from "../src/common/app-exception";
import { PasswordService } from "../src/modules/auth/password.service";

const emailSchema = z.string().trim().toLowerCase().email().max(320);

/**
 * Creates the first SUPER_ADMIN account without a hard-coded password.
 *
 * Usage:
 *   BOOTSTRAP_ADMIN_EMAIL=admin@example.pk \
 *   BOOTSTRAP_ADMIN_PASSWORD='<at least 12 characters>' \
 *   pnpm --filter @prswssp/api db:bootstrap-admin
 *
 * Optional:
 *   BOOTSTRAP_ADMIN_FIRST_NAME, BOOTSTRAP_ADMIN_LAST_NAME,
 *   BOOTSTRAP_ADMIN_FORCE=true (allow a second break-glass administrator)
 *
 * The command is idempotent for the same email. It refuses to create another
 * SUPER_ADMIN when one already exists unless force is explicitly requested.
 */
async function main(): Promise<void> {
  const rawEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const force = process.env.BOOTSTRAP_ADMIN_FORCE === "true";

  if (!rawEmail || !password) {
    throw new Error(
      "BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD are required. " +
        "Set them in the environment for this command only; do not store the password in a file.",
    );
  }

  const email = emailSchema.parse(rawEmail);
  const passwords = new PasswordService();
  passwords.validatePolicy(password);

  const firstName = (process.env.BOOTSTRAP_ADMIN_FIRST_NAME ?? "System").trim() || "System";
  const lastName = (process.env.BOOTSTRAP_ADMIN_LAST_NAME ?? "Administrator").trim() || "Administrator";

  const prisma = new PrismaClient();

  try {
    const role = await prisma.role.findUnique({ where: { key: "SUPER_ADMIN" } });

    if (!role) {
      throw new Error("The SUPER_ADMIN role is missing. Run `pnpm db:seed` before bootstrapping.");
    }

    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      if (existing.status === "DEACTIVATED") {
        throw new Error("That email belongs to a deactivated account. Choose another email.");
      }

      const assignment = await prisma.userRoleAssignment.findFirst({
        where: { userId: existing.id, roleId: role.id, scopeType: "GLOBAL", endsAt: null },
      });

      if (assignment) {
        console.log(`Bootstrap administrator ${email} already exists. No changes made.`);
        return;
      }

      await prisma.userRoleAssignment.create({
        data: {
          userId: existing.id,
          roleId: role.id,
          scopeType: "GLOBAL",
          scopeId: null,
        },
      });

      console.log(`Granted the SUPER_ADMIN role to existing user ${email}.`);
      return;
    }

    if (!force) {
      const existingSuperAdmins = await prisma.userRoleAssignment.count({
        where: { roleId: role.id, scopeType: "GLOBAL", endsAt: null },
      });

      if (existingSuperAdmins > 0) {
        throw new Error(
          "A SUPER_ADMIN already exists. Set BOOTSTRAP_ADMIN_FORCE=true only for an approved second administrator.",
        );
      }
    }

    const passwordHash = await passwords.hash(password);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        status: "ACTIVE",
        mustChangePassword: true,
        assignments: {
          create: {
            roleId: role.id,
            scopeType: "GLOBAL",
            scopeId: null,
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        action: "AUTHZ_BOOTSTRAP_ADMIN_CREATED",
        entityType: "user",
        entityId: user.id,
        actorEmail: email,
        metadata: {
          roleKey: "SUPER_ADMIN",
          force,
        },
      },
    });

    console.log(`Created bootstrap administrator ${email}. A password change is required at first login.`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  if (error instanceof AppException) {
    console.error(`Bootstrap failed: ${error.message}`);
  } else if (error instanceof Error) {
    console.error(`Bootstrap failed: ${error.message}`);
  } else {
    console.error("Bootstrap failed with an unknown error.");
  }
  process.exitCode = 1;
});
