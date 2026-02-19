-- DropForeignKey
ALTER TABLE "EmployeeDocument" DROP CONSTRAINT "EmployeeDocument_userId_fkey";

-- DropForeignKey
ALTER TABLE "WebhookDelivery" DROP CONSTRAINT "WebhookDelivery_webhookId_fkey";

-- AlterTable
ALTER TABLE "Parcel" ADD COLUMN     "recipientEmail" TEXT;

-- AlterTable
ALTER TABLE "Webhook" ALTER COLUMN "events" DROP DEFAULT;

-- CreateIndex
CREATE INDEX "Fine_vehicleId_idx" ON "Fine"("vehicleId");

-- CreateIndex
CREATE INDEX "Fine_date_idx" ON "Fine"("date");

-- CreateIndex
CREATE INDEX "Maintenance_vehicleId_idx" ON "Maintenance"("vehicleId");

-- CreateIndex
CREATE INDEX "Maintenance_date_idx" ON "Maintenance"("date");

-- CreateIndex
CREATE INDEX "Parcel_waybillId_idx" ON "Parcel"("waybillId");

-- CreateIndex
CREATE INDEX "Parcel_createdAt_idx" ON "Parcel"("createdAt");

-- CreateIndex
CREATE INDEX "Parcel_recipientCity_idx" ON "Parcel"("recipientCity");

-- CreateIndex
CREATE INDEX "Refuel_vehicleId_idx" ON "Refuel"("vehicleId");

-- CreateIndex
CREATE INDEX "Refuel_date_idx" ON "Refuel"("date");

-- CreateIndex
CREATE INDEX "Route_driverId_idx" ON "Route"("driverId");

-- CreateIndex
CREATE INDEX "Route_vehicleId_idx" ON "Route"("vehicleId");

-- CreateIndex
CREATE INDEX "Route_status_idx" ON "Route"("status");

-- CreateIndex
CREATE INDEX "Route_departure_time_idx" ON "Route"("departure_time");

-- CreateIndex
CREATE INDEX "Waybill_routeId_idx" ON "Waybill"("routeId");

-- CreateIndex
CREATE INDEX "Waybill_userId_idx" ON "Waybill"("userId");

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebhookDelivery" ADD CONSTRAINT "WebhookDelivery_webhookId_fkey" FOREIGN KEY ("webhookId") REFERENCES "Webhook"("id") ON DELETE CASCADE ON UPDATE CASCADE;
