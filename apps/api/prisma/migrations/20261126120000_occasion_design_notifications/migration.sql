CREATE TYPE "CelebrationDisplayMode" AS ENUM ('CARD', 'BOARD');
CREATE TYPE "ReminderStatus" AS ENUM ('SCHEDULED', 'SENT', 'CANCELLED', 'FAILED');
CREATE TYPE "NotificationType" AS ENUM ('GENERAL', 'INVITATION', 'MESSAGE', 'REMINDER', 'DELIVERY', 'PAYMENT');

ALTER TABLE "Celebration" ADD COLUMN "occasionCategoryId" UUID;
ALTER TABLE "CardTemplate" ADD COLUMN "occasionCategoryId" UUID;

CREATE TABLE "OccasionCategory" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "locale" TEXT NOT NULL DEFAULT 'fa-IR',
  "occasion" "Occasion" NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "parentId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OccasionCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CelebrationDesign" (
  "id" UUID NOT NULL,
  "celebrationId" UUID NOT NULL,
  "displayMode" "CelebrationDisplayMode" NOT NULL DEFAULT 'CARD',
  "design" JSONB NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CelebrationDesign_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Invitation" (
  "id" UUID NOT NULL,
  "celebrationId" UUID NOT NULL,
  "invitedById" UUID NOT NULL,
  "invitedEmail" TEXT,
  "role" "MemberRole" NOT NULL DEFAULT 'CO_ADMIN',
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OccasionReminder" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "celebrationId" UUID,
  "occasion" "Occasion" NOT NULL,
  "recipientName" TEXT NOT NULL,
  "remindAt" TIMESTAMP(3) NOT NULL,
  "status" "ReminderStatus" NOT NULL DEFAULT 'SCHEDULED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OccasionReminder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Notification" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "type" "NotificationType" NOT NULL,
  "payload" JSONB NOT NULL,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OccasionCategory_locale_slug_key" ON "OccasionCategory"("locale", "slug");
CREATE INDEX "OccasionCategory_occasion_isActive_sortOrder_idx" ON "OccasionCategory"("occasion", "isActive", "sortOrder");
CREATE INDEX "OccasionCategory_parentId_isActive_sortOrder_idx" ON "OccasionCategory"("parentId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "CelebrationDesign_celebrationId_key" ON "CelebrationDesign"("celebrationId");
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");
CREATE INDEX "Invitation_celebrationId_revokedAt_expiresAt_idx" ON "Invitation"("celebrationId", "revokedAt", "expiresAt");
CREATE INDEX "Invitation_invitedEmail_createdAt_idx" ON "Invitation"("invitedEmail", "createdAt");
CREATE INDEX "OccasionReminder_status_remindAt_idx" ON "OccasionReminder"("status", "remindAt");
CREATE INDEX "OccasionReminder_userId_remindAt_idx" ON "OccasionReminder"("userId", "remindAt");
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

ALTER TABLE "Celebration" ADD CONSTRAINT "Celebration_occasionCategoryId_fkey"
  FOREIGN KEY ("occasionCategoryId") REFERENCES "OccasionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CardTemplate" ADD CONSTRAINT "CardTemplate_occasionCategoryId_fkey"
  FOREIGN KEY ("occasionCategoryId") REFERENCES "OccasionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OccasionCategory" ADD CONSTRAINT "OccasionCategory_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "OccasionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CelebrationDesign" ADD CONSTRAINT "CelebrationDesign_celebrationId_fkey"
  FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_celebrationId_fkey"
  FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey"
  FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OccasionReminder" ADD CONSTRAINT "OccasionReminder_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OccasionReminder" ADD CONSTRAINT "OccasionReminder_celebrationId_fkey"
  FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
