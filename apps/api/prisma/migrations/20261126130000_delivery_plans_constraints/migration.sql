CREATE TYPE "DeliveryChannel" AS ENUM ('EMAIL', 'IN_APP');
CREATE TYPE "DeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');
CREATE TYPE "ScheduledDeliveryStatus" AS ENUM ('SCHEDULED', 'PROCESSING', 'SENT', 'FAILED', 'CANCELLED');
CREATE TYPE "PlanStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "PlanPurchaseStatus" AS ENUM ('PENDING', 'ACTIVE', 'CANCELLED', 'EXPIRED', 'REFUNDED', 'FAILED');

ALTER TABLE "Celebration" ADD CONSTRAINT "Celebration_goalAmount_positive_check"
  CHECK ("goalAmount" IS NULL OR "goalAmount" > 0);
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_amount_positive_check"
  CHECK ("amount" IS NULL OR "amount" > 0);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_positive_check" CHECK ("amount" > 0);
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_amount_positive_check" CHECK ("amount" > 0);
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_sizeBytes_nonnegative_check"
  CHECK ("sizeBytes" IS NULL OR "sizeBytes" >= 0);
CREATE TABLE "NotificationDelivery" (
  "id" UUID NOT NULL,
  "notificationId" UUID NOT NULL,
  "channel" "DeliveryChannel" NOT NULL,
  "status" "DeliveryStatus" NOT NULL DEFAULT 'PENDING',
  "providerReference" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "nextAttemptAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "NotificationDelivery_attempts_nonnegative_check" CHECK ("attempts" >= 0)
);

CREATE TABLE "ScheduledDelivery" (
  "id" UUID NOT NULL,
  "celebrationId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "scheduledFor" TIMESTAMP(3) NOT NULL,
  "status" "ScheduledDeliveryStatus" NOT NULL DEFAULT 'SCHEDULED',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScheduledDelivery_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ScheduledDelivery_attempts_nonnegative_check" CHECK ("attempts" >= 0)
);

CREATE TABLE "Plan" (
  "id" UUID NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "price" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "status" "PlanStatus" NOT NULL DEFAULT 'ACTIVE',
  "features" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Plan_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Plan_price_nonnegative_check" CHECK ("price" >= 0)
);

CREATE TABLE "PlanPurchase" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "planId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "status" "PlanPurchaseStatus" NOT NULL DEFAULT 'PENDING',
  "amount" BIGINT NOT NULL,
  "currency" CHAR(3) NOT NULL,
  "startsAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlanPurchase_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PlanPurchase_amount_nonnegative_check" CHECK ("amount" >= 0),
  CONSTRAINT "PlanPurchase_expiry_after_start_check" CHECK ("expiresAt" IS NULL OR "startsAt" IS NULL OR "expiresAt" > "startsAt")
);

CREATE UNIQUE INDEX "NotificationDelivery_notificationId_channel_key" ON "NotificationDelivery"("notificationId", "channel");
CREATE INDEX "NotificationDelivery_status_nextAttemptAt_idx" ON "NotificationDelivery"("status", "nextAttemptAt");
CREATE UNIQUE INDEX "ScheduledDelivery_celebrationId_key" ON "ScheduledDelivery"("celebrationId");
CREATE UNIQUE INDEX "ScheduledDelivery_idempotencyKey_key" ON "ScheduledDelivery"("idempotencyKey");
CREATE INDEX "ScheduledDelivery_status_scheduledFor_idx" ON "ScheduledDelivery"("status", "scheduledFor");
CREATE UNIQUE INDEX "Plan_slug_key" ON "Plan"("slug");
CREATE INDEX "Plan_status_price_idx" ON "Plan"("status", "price");
CREATE UNIQUE INDEX "PlanPurchase_idempotencyKey_key" ON "PlanPurchase"("idempotencyKey");
CREATE INDEX "PlanPurchase_userId_status_createdAt_idx" ON "PlanPurchase"("userId", "status", "createdAt");
CREATE INDEX "PlanPurchase_planId_status_idx" ON "PlanPurchase"("planId", "status");

ALTER TABLE "NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_notificationId_fkey"
  FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScheduledDelivery" ADD CONSTRAINT "ScheduledDelivery_celebrationId_fkey"
  FOREIGN KEY ("celebrationId") REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanPurchase" ADD CONSTRAINT "PlanPurchase_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanPurchase" ADD CONSTRAINT "PlanPurchase_planId_fkey"
  FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
