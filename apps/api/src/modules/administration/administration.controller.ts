import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";

import type { AuthContext } from "../../common/auth/auth-context";
import { CurrentAuth, RequirePermissions } from "../../common/auth/decorators";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import type { RequestContext } from "../auth/auth.types";
import { AdministrationService } from "./administration.service";
import { adminUnitIdParamsSchema, adminUnitListQuerySchema, adminUserListQuerySchema, appIdParamsSchema, assignmentIdParamsSchema, auditLogIdParamsSchema, auditLogQuerySchema, createAdminUnitSchema, createApplicationSchema, createAssignmentSchema, createRoleSchema, createUserSchema, replacePermissionsSchema, roleIdParamsSchema, settingKeyParamsSchema, updateAdminUnitSchema, updateApplicationSchema, updateRoleSchema, updateUserSchema, upsertSettingSchema, userIdParamsSchema, type AdminUnitListQueryDto, type AdminUserListQueryDto, type AssignmentIdParamsDto, type AuditLogIdParamsDto, type AuditLogQueryDto, type CreateAdminUnitDto, type CreateApplicationDto, type CreateAssignmentDto, type CreateRoleDto, type CreateUserDto, type ReplacePermissionsDto, type RoleIdParamsDto, type UpdateAdminUnitDto, type UpdateApplicationDto, type UpdateRoleDto, type UpdateUserDto, type UpsertSettingDto, type UserIdParamsDto } from "./dto/admin.dto";

function requestContext(request: Request): RequestContext { return { ip: request.ip ?? null, userAgent: request.get("user-agent")?.slice(0, 512) ?? null, requestId: request.requestId }; }
function paged<T>(items: T[], total: number, page: number, pageSize: number, requestId: string) { return { data: items, meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), requestId, timestamp: new Date().toISOString() } }; }

@ApiTags("Administration")
@ApiCookieAuth("prswssp_at")
@Controller("admin")
export class AdministrationController {
  constructor(private readonly service: AdministrationService) {}

  @Get("dashboard/summary") @RequirePermissions("app.admin.access", "admin.dashboard.read") @ApiOperation({ summary: "Admin dashboard summary counts." }) dashboard() { return this.service.dashboard(); }

  @Get("users") @RequirePermissions("app.admin.access", "admin.user.read") @ApiOperation({ summary: "List users." })
  async listUsers(@Query(new ZodValidationPipe(adminUserListQuerySchema)) query: AdminUserListQueryDto, @Req() request: Request) { const r = await this.service.listUsers(query); return paged(r.data, r.metaShape.total, query.page, query.pageSize, request.requestId); }
  @Post("users") @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Create/invite a user." })
  createUser(@Body(new ZodValidationPipe(createUserSchema)) body: CreateUserDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.createUser(body, auth, requestContext(request)); }
  @Get("users/:id") @RequirePermissions("app.admin.access", "admin.user.read") @ApiOperation({ summary: "Get user detail." })
  getUser(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto) { return this.service.getUser(params.id); }
  @Patch("users/:id") @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Update user profile." })
  updateUser(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto, @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.updateUser(params.id, body, auth, requestContext(request)); }
  @Post("users/:id/activate") @HttpCode(HttpStatus.OK) @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Activate a user." })
  activateUser(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.activateUser(params.id, auth, requestContext(request)); }
  @Post("users/:id/deactivate") @HttpCode(HttpStatus.OK) @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Deactivate a user and revoke sessions." })
  deactivateUser(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.deactivateUser(params.id, auth, requestContext(request)); }
  @Post("users/:id/reset-password") @HttpCode(HttpStatus.OK) @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Trigger a password reset for a user." })
  resetPassword(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.adminResetPassword(params.id, auth, requestContext(request)); }
  @Get("users/:id/effective-access") @RequirePermissions("app.admin.access", "admin.user.read") @ApiOperation({ summary: "Get effective roles/permissions for a user." })
  effectiveAccess(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto) { return this.service.effectiveAccess(params.id); }
  @Post("users/:id/assignments") @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Assign a role to a user (scoped)." })
  createAssignment(@Param(new ZodValidationPipe(userIdParamsSchema)) params: UserIdParamsDto, @Body(new ZodValidationPipe(createAssignmentSchema)) body: CreateAssignmentDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.createAssignment(params.id, body, auth, requestContext(request)); }
  @Delete("users/:id/assignments/:assignmentId") @RequirePermissions("app.admin.access", "admin.user.manage") @ApiOperation({ summary: "Remove a role assignment." })
  removeAssignment(@Param(new ZodValidationPipe(assignmentIdParamsSchema)) params: AssignmentIdParamsDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.removeAssignment(params.id, params.assignmentId, auth, requestContext(request)); }

