-- Migration: add shipment fields + Webhook tables
-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "Corriere" AS ENUM ('LOGSY','AMAZON','DHL','GLS','BRT','SDA','POSTE_ITALIANE','FEDEX','UPS','TNT','BARTOLINI');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "UnitaPeso" AS ENUM ('KG','G','LB','OZ');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "UnitaDimensioni" AS ENUM ('CM','IN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AlterTable Parcel
ALTER TABLE "Parcel"
  ADD COLUMN IF NOT EXISTS "numeroTracking"          TEXT,
  ADD COLUMN IF NOT EXISTS "ordineId"                TEXT,
  ADD COLUMN IF NOT EXISTS "qrPayload"               TEXT,
  ADD COLUMN IF NOT EXISTS "tipoContenuto"           TEXT,
  ADD COLUMN IF NOT EXISTS "valoreDichiarato"        DOUBLE PRECISION DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "unitaPeso"               "UnitaPeso" NOT NULL DEFAULT 'KG',
  ADD COLUMN IF NOT EXISTS "unitaDimensioni"         "UnitaDimensioni" NOT NULL DEFAULT 'CM',
  ADD COLUMN IF NOT EXISTS "corriere"                "Corriere" NOT NULL DEFAULT 'LOGSY',
  ADD COLUMN IF NOT EXISTS "servizioSpedizione"      TEXT,
  ADD COLUMN IF NOT EXISTS "deliveryExperience"      TEXT,
  ADD COLUMN IF NOT EXISTS "carrierPickup"           BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "dataRitiroPrevista"      TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "dataConsegnaStimata"     TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "firmaRichiesta"          BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "istruzioniSpeciali"      TEXT,
  ADD COLUMN IF NOT EXISTS "assicurazione"           BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "etichettaResoPrepagata"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "senderEmail"             TEXT,
  ADD COLUMN IF NOT EXISTS "senderPaese"             TEXT NOT NULL DEFAULT 'IT',
  ADD COLUMN IF NOT EXISTS "recipientPaese"          TEXT NOT NULL DEFAULT 'IT';

-- Unique constraint on numeroTracking
DO $$ BEGIN
  ALTER TABLE "Parcel" ADD CONSTRAINT "Parcel_numeroTracking_key" UNIQUE ("numeroTracking");
EXCEPTION WHEN duplicate_table THEN NULL; END $$;

-- Indexes
CREATE INDEX IF NOT EXISTS "Parcel_numeroTracking_idx" ON "Parcel"("numeroTracking");
CREATE INDEX IF NOT EXISTS "Parcel_status_idx"         ON "Parcel"("status");
CREATE INDEX IF NOT EXISTS "Parcel_corriere_idx"       ON "Parcel"("corriere");

-- CreateTable Webhook
CREATE TABLE IF NOT EXISTS "Webhook" (
  "id"              SERIAL PRIMARY KEY,
  "url"             TEXT NOT NULL,
  "secret"          TEXT NOT NULL,
  "events"          TEXT[] NOT NULL DEFAULT '{}',
  "active"          BOOLEAN NOT NULL DEFAULT true,
  "description"     TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastTriggeredAt" TIMESTAMP(3),
  "failCount"       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS "Webhook_active_idx" ON "Webhook"("active");

-- CreateTable WebhookDelivery
CREATE TABLE IF NOT EXISTS "WebhookDelivery" (
  "id"          SERIAL PRIMARY KEY,
  "webhookId"   INTEGER NOT NULL,
  "event"       TEXT NOT NULL,
  "payload"     JSONB NOT NULL,
  "statusCode"  INTEGER,
  "response"    TEXT,
  "success"     BOOLEAN NOT NULL,
  "sentAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "duration"    INTEGER,
  CONSTRAINT "WebhookDelivery_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "Webhook"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "WebhookDelivery_webhookId_idx" ON "WebhookDelivery"("webhookId");
CREATE INDEX IF NOT EXISTS "WebhookDelivery_success_idx"   ON "WebhookDelivery"("success");
CREATE INDEX IF NOT EXISTS "WebhookDelivery_sentAt_idx"    ON "WebhookDelivery"("sentAt");
