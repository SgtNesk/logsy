-- CreateEnum
CREATE TYPE "ParcelStatus" AS ENUM ('PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED');

-- AlterTable
ALTER TABLE "Parcel" DROP COLUMN "status";

-- AlterTable
ALTER TABLE "Parcel" ADD COLUMN "status" "ParcelStatus" NOT NULL DEFAULT 'PENDING';
