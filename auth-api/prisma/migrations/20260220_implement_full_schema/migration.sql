-- ═══════════════════════════════════════════════════════════
--  Logsy — Implement Full Schema
--  Ampliamento: Veicoli, Dipendenti, Archivio, Notifiche, Audit
-- ═══════════════════════════════════════════════════════════

-- ── Nuovi Enum ──
CREATE TYPE "VehicleType" AS ENUM ('FURGONE', 'AUTOCARRO', 'MOTOCICLO', 'AUTO', 'RIMORCHIO');
CREATE TYPE "FuelType" AS ENUM ('DIESEL', 'BENZINA', 'GPL', 'METANO', 'ELETTRICO', 'IBRIDO');
CREATE TYPE "ContractType" AS ENUM ('INDETERMINATO', 'DETERMINATO', 'APPRENDISTATO', 'COLLABORAZIONE', 'PARTITA_IVA', 'STAGE');
CREATE TYPE "NotificationRuleTrigger" AS ENUM ('DOCUMENT_EXPIRY', 'MAINTENANCE_DUE', 'CONTRACT_EXPIRY', 'PARCEL_DELAYED', 'VEHICLE_KM_THRESHOLD', 'FINE_UNPAID', 'CUSTOM');

-- ── ParcelStatus: aggiungere ARCHIVED ──
ALTER TYPE "ParcelStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';

-- ═══════════════════════════════════════════
--  VEHICLE — campi aggiuntivi
-- ═══════════════════════════════════════════
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "vehicleType" "VehicleType" DEFAULT 'FURGONE';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "brand" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "vin" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "fuelType" "FuelType" DEFAULT 'DIESEL';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "engineDisplacement" INTEGER;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "horsePower" INTEGER;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "maxPayload" DOUBLE PRECISION;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "cargoVolume" DOUBLE PRECISION;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "numAxles" INTEGER DEFAULT 2;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "color" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "purchaseDate" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "purchasePrice" DOUBLE PRECISION;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "leasingCompany" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "leasingExpiry" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "insuranceCompany" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "insurancePolicy" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "insuranceExpiry" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "insuranceType" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "lastRevisionDate" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "nextRevisionDate" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "taxPaidUntil" TIMESTAMP(3);
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "gpsDeviceId" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "lastPosition" JSONB;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "qrCode" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "notes" TEXT;

-- Vincoli unique per Vehicle
CREATE UNIQUE INDEX IF NOT EXISTS "Vehicle_vin_key" ON "Vehicle"("vin") WHERE "vin" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "Vehicle_qrCode_key" ON "Vehicle"("qrCode") WHERE "qrCode" IS NOT NULL;

-- ═══════════════════════════════════════════
--  USER (Employee) — campi aggiuntivi
-- ═══════════════════════════════════════════
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "fiscalCode" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthDate" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "birthPlace" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "nationality" TEXT DEFAULT 'Italiana';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "province" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "zip" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emergencyContact" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emergencyPhone" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "hireDate" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "endDate" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "badgeNumber" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "department" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "position" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "workSchedule" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "licenseType" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "licenseNumber" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "licenseExpiry" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notes" TEXT;

-- Vincoli unique per User
CREATE UNIQUE INDEX IF NOT EXISTS "User_fiscalCode_key" ON "User"("fiscalCode") WHERE "fiscalCode" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "User_badgeNumber_key" ON "User"("badgeNumber") WHERE "badgeNumber" IS NOT NULL;

-- ═══════════════════════════════════════════
--  NOTIFICATION — campi aggiuntivi
-- ═══════════════════════════════════════════
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "ruleId" INTEGER;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "actionUrl" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "actionLabel" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "dismissed" BOOLEAN DEFAULT false;

CREATE INDEX IF NOT EXISTS "Notification_read_idx" ON "Notification"("read");

-- ═══════════════════════════════════════════
--  AUDIT LOG — campi retention
-- ═══════════════════════════════════════════
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "severity" TEXT DEFAULT 'operational';
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "AuditLog" ADD COLUMN IF NOT EXISTS "exported" BOOLEAN DEFAULT false;