  @Get("roles") @RequirePermissions("app.admin.access", "admin.role.read") @ApiOperation({ summary: "List roles." }) listRoles() { return this.service.listRoles(); }
  @Post("roles") @RequirePermissions("app.admin.access", "admin.role.manage") @ApiOperation({ summary: "Create role." }) createRole(@Body(new ZodValidationPipe(createRoleSchema)) body: CreateRoleDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.createRole(body, auth, requestContext(request)); }
  @Get("roles/:id") @RequirePermissions("app.admin.access", "admin.role.read") @ApiOperation({ summary: "Get role detail." }) getRole(@Param(new ZodValidationPipe(roleIdParamsSchema)) params: RoleIdParamsDto) { return this.service.getRole(params.id); }
  @Patch("roles/:id") @RequirePermissions("app.admin.access", "admin.role.manage") @ApiOperation({ summary: "Update role." }) updateRole(@Param(new ZodValidationPipe(roleIdParamsSchema)) params: RoleIdParamsDto, @Body(new ZodValidationPipe(updateRoleSchema)) body: UpdateRoleDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.updateRole(params.id, body, auth, requestContext(request)); }
  @Put("roles/:id/permissions") @RequirePermissions("app.admin.access", "admin.role.manage") @ApiOperation({ summary: "Replace role permissions." }) replaceRolePermissions(@Param(new ZodValidationPipe(roleIdParamsSchema)) params: RoleIdParamsDto, @Body(new ZodValidationPipe(replacePermissionsSchema)) body: ReplacePermissionsDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.replaceRolePermissions(params.id, body.permissionIds, auth, requestContext(request)); }

  @Get("permissions") @RequirePermissions("app.admin.access", "admin.permission.read") @ApiOperation({ summary: "List permission catalog." }) listPermissions() { return this.service.listPermissions(); }

  @Get("applications") @RequirePermissions("app.admin.access", "admin.application.read") @ApiOperation({ summary: "List applications." }) listApplications() { return this.service.listApplications(); }
  @Post("applications") @RequirePermissions("app.admin.access", "admin.application.manage") @ApiOperation({ summary: "Register application." }) createApplication(@Body(new ZodValidationPipe(createApplicationSchema)) body: CreateApplicationDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.createApplication(body, auth, requestContext(request)); }
  @Patch("applications/:id") @RequirePermissions("app.admin.access", "admin.application.manage") @ApiOperation({ summary: "Update application." }) updateApplication(@Param(new ZodValidationPipe(appIdParamsSchema)) params: { id: string }, @Body(new ZodValidationPipe(updateApplicationSchema)) body: UpdateApplicationDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.updateApplication(params.id, body, auth, requestContext(request)); }

  @Get("administrative-units") @RequirePermissions("app.admin.access", "admin.admin_unit.read") @ApiOperation({ summary: "List administrative units." })
  async listUnits(@Query(new ZodValidationPipe(adminUnitListQuerySchema)) query: AdminUnitListQueryDto, @Req() request: Request) { const r = await this.service.listAdminUnits(query); return paged(r.data, r.metaShape.total, query.page, query.pageSize, request.requestId); }
  @Post("administrative-units") @RequirePermissions("app.admin.access", "admin.admin_unit.manage") @ApiOperation({ summary: "Create administrative unit." }) createUnit(@Body(new ZodValidationPipe(createAdminUnitSchema)) body: CreateAdminUnitDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.createAdminUnit(body, auth, requestContext(request)); }
  @Get("administrative-units/:id") @RequirePermissions("app.admin.access", "admin.admin_unit.read") @ApiOperation({ summary: "Get administrative unit." }) getUnit(@Param(new ZodValidationPipe(adminUnitIdParamsSchema)) params: { id: string }) { return this.service.getAdminUnit(params.id); }
  @Patch("administrative-units/:id") @RequirePermissions("app.admin.access", "admin.admin_unit.manage") @ApiOperation({ summary: "Update/move administrative unit (cycle-safe)." }) updateUnit(@Param(new ZodValidationPipe(adminUnitIdParamsSchema)) params: { id: string }, @Body(new ZodValidationPipe(updateAdminUnitSchema)) body: UpdateAdminUnitDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.updateAdminUnit(params.id, body, auth, requestContext(request)); }

  @Get("settings") @RequirePermissions("app.admin.access", "admin.setting.read") @ApiOperation({ summary: "List system settings." }) listSettings() { return this.service.listSettings(); }
  @Get("settings/:key") @RequirePermissions("app.admin.access", "admin.setting.read") @ApiOperation({ summary: "Get system setting." }) getSetting(@Param(new ZodValidationPipe(settingKeyParamsSchema)) params: { key: string }) { return this.service.getSetting(params.key); }
  @Put("settings/:key") @RequirePermissions("app.admin.access", "admin.setting.manage") @ApiOperation({ summary: "Upsert system setting." }) upsertSetting(@Param(new ZodValidationPipe(settingKeyParamsSchema)) params: { key: string }, @Body(new ZodValidationPipe(upsertSettingSchema)) body: UpsertSettingDto, @CurrentAuth() auth: AuthContext, @Req() request: Request) { return this.service.upsertSetting(params.key, body, auth, requestContext(request)); }

  @Get("audit-logs") @RequirePermissions("app.admin.access", "admin.audit.read") @ApiOperation({ summary: "Search audit logs." }) async listAuditLogs(@Query(new ZodValidationPipe(auditLogQuerySchema)) query: AuditLogQueryDto, @Req() request: Request) { const r = await this.service.listAuditLogs(query); return paged(r.data, r.metaShape.total, query.page, query.pageSize, request.requestId); }
  @Get("audit-logs/:id") @RequirePermissions("app.admin.access", "admin.audit.read") @ApiOperation({ summary: "Get audit log detail." }) getAuditLog(@Param(new ZodValidationPipe(auditLogIdParamsSchema)) params: AuditLogIdParamsDto) { return this.service.getAuditLog(params.id); }
}
