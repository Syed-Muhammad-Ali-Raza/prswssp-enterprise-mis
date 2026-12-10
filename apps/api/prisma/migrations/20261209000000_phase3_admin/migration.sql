-- Phase 3: Central administration (admin units + system settings)
CREATE SCHEMA IF NOT EXISTS "admin";

CREATE TYPE "admin"."AdministrativeUnitType" AS ENUM ('PROVINCE','DIVISION','DISTRICT','TEHSIL','UNION_COUNCIL');

CREATE TABLE "admin"."administrative_units" (
  "id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "type" "admin"."AdministrativeUnitType" NOT NULL,
  "parent_id" UUID,
  "path" VARCHAR(500) NOT NULL,
  "depth" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(3),
  CONSTRAINT "administrative_units_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "administrative_units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "admin"."administrative_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ck_admin_units_depth" CHECK ("depth" >= 0)
);

CREATE INDEX "administrative_units_parent_id_idx" ON "admin"."administrative_units"("parent_id");
CREATE INDEX "administrative_units_type_idx" ON "admin"."administrative_units"("type");
CREATE INDEX "administrative_units_is_active_idx" ON "admin"."administrative_units"("is_active");
CREATE INDEX "administrative_units_path_idx" ON "admin"."administrative_units" ("path" text_pattern_ops);
CREATE UNIQUE INDEX "administrative_units_root_name_type_uq" ON "admin"."administrative_units"("type", lower("name")) WHERE "parent_id" IS NULL AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "administrative_units_child_name_type_uq" ON "admin"."administrative_units"("parent_id", "type", lower("name")) WHERE "parent_id" IS NOT NULL AND "deleted_at" IS NULL;

CREATE TABLE "admin"."system_settings" (
  "key" VARCHAR(120) NOT NULL,
  "value" JSONB NOT NULL,
  "description" TEXT,
  "updated_by" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);