CREATE INDEX IF NOT EXISTS "AuditLog_severity_idx" ON "AuditLog"("severity");
CREATE INDEX IF NOT EXISTS "AuditLog_expiresAt_idx" ON "AuditLog"("expiresAt");

-- ═══════════════════════════════════════════
--  NUOVE TABELLE
-- ═══════════════════════════════════════════

-- ── EmployeeContract ──
CREATE TABLE IF NOT EXISTS "EmployeeContract" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
    "contractType" "ContractType" NOT NULL DEFAULT 'INDETERMINATO',
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "ccnl" TEXT,
    "level" TEXT,
    "grossSalary" DOUBLE PRECISION,
    "netSalary" DOUBLE PRECISION,
    "hoursPerWeek" DOUBLE PRECISION DEFAULT 40,
    "trialEndDate" TIMESTAMP(3),
    "notes" TEXT,
    "fileUrl" TEXT,
    "active" BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "EmployeeContract_userId_idx" ON "EmployeeContract"("userId");
CREATE INDEX IF NOT EXISTS "EmployeeContract_active_idx" ON "EmployeeContract"("active");
CREATE INDEX IF NOT EXISTS "EmployeeContract_endDate_idx" ON "EmployeeContract"("endDate");

-- ── NotificationRule ──
CREATE TABLE IF NOT EXISTS "NotificationRule" (
    "id" SERIAL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "trigger" "NotificationRuleTrigger" NOT NULL,
    "active" BOOLEAN DEFAULT true,
    "daysBeforeExpiry" INTEGER,
    "kmThreshold" INTEGER,
    "delayHours" INTEGER,
    "customCondition" JSONB,
    "notifyRoles" TEXT[] NOT NULL,
    "notifyType" TEXT DEFAULT 'warning',
    "cronExpression" TEXT DEFAULT '0 8 * * *',
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "NotificationRule_trigger_idx" ON "NotificationRule"("trigger");
CREATE INDEX IF NOT EXISTS "NotificationRule_active_idx" ON "NotificationRule"("active");

-- FK: Notification -> NotificationRule
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_ruleId_fkey" 
  FOREIGN KEY ("ruleId") REFERENCES "NotificationRule"("id") ON DELETE SET NULL;

-- ── ArchivedParcel ──
CREATE TABLE IF NOT EXISTS "ArchivedParcel" (
    "id" SERIAL PRIMARY KEY,
    "originalParcelId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "senderAddress" TEXT NOT NULL,
    "senderCity" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientAddress" TEXT NOT NULL,
    "recipientCity" TEXT NOT NULL,
    "recipientProvince" TEXT NOT NULL,
    "numeroTracking" TEXT,
    "corriere" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "deliveredAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fullData" JSONB NOT NULL,
    "signatureUrl" TEXT,
    "proofPhotoUrl" TEXT,
    "deliveryLocation" JSONB,
    "routeName" TEXT,
    "driverName" TEXT
);

CREATE INDEX IF NOT EXISTS "ArchivedParcel_code_idx" ON "ArchivedParcel"("code");
CREATE INDEX IF NOT EXISTS "ArchivedParcel_numeroTracking_idx" ON "ArchivedParcel"("numeroTracking");
CREATE INDEX IF NOT EXISTS "ArchivedParcel_archivedAt_idx" ON "ArchivedParcel"("archivedAt");
CREATE INDEX IF NOT EXISTS "ArchivedParcel_recipientCity_idx" ON "ArchivedParcel"("recipientCity");
CREATE INDEX IF NOT EXISTS "ArchivedParcel_deliveredAt_idx" ON "ArchivedParcel"("deliveredAt");

-- ── ReportBackup ──
CREATE TABLE IF NOT EXISTS "ReportBackup" (
    "id" SERIAL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "fileUrl" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "ReportBackup_type_period_key" ON "ReportBackup"("type", "period");
CREATE INDEX IF NOT EXISTS "ReportBackup_type_idx" ON "ReportBackup"("type");
CREATE INDEX IF NOT EXISTS "ReportBackup_generatedAt_idx" ON "ReportBackup"("generatedAt");
