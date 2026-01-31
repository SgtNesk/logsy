-- Add kmMetrics and benzinaMetrics columns to Vehicle table
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "kmMetrics" JSONB DEFAULT '[]';
ALTER TABLE "Vehicle" ADD COLUMN IF NOT EXISTS "benzinaMetrics" JSONB DEFAULT '[]';

-- Add metrics column to User table
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "metrics" JSONB DEFAULT '{}';
