-- Add routeOrder column to Parcel
ALTER TABLE "Parcel" ADD COLUMN IF NOT EXISTS "routeOrder" INTEGER;
