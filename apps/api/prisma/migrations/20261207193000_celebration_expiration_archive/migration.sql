ALTER TABLE "Celebration" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "Celebration" ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE INDEX "Celebration_status_expiresAt_idx" ON "Celebration"("status", "expiresAt");
