import { Injectable } from "@nestjs/common";
import { Prisma, type AdministrativeUnitType, type ScopeType, type UserStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

@Injectable()
export class AdministrationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(input: { page: number; pageSize: number; q?: string; status?: UserStatus }) {
    const where: Prisma.UserWhereInput = { deletedAt: null, ...(input.status ? { status: input.status } : {}), ...(input.q ? { OR: [{ email: { contains: input.q, mode: "insensitive" } }, { firstName: { contains: input.q, mode: "insensitive" } }, { lastName: { contains: input.q, mode: "insensitive" } }, { username: { contains: input.q, mode: "insensitive" } }] } : {}) };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, orderBy: [{ createdAt: "desc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize, select: { id: true, email: true, username: true, firstName: true, lastName: true, status: true, mustChangePassword: true, lastLoginAt: true, createdAt: true, updatedAt: true } }),
    ]);
    return { total, items };
  }

  findUserById(id: string) {
    return this.prisma.user.findFirst({ where: { id, deletedAt: null }, select: { id: true, email: true, username: true, firstName: true, lastName: true, status: true, mustChangePassword: true, authzVersion: true, failedLoginAttempts: true, lockedUntil: true, lastLoginAt: true, createdAt: true, updatedAt: true, assignments: { orderBy: { createdAt: "desc" }, select: { id: true, scopeType: true, scopeId: true, startsAt: true, endsAt: true, assignedBy: true, createdAt: true, role: { select: { id: true, key: true, name: true, application: { select: { key: true, name: true } } } } } } } });
  }
  findUserByEmail(email: string) { return this.prisma.user.findFirst({ where: { email, deletedAt: null } }); }
  createUser(data: { email: string; username?: string | null; passwordHash: string; firstName: string; lastName: string }) { return this.prisma.user.create({ data: { ...data, username: data.username ?? null, status: "INVITED", mustChangePassword: true }, select: { id: true, email: true, username: true, firstName: true, lastName: true, status: true, mustChangePassword: true, createdAt: true } }); }
  updateUser(id: string, data: { firstName?: string; lastName?: string; username?: string | null }) { return this.prisma.user.update({ where: { id }, data, select: { id: true, email: true, username: true, firstName: true, lastName: true, status: true, mustChangePassword: true, updatedAt: true } }); }
  setUserStatus(id: string, status: UserStatus) { return this.prisma.user.update({ where: { id }, data: { status, ...(status === "ACTIVE" ? { lockedUntil: null, failedLoginAttempts: 0 } : {}), authzVersion: { increment: 1 } }, select: { id: true, status: true, authzVersion: true } }); }

  listRoles() { return this.prisma.role.findMany({ orderBy: [{ isSystem: "desc" }, { name: "asc" }], select: { id: true, key: true, name: true, description: true, isSystem: true, application: { select: { id: true, key: true, name: true } }, permissions: { select: { permission: { select: { key: true, name: true } } } }, _count: { select: { assignments: true } } } }); }
  findRoleById(id: string) { return this.prisma.role.findUnique({ where: { id }, select: { id: true, key: true, name: true, description: true, isSystem: true, application: { select: { id: true, key: true, name: true } }, permissions: { select: { permission: { select: { id: true, key: true, name: true, resource: true, action: true } } }, orderBy: { permission: { key: "asc" } } } } }); }
  createRole(data: { key: string; name: string; description?: string | null; applicationId: string }) { return this.prisma.role.create({ data: { ...data, description: data.description ?? null, isSystem: false } }); }
  updateRole(id: string, data: { name?: string; description?: string | null }) { return this.prisma.role.update({ where: { id }, data }); }
  async replaceRolePermissions(roleId: string, permissionIds: string[]) {
    return this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissionIds.length > 0) await tx.rolePermission.createMany({ data: permissionIds.map((permissionId) => ({ roleId, permissionId })), skipDuplicates: true });
      const affected = await tx.userRoleAssignment.findMany({ where: { roleId, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }, select: { userId: true }, distinct: ["userId"] });
      if (affected.length > 0) await tx.user.updateMany({ where: { id: { in: affected.map((a) => a.userId) } }, data: { authzVersion: { increment: 1 } } });
      return affected.map((a) => a.userId);
    });
  }

  listPermissions() { return this.prisma.permission.findMany({ orderBy: [{ application: { sortOrder: "asc" } }, { resource: "asc" }, { action: "asc" }], select: { id: true, key: true, name: true, description: true, resource: true, action: true, application: { select: { key: true, name: true } } } }); }
  listApplications() { return this.prisma.application.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, key: true, name: true, description: true, baseUrl: true, isActive: true, sortOrder: true } }); }
  findApplicationById(id: string) { return this.prisma.application.findUnique({ where: { id } }); }
  findApplicationByKey(key: string) { return this.prisma.application.findUnique({ where: { key } }); }
  createApplication(data: any) { return this.prisma.application.create({ data }); }
  updateApplication(id: string, data: any) { return this.prisma.application.update({ where: { id }, data }); }

  async dashboardSummary() {
    const [users, activeUsers, lockedUsers, roles, applications, recentAudit] = await this.prisma.$transaction([
      this.prisma.user.count({ where: { deletedAt: null } }), this.prisma.user.count({ where: { deletedAt: null, status: "ACTIVE" } }), this.prisma.user.count({ where: { deletedAt: null, status: "LOCKED" } }), this.prisma.role.count(), this.prisma.application.count({ where: { isActive: true } }), this.prisma.auditLog.count({ where: { occurredAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
    ]);
    return { users, activeUsers, lockedUsers, roles, activeApplications: applications, auditEventsLast24h: recentAudit };
  }

  async listAuditLogs(input: { page: number; pageSize: number; q?: string; actorUserId?: string; action?: string; entityType?: string; entityId?: string; applicationKey?: string; from?: Date; to?: Date }) {
    const where: Prisma.AuditLogWhereInput = { ...(input.actorUserId ? { actorUserId: input.actorUserId } : {}), ...(input.action ? { action: { contains: input.action, mode: "insensitive" } } : {}), ...(input.entityType ? { entityType: { contains: input.entityType, mode: "insensitive" } } : {}), ...(input.entityId ? { entityId: input.entityId } : {}), ...(input.applicationKey ? { applicationKey: input.applicationKey } : {}), ...(input.from || input.to ? { occurredAt: { ...(input.from ? { gte: input.from } : {}), ...(input.to ? { lte: input.to } : {}) } } : {}), ...(input.q ? { OR: [{ action: { contains: input.q, mode: "insensitive" } }, { entityType: { contains: input.q, mode: "insensitive" } }, { actorEmail: { contains: input.q, mode: "insensitive" } }] } : {}) };
    const [total, items] = await this.prisma.$transaction([this.prisma.auditLog.count({ where }), this.prisma.auditLog.findMany({ where, orderBy: { occurredAt: "desc" }, skip: (input.page - 1) * input.pageSize, take: input.pageSize })]);
    return { total, items };
  }
  findAuditLogById(id: string) { return this.prisma.auditLog.findUnique({ where: { id } }); }

  // assignments
  async createAssignment(userId: string, data: { roleId: string; scopeType: ScopeType; scopeId?: string | null; startsAt?: Date; endsAt?: Date | null; assignedBy?: string | null }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.userRoleAssignment.create({ data: { userId, roleId: data.roleId, scopeType: data.scopeType, scopeId: data.scopeId ?? null, startsAt: data.startsAt ?? new Date(), endsAt: data.endsAt ?? null, assignedBy: data.assignedBy ?? null } });
      await tx.user.update({ where: { id: userId }, data: { authzVersion: { increment: 1 } } });
      return created;
    });
  }
  findAssignment(id: string) { return this.prisma.userRoleAssignment.findUnique({ where: { id }, include: { role: { select: { id: true, key: true, application: { select: { key: true } } } } } }); }
  async deleteAssignment(id: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.userRoleAssignment.delete({ where: { id } });
      await tx.user.update({ where: { id: userId }, data: { authzVersion: { increment: 1 } } });
      return { id };
    });
  }

  // admin units
  listAdminUnits(input: { page: number; pageSize: number; q?: string; type?: AdministrativeUnitType; parentId?: string; isActive?: boolean }) {
    const where: Prisma.AdministrativeUnitWhereInput = { deletedAt: null, ...(input.type ? { type: input.type } : {}), ...(input.parentId ? { parentId: input.parentId } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}), ...(input.q ? { name: { contains: input.q, mode: "insensitive" } } : {}) };
    return this.prisma.$transaction([
      this.prisma.administrativeUnit.count({ where }),
      this.prisma.administrativeUnit.findMany({ where, orderBy: [{ type: "asc" }, { name: "asc" }], skip: (input.page - 1) * input.pageSize, take: input.pageSize, include: { parent: { select: { id: true, name: true, type: true } }, _count: { select: { children: true } } } }),
    ]).then(([total, items]) => ({ total, items }));
  }
  findAdminUnit(id: string) { return this.prisma.administrativeUnit.findFirst({ where: { id, deletedAt: null }, include: { parent: { select: { id: true, name: true, type: true, path: true } }, children: { where: { deletedAt: null }, select: { id: true, name: true, type: true } , orderBy: { name: "asc" } } } }); }
  createAdminUnit(data: { name: string; type: AdministrativeUnitType; parentId?: string | null; path: string; depth: number; isActive: boolean }) { return this.prisma.administrativeUnit.create({ data: { name: data.name, type: data.type, parentId: data.parentId ?? null, path: data.path, depth: data.depth, isActive: data.isActive } }); }
  updateAdminUnit(id: string, data: Prisma.AdministrativeUnitUpdateInput) { return this.prisma.administrativeUnit.update({ where: { id }, data }); }
  async moveAdminUnit(id: string, data: { name?: string; isActive?: boolean; parentId: string | null; path: string; depth: number; oldPath: string; newPath: string; newDepth: number }) {
    return this.prisma.$transaction(async (tx) => {
      const descendants = await tx.administrativeUnit.findMany({ where: { deletedAt: null, path: { startsWith: `${data.oldPath}/` } }, select: { id: true, path: true } });
      const updated = await tx.administrativeUnit.update({ where: { id }, data: { ...(data.name !== undefined ? { name: data.name } : {}), ...(data.isActive !== undefined ? { isActive: data.isActive } : {}), parentId: data.parentId, path: data.path, depth: data.depth } });
      for (const d of descendants) {
        const suffix = d.path.slice(data.oldPath.length);
        const updatedPath = `${data.newPath}${suffix}`;
        const depth = updatedPath.split("/").length - 1;
        await tx.administrativeUnit.update({ where: { id: d.id }, data: { path: updatedPath, depth } });
      }
      return { updated, descendantCount: descendants.length };
    });
  }
  async listDescendantIds(id: string) {
    const unit = await this.prisma.administrativeUnit.findUnique({ where: { id }, select: { path: true } });
    if (!unit) return [];
    const rows = await this.prisma.administrativeUnit.findMany({ where: { deletedAt: null, path: { startsWith: `${unit.path}/` } }, select: { id: true, path: true } });
    return rows;
  }

  // settings
  listSettings() { return this.prisma.systemSetting.findMany({ orderBy: { key: "asc" } }); }
  getSetting(key: string) { return this.prisma.systemSetting.findUnique({ where: { key } }); }
  upsertSetting(key: string, value: unknown, description: string | null | undefined, updatedBy: string) {
    return this.prisma.systemSetting.upsert({ where: { key }, create: { key, value: value as any, description: description ?? null, updatedBy }, update: { value: value as any, ...(description !== undefined ? { description } : {}), updatedBy } });
  }

  // effective access
  async effectiveAccess(userId: string) {
    const now = new Date();
    const assignments = await this.prisma.userRoleAssignment.findMany({ where: { userId, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, include: { role: { select: { id: true, key: true, name: true, application: { select: { key: true, name: true } }, permissions: { select: { permission: { select: { key: true, name: true } } } } } } } });
    const permissions = Array.from(new Set(assignments.flatMap((a) => a.role.permissions.map((p) => p.permission.key)))).sort();
    return { userId, assignments, permissions };
  }
}
