ALTER TABLE "OccasionReminder"
  ADD COLUMN "advanceNotifiedFor" TIMESTAMP(3),
  ADD COLUMN "recipientEmail" TEXT,
  ADD COLUMN "recipientMessage" TEXT;

ALTER TABLE "NotificationDelivery"
  ADD COLUMN "recipientEmail" TEXT,
  ADD COLUMN "recipientMessage" TEXT;
