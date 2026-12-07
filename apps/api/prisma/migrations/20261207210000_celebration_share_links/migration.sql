CREATE TABLE "CelebrationShareLink" (
  "id" UUID NOT NULL PRIMARY KEY,
  "celebrationId" UUID NOT NULL REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3)
);
CREATE INDEX "CelebrationShareLink_celebrationId_createdAt_idx" ON "CelebrationShareLink"("celebrationId", "createdAt");
