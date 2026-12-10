import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { AppException } from "../../common/app-exception";
import { randomOpaqueToken, sha256 } from "../../common/crypto";
import type { AuthContext } from "../../common/auth/auth-context";
import type { AppConfig } from "../../config/env";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { IdentityRepository } from "../auth/identity.repository";
import { MailService } from "../auth/mail.service";
import { PasswordService } from "../auth/password.service";
import { AdministrationRepository } from "./administration.repository";
import type { AuditLogQueryDto, CreateAssignmentDto, CreateAdminUnitDto, CreateApplicationDto, CreateRoleDto, CreateUserDto, UpdateAdminUnitDto, UpdateApplicationDto, UpdateRoleDto, UpdateUserDto, UpsertSettingDto } from "./dto/admin.dto";
import type { RequestContext } from "../auth/auth.types";

const UNIT_PARENT: Record<string, string | null> = { PROVINCE: null, DIVISION: "PROVINCE", DISTRICT: "DIVISION", TEHSIL: "DISTRICT", UNION_COUNCIL: "TEHSIL" };

@Injectable()
export class AdministrationService {
  private readonly config: AppConfig;
  constructor(configService: ConfigService, private readonly repo: AdministrationRepository, private readonly identity: IdentityRepository, private readonly passwords: PasswordService, private readonly audit: AuditService, private readonly mail: MailService, private readonly auth: AuthService) {
    const config = configService.get<AppConfig>("app");
    if (!config) throw new Error("Application configuration was not loaded.");
    this.config = config;
  }

  async dashboard() { return this.repo.dashboardSummary(); }

  async listUsers(query: { page: number; pageSize: number; q?: string; status?: any }) {
    const { total, items } = await this.repo.listUsers(query);
    return { data: items, metaShape: { page: query.page, pageSize: query.pageSize, total } };
  }

  async getUser(id: string) {
    const user = await this.repo.findUserById(id);
    if (!user) throw AppException.notFound("The requested user was not found.");
    return user;
  }

