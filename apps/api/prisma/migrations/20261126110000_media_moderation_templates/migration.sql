CREATE TYPE "TemplateKind" AS ENUM ('CARD', 'BOARD');
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "TemplateAccess" AS ENUM ('FREE', 'PREMIUM');

ALTER TABLE "Refund"
  ADD COLUMN "providerReference" TEXT,
  ADD COLUMN "reason" TEXT,
  ADD COLUMN "failureReason" TEXT,
  ADD COLUMN "processedAt" TIMESTAMP(3);

ALTER TABLE "ModerationReport"
  ADD COLUMN "reviewerId" UUID,
  ADD COLUMN "resolutionNote" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

ALTER TABLE "AdminAuditLog" ADD COLUMN "requestId" TEXT;

ALTER TABLE "MediaAsset"
  ADD COLUMN "originalName" TEXT,
  ADD COLUMN "contentType" TEXT,
  ADD COLUMN "sizeBytes" BIGINT,
  ADD COLUMN "checksumSha256" TEXT,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE TABLE "CardTemplate" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "occasion" "Occasion" NOT NULL,
  "kind" "TemplateKind" NOT NULL DEFAULT 'CARD',
  "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
  "access" "TemplateAccess" NOT NULL DEFAULT 'FREE',
  "design" JSONB NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "previewAssetId" UUID,
  "ownerId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CardTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CardTemplate_slug_key" ON "CardTemplate"("slug");
CREATE INDEX "CardTemplate_occasion_status_sortOrder_idx" ON "CardTemplate"("occasion", "status", "sortOrder");
CREATE INDEX "CardTemplate_status_access_createdAt_idx" ON "CardTemplate"("status", "access", "createdAt");
CREATE INDEX "CardTemplate_ownerId_status_idx" ON "CardTemplate"("ownerId", "status");
CREATE INDEX "ModerationReport_reviewerId_idx" ON "ModerationReport"("reviewerId");

ALTER TABLE "ModerationReport" ADD CONSTRAINT "ModerationReport_reviewerId_fkey"
  FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CardTemplate" ADD CONSTRAINT "CardTemplate_previewAssetId_fkey"
  FOREIGN KEY ("previewAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CardTemplate" ADD CONSTRAINT "CardTemplate_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
