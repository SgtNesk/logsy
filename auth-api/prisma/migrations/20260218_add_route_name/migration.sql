-- Add name column to Route, make origin/destination optional
ALTER TABLE "Route" ADD COLUMN IF NOT EXISTS "name" TEXT;
-- Backfill existing rows: compose name from origin → destination
UPDATE "Route" SET "name" = COALESCE(origin, '') || CASE WHEN destination IS NOT NULL AND destination != '' THEN ' → ' || destination ELSE '' END WHERE "name" IS NULL OR "name" = '';
-- Make name NOT NULL after backfill
ALTER TABLE "Route" ALTER COLUMN "name" SET NOT NULL;
-- Make origin and destination nullable
ALTER TABLE "Route" ALTER COLUMN "origin" DROP NOT NULL;
ALTER TABLE "Route" ALTER COLUMN "destination" DROP NOT NULL;
