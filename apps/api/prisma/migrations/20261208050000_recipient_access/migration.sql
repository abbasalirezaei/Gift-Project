ALTER TABLE "ScheduledDelivery" ADD COLUMN "recipientTokenHash" TEXT;
CREATE UNIQUE INDEX "ScheduledDelivery_recipientTokenHash_key" ON "ScheduledDelivery" ("recipientTokenHash");
