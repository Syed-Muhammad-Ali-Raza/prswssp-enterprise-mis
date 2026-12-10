import { z } from "zod";
import type { UserStatus } from "@prswssp/shared-types";

const USER_STATUS_VALUES = ["INVITED", "ACTIVE", "SUSPENDED", "DEACTIVATED", "LOCKED"] as const satisfies readonly UserStatus[];
const SCOPE_TYPES = ["GLOBAL", "ADMINISTRATIVE_UNIT", "SCHEME"] as const;
const UNIT_TYPES = ["PROVINCE", "DIVISION", "DISTRICT", "TEHSIL", "UNION_COUNCIL"] as const;

const uuid = z.string().uuid();
const page = z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), sort: z.string().max(200).optional(), q: z.string().trim().max(200).optional() });

export const adminUserListQuerySchema = page.extend({ status: z.enum(USER_STATUS_VALUES).optional() });
export type AdminUserListQueryDto = z.infer<typeof adminUserListQuerySchema>;
export const userIdParamsSchema = z.object({ id: uuid }).strict();
export type UserIdParamsDto = z.infer<typeof userIdParamsSchema>;

export const createUserSchema = z.object({ email: z.string().trim().toLowerCase().email().max(320), firstName: z.string().trim().min(1).max(100), lastName: z.string().trim().min(1).max(100), username: z.string().trim().min(2).max(64).optional().nullable() }).strict();
export type CreateUserDto = z.infer<typeof createUserSchema>;
export const updateUserSchema = z.object({ firstName: z.string().trim().min(1).max(100).optional(), lastName: z.string().trim().min(1).max(100).optional(), username: z.string().trim().min(2).max(64).optional().nullable() }).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required." });
export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const auditLogQuerySchema = page.extend({ actorUserId: uuid.optional(), action: z.string().trim().min(1).max(120).optional(), entityType: z.string().trim().min(1).max(80).optional(), entityId: uuid.optional(), applicationKey: z.string().trim().min(1).max(32).optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional() });
export type AuditLogQueryDto = z.infer<typeof auditLogQuerySchema>;
export const auditLogIdParamsSchema = z.object({ id: uuid }).strict();
export type AuditLogIdParamsDto = z.infer<typeof auditLogIdParamsSchema>;

export const replacePermissionsSchema = z.object({ permissionIds: z.array(uuid).max(500) }).strict();
export type ReplacePermissionsDto = z.infer<typeof replacePermissionsSchema>;

export const createAssignmentSchema = z.object({
  roleId: uuid,
  scopeType: z.enum(SCOPE_TYPES),
  scopeId: uuid.optional().nullable(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional().nullable(),
}).strict();
export type CreateAssignmentDto = z.infer<typeof createAssignmentSchema>;
export const assignmentIdParamsSchema = z.object({ id: uuid, assignmentId: uuid }).strict();
export type AssignmentIdParamsDto = z.infer<typeof assignmentIdParamsSchema>;

export const createRoleSchema = z.object({ key: z.string().trim().min(2).max(64).regex(/^[a-z0-9_]+$/), name: z.string().trim().min(2).max(120), description: z.string().trim().max(500).optional().nullable(), applicationId: uuid }).strict();
export type CreateRoleDto = z.infer<typeof createRoleSchema>;
export const updateRoleSchema = z.object({ name: z.string().trim().min(2).max(120).optional(), description: z.string().trim().max(500).optional().nullable() }).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required." });
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;
export const roleIdParamsSchema = z.object({ id: uuid }).strict();
export type RoleIdParamsDto = z.infer<typeof roleIdParamsSchema>;

export const createApplicationSchema = z.object({ key: z.string().trim().min(2).max(32).regex(/^[a-z0-9-]+$/), name: z.string().trim().min(2).max(120), description: z.string().trim().max(500).optional().nullable(), baseUrl: z.string().trim().url().max(255).optional().nullable(), isActive: z.boolean().optional(), sortOrder: z.coerce.number().int().min(0).max(999).optional() }).strict();
export type CreateApplicationDto = z.infer<typeof createApplicationSchema>;
export const updateApplicationSchema = createApplicationSchema.partial().extend({ key: undefined }).omit({ key: true }).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required." });
export type UpdateApplicationDto = z.infer<typeof updateApplicationSchema>;
export const appIdParamsSchema = z.object({ id: uuid }).strict();

export const createAdminUnitSchema = z.object({ name: z.string().trim().min(2).max(120), type: z.enum(UNIT_TYPES), parentId: uuid.optional().nullable(), isActive: z.boolean().optional() }).strict();
export type CreateAdminUnitDto = z.infer<typeof createAdminUnitSchema>;
export const updateAdminUnitSchema = z.object({ name: z.string().trim().min(2).max(120).optional(), isActive: z.boolean().optional(), parentId: uuid.optional().nullable() }).strict().refine((v) => Object.keys(v).length > 0, { message: "At least one field is required." });
export type UpdateAdminUnitDto = z.infer<typeof updateAdminUnitSchema>;
export const adminUnitIdParamsSchema = z.object({ id: uuid }).strict();
export const adminUnitListQuerySchema = page.extend({ type: z.enum(UNIT_TYPES).optional(), parentId: uuid.optional(), isActive: z.coerce.boolean().optional() });
export type AdminUnitListQueryDto = z.infer<typeof adminUnitListQuerySchema>;

export const upsertSettingSchema = z.object({ value: z.unknown(), description: z.string().trim().max(500).optional().nullable() }).strict();
export type UpsertSettingDto = z.infer<typeof upsertSettingSchema>;
export const settingKeyParamsSchema = z.object({ key: z.string().trim().min(2).max(120).regex(/^[a-z0-9._-]+$/) }).strict();
