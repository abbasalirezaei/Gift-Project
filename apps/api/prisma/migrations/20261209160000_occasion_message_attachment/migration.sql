ALTER TABLE "OccasionReminder"
  ADD COLUMN "attachedCelebrationId" UUID REFERENCES "Celebration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "NotificationDelivery"
  ADD COLUMN "attachedCelebrationId" UUID REFERENCES "Celebration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "OccasionReminder_attachedCelebrationId_idx" ON "OccasionReminder"("attachedCelebrationId");
CREATE INDEX "NotificationDelivery_attachedCelebrationId_idx" ON "NotificationDelivery"("attachedCelebrationId");
