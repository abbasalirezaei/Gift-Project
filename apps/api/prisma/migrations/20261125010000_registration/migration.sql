ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT, ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "EmailAuthChallenge"
  ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'LOGIN',
  ADD COLUMN "pendingName" TEXT,
  ADD COLUMN "pendingHash" TEXT;
CREATE TABLE "AuthThrottle" (
  "key" TEXT PRIMARY KEY,
  "attempts" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AuthThrottle_expiresAt_idx" ON "AuthThrottle"("expiresAt");
