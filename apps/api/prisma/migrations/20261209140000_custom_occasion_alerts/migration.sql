ALTER TABLE "OccasionReminder" ADD COLUMN "customAlerts" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Notification" ADD COLUMN "visible" BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE "OccasionAlert" (
  "id" UUID PRIMARY KEY,
  "reminderId" UUID NOT NULL REFERENCES "OccasionReminder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "inApp" BOOLEAN NOT NULL,
  "email" BOOLEAN NOT NULL,
  "sentAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "OccasionAlert_reminderId_dueAt_key" ON "OccasionAlert"("reminderId", "dueAt");
CREATE INDEX "OccasionAlert_sentAt_dueAt_idx" ON "OccasionAlert"("sentAt", "dueAt");