  async createUser(input: CreateUserDto, actor: AuthContext, request: RequestContext) {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) throw AppException.conflict("CONFLICT", "A user with this email already exists.");
    const passwordHash = await this.passwords.hash(randomOpaqueToken(24));
    const user = await this.repo.createUser({ ...input, passwordHash });
    const token = randomOpaqueToken(32);
    await this.identity.createUserToken({ userId: user.id, type: "INVITATION", tokenHash: sha256(token), expiresAt: new Date(Date.now() + this.config.authPasswordResetTtlMinutes * 60 * 1000) });
    const resetUrl = `${this.config.adminPortalUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.mail.sendPasswordReset(user.email, resetUrl);
    await this.audit.record({ action: "ADMIN_USER_CREATED", entityType: "user", entityId: user.id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { email: user.email }, ...request });
    return { user, invitation: this.config.authExposeResetToken ? { resetToken: token } : { sent: true } };
  }

  async updateUser(id: string, input: UpdateUserDto, actor: AuthContext, request: RequestContext) {
    if (!(await this.repo.findUserById(id))) throw AppException.notFound("The requested user was not found.");
    const user = await this.repo.updateUser(id, input);
    await this.audit.record({ action: "ADMIN_USER_UPDATED", entityType: "user", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { fields: Object.keys(input) }, ...request });
    return user;
  }

  async activateUser(id: string, actor: AuthContext, request: RequestContext) { return this.setStatus(id, "ACTIVE", "ADMIN_USER_ACTIVATED", actor, request); }
  async deactivateUser(id: string, actor: AuthContext, request: RequestContext) {
    const result = await this.setStatus(id, "DEACTIVATED", "ADMIN_USER_DEACTIVATED", actor, request);
    await this.identity.revokeAllForUser(id); this.auth.invalidateUserSessions(id); return result;
  }

  async adminResetPassword(id: string, actor: AuthContext, request: RequestContext) {
    const user = await this.repo.findUserById(id);
    if (!user) throw AppException.notFound("The requested user was not found.");
    const token = randomOpaqueToken(32);
    await this.identity.createUserToken({ userId: id, type: "PASSWORD_RESET", tokenHash: sha256(token), expiresAt: new Date(Date.now() + this.config.authPasswordResetTtlMinutes * 60 * 1000) });
    await this.mail.sendPasswordReset(user.email, `${this.config.adminPortalUrl}/reset-password?token=${encodeURIComponent(token)}`);
    await this.audit.record({ action: "ADMIN_USER_PASSWORD_RESET_TRIGGERED", entityType: "user", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", ...request });
    return this.config.authExposeResetToken ? { message: "Reset link generated.", resetToken: token } : { message: "If delivery is configured, a reset link has been sent." };
  }

  private async setStatus(id: string, status: "ACTIVE" | "DEACTIVATED", action: string, actor: AuthContext, request: RequestContext) {
    const existing = await this.repo.findUserById(id);
    if (!existing) throw AppException.notFound("The requested user was not found.");
    const updated = await this.repo.setUserStatus(id, status);
    this.auth.invalidateUserSessions(id);
    await this.audit.record({ action, entityType: "user", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { from: existing.status, to: status }, ...request });
    return updated;
  }

  // assignments (no unlock)
  async createAssignment(userId: string, input: CreateAssignmentDto, actor: AuthContext, request: RequestContext) {
    const user = await this.repo.findUserById(userId);
    if (!user) throw AppException.notFound("The requested user was not found.");
    const role = await this.repo.findRoleById(input.roleId);
    if (!role) throw AppException.notFound("The requested role was not found.");
    if (input.scopeType === "GLOBAL" && input.scopeId) throw AppException.badRequest("VALIDATION_ERROR", "GLOBAL scope must not include scopeId.");
    if (input.scopeType !== "GLOBAL" && !input.scopeId) throw AppException.badRequest("VALIDATION_ERROR", "scopeId is required for non-global scope.");
    if (input.scopeType === "ADMINISTRATIVE_UNIT") {
      const unit = input.scopeId ? await this.repo.findAdminUnit(input.scopeId) : null;
      if (!unit) throw AppException.badRequest("VALIDATION_ERROR", "scopeId must reference an existing administrative unit.");
    }
    if (input.scopeType === "SCHEME") throw AppException.badRequest("VALIDATION_ERROR", "Scheme scope assignment is not available until the Projects/Water scheme module exists.");
    const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsAt = input.endsAt ? new Date(input.endsAt) : null;
    if (endsAt && endsAt <= startsAt) throw AppException.badRequest("VALIDATION_ERROR", "endsAt must be after startsAt.");
    const created = await this.repo.createAssignment(userId, { roleId: input.roleId, scopeType: input.scopeType as any, scopeId: input.scopeId ?? null, startsAt, endsAt, assignedBy: actor.user.id });
    this.auth.invalidateUserSessions(userId);
    await this.audit.record({ action: "ADMIN_USER_ROLE_ASSIGNED", entityType: "user_role_assignment", entityId: created.id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { userId, roleId: input.roleId, scopeType: input.scopeType, scopeId: input.scopeId ?? null }, ...request });
    return created;
  }
  async removeAssignment(userId: string, assignmentId: string, actor: AuthContext, request: RequestContext) {
    const assignment = await this.repo.findAssignment(assignmentId);
    if (!assignment || assignment.userId !== userId) throw AppException.notFound("The requested assignment was not found.");
    await this.repo.deleteAssignment(assignmentId, userId);
    this.auth.invalidateUserSessions(userId);
    await this.audit.record({ action: "ADMIN_USER_ROLE_REMOVED", entityType: "user_role_assignment", entityId: assignmentId, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { userId, roleId: assignment.roleId }, ...request });
    return { id: assignmentId, removed: true };
  }

  async listRoles() { return this.repo.listRoles(); }
  async getRole(id: string) { const role = await this.repo.findRoleById(id); if (!role) throw AppException.notFound("The requested role was not found."); return role; }
  async createRole(input: CreateRoleDto, actor: AuthContext, request: RequestContext) {
    const app = await this.repo.findApplicationById(input.applicationId);
    if (!app) throw AppException.badRequest("VALIDATION_ERROR", "applicationId is invalid.");
    const role = await this.repo.createRole(input);
    await this.audit.record({ action: "ADMIN_ROLE_CREATED", entityType: "role", entityId: role.id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { key: role.key }, ...request });
    return role;
  }
  async updateRole(id: string, input: UpdateRoleDto, actor: AuthContext, request: RequestContext) {
    const existing = await this.repo.findRoleById(id); if (!existing) throw AppException.notFound("The requested role was not found.");
    if (existing.isSystem && input.name && input.name !== existing.name) throw AppException.badRequest("VALIDATION_ERROR", "System role name cannot be changed.");
    const role = await this.repo.updateRole(id, input);
    await this.audit.record({ action: "ADMIN_ROLE_UPDATED", entityType: "role", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { fields: Object.keys(input) }, ...request });
    return role;
  }
  async replaceRolePermissions(roleId: string, permissionIds: string[], actor: AuthContext, request: RequestContext) {
    const role = await this.repo.findRoleById(roleId); if (!role) throw AppException.notFound("The requested role was not found.");
    const affectedUserIds = await this.repo.replaceRolePermissions(roleId, permissionIds);
    for (const userId of affectedUserIds) this.auth.invalidateUserSessions(userId);
    await this.audit.record({ action: "ADMIN_ROLE_PERMISSIONS_REPLACED", entityType: "role", entityId: roleId, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { permissionCount: permissionIds.length, affectedUsers: affectedUserIds.length }, ...request });
    return { roleId, permissionCount: permissionIds.length, affectedUsers: affectedUserIds.length };
  }

  async listPermissions() { return this.repo.listPermissions(); }
  async listApplications() { return this.repo.listApplications(); }
  async createApplication(input: CreateApplicationDto, actor: AuthContext, request: RequestContext) {
    if (await this.repo.findApplicationByKey(input.key)) throw AppException.conflict("CONFLICT", "Application key already exists.");
    const app = await this.repo.createApplication({ ...input, description: input.description ?? null, baseUrl: input.baseUrl ?? null, isActive: input.isActive ?? true, sortOrder: input.sortOrder ?? 0 });
    await this.audit.record({ action: "ADMIN_APPLICATION_CREATED", entityType: "application", entityId: app.id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { key: app.key }, ...request });
    return app;
  }
  async updateApplication(id: string, input: UpdateApplicationDto, actor: AuthContext, request: RequestContext) {
    const existing = await this.repo.findApplicationById(id); if (!existing) throw AppException.notFound("The requested application was not found.");
    const app = await this.repo.updateApplication(id, input);
    await this.audit.record({ action: "ADMIN_APPLICATION_UPDATED", entityType: "application", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { fields: Object.keys(input) }, ...request });
    return app;
  }

  async listAuditLogs(query: AuditLogQueryDto) { const { total, items } = await this.repo.listAuditLogs({ ...query, from: query.from ? new Date(query.from) : undefined, to: query.to ? new Date(query.to) : undefined }); return { data: items, metaShape: { page: query.page, pageSize: query.pageSize, total } }; }
  async getAuditLog(id: string) { const item = await this.repo.findAuditLogById(id); if (!item) throw AppException.notFound("The requested audit log entry was not found."); return item; }

  // admin units + cycle-safe move
  async listAdminUnits(query: any) { const { total, items } = await this.repo.listAdminUnits(query); return { data: items, metaShape: { page: query.page, pageSize: query.pageSize, total } }; }
  async getAdminUnit(id: string) { const unit = await this.repo.findAdminUnit(id); if (!unit) throw AppException.notFound("The requested administrative unit was not found."); return unit; }
  async createAdminUnit(input: CreateAdminUnitDto, actor: AuthContext, request: RequestContext) {
    const parent = input.parentId ? await this.repo.findAdminUnit(input.parentId) : null;
    if (input.parentId && !parent) throw AppException.badRequest("VALIDATION_ERROR", "parentId is invalid.");
    const expectedParentType = UNIT_PARENT[input.type];
    if (expectedParentType === null && input.parentId) throw AppException.badRequest("VALIDATION_ERROR", "PROVINCE cannot have a parent.");
    if (expectedParentType !== null && !parent) throw AppException.badRequest("VALIDATION_ERROR", `${input.type} requires a ${expectedParentType} parent.`);
    if (parent && parent.type !== expectedParentType) throw AppException.badRequest("VALIDATION_ERROR", `${input.type} must be under ${expectedParentType}.`);
    const depth = parent ? parent.depth + 1 : 0;
    const tempPath = "pending";
    const created = await this.repo.createAdminUnit({ name: input.name, type: input.type as any, parentId: input.parentId ?? null, path: tempPath, depth, isActive: input.isActive ?? true });
    const path = parent ? `${parent.path}/${created.id}` : created.id;
    const final = await this.repo.updateAdminUnit(created.id, { path });
    await this.audit.record({ action: "ADMIN_UNIT_CREATED", entityType: "administrative_unit", entityId: created.id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { type: input.type, parentId: input.parentId ?? null }, ...request });
    return final;
  }
  async updateAdminUnit(id: string, input: UpdateAdminUnitDto, actor: AuthContext, request: RequestContext) {
    const unit = await this.repo.findAdminUnit(id); if (!unit) throw AppException.notFound("The requested administrative unit was not found.");
    const data: any = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.isActive !== undefined) data.isActive = input.isActive;
    if (input.parentId !== undefined) {
      const parent = input.parentId ? await this.repo.findAdminUnit(input.parentId) : null;
      if (input.parentId && !parent) throw AppException.badRequest("VALIDATION_ERROR", "parentId is invalid.");
      const expectedParentType = UNIT_PARENT[unit.type];
      if (expectedParentType === null && input.parentId) throw AppException.badRequest("VALIDATION_ERROR", "PROVINCE cannot have a parent.");
      if (expectedParentType !== null && !parent) throw AppException.badRequest("VALIDATION_ERROR", `${unit.type} requires a ${expectedParentType} parent.`);
      if (parent && parent.type !== expectedParentType) throw AppException.badRequest("VALIDATION_ERROR", `${unit.type} must be under ${expectedParentType}.`);
      if (input.parentId === id) throw AppException.badRequest("VALIDATION_ERROR", "A unit cannot be its own parent.");
      if (parent && (parent.path === unit.path || parent.path.startsWith(`${unit.path}/`))) throw AppException.badRequest("VALIDATION_ERROR", "Cannot move a unit under its own descendant.");
      const newPath = parent ? `${parent.path}/${id}` : id;
      const newDepth = parent ? parent.depth + 1 : 0;
      const moved = await this.repo.moveAdminUnit(id, { name: data.name, isActive: data.isActive, parentId: input.parentId ?? null, path: newPath, depth: newDepth, oldPath: unit.path, newPath, newDepth });
      await this.audit.record({ action: "ADMIN_UNIT_UPDATED", entityType: "administrative_unit", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { fields: Object.keys(input), descendantsUpdated: moved.descendantCount }, ...request });
      return this.repo.findAdminUnit(id);
    }
    const updated = await this.repo.updateAdminUnit(id, data);
    await this.audit.record({ action: "ADMIN_UNIT_UPDATED", entityType: "administrative_unit", entityId: id, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { fields: Object.keys(input) }, ...request });
    return updated;
  }

  // settings
  async listSettings() { return this.repo.listSettings(); }
  async getSetting(key: string) { const s = await this.repo.getSetting(key); if (!s) throw AppException.notFound("The requested setting was not found."); return s; }
  async upsertSetting(key: string, input: UpsertSettingDto, actor: AuthContext, request: RequestContext) {
    const existing = await this.repo.getSetting(key);
    const saved = await this.repo.upsertSetting(key, input.value, input.description, actor.user.id);
    await this.audit.record({ action: existing ? "ADMIN_SETTING_UPDATED" : "ADMIN_SETTING_CREATED", entityType: "system_setting", entityId: null, actorUserId: actor.user.id, actorEmail: actor.user.email, applicationKey: "admin", metadata: { key }, ...request });
    return saved;
  }

  async effectiveAccess(userId: string) {
    const user = await this.repo.findUserById(userId); if (!user) throw AppException.notFound("The requested user was not found.");
    return this.repo.effectiveAccess(userId);
  }
}
