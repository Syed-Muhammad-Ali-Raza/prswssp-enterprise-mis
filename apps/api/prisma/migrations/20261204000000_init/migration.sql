-- Phase 1 foundation migration.
-- Creates required extensions, the domain-owned PostgreSQL schemas, and the
-- minimal platform settings table. No business tables are created in Phase 1.

CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "citext";

CREATE SCHEMA IF NOT EXISTS "identity";
CREATE SCHEMA IF NOT EXISTS "admin";
CREATE SCHEMA IF NOT EXISTS "village";
CREATE SCHEMA IF NOT EXISTS "beneficiary";
CREATE SCHEMA IF NOT EXISTS "project";
CREATE SCHEMA IF NOT EXISTS "water";
CREATE SCHEMA IF NOT EXISTS "sanitation";
CREATE SCHEMA IF NOT EXISTS "monitoring";
CREATE SCHEMA IF NOT EXISTS "finance";
CREATE SCHEMA IF NOT EXISTS "procurement";
CREATE SCHEMA IF NOT EXISTS "contractor";
CREATE SCHEMA IF NOT EXISTS "gis";
CREATE SCHEMA IF NOT EXISTS "platform";
CREATE SCHEMA IF NOT EXISTS "audit";
CREATE SCHEMA IF NOT EXISTS "reporting";

CREATE TABLE "platform"."platform_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);
