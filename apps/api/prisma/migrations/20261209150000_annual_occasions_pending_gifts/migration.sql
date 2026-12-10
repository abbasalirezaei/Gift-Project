ALTER TABLE "OccasionReminder" ADD COLUMN "annualDay" INTEGER CHECK ("annualDay" BETWEEN 1 AND 31);
ALTER TABLE "OccasionAlert" ADD COLUMN "repeat" BOOLEAN NOT NULL DEFAULT true;
CREATE TABLE "PendingWalletGift" (
  "senderId" UUID NOT NULL REFERENCES "Wallet"("userId") ON DELETE RESTRICT ON UPDATE CASCADE,
  "requestId" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "amountToman" BIGINT NOT NULL CHECK ("amountToman" > 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "claimedAt" TIMESTAMP(3),
  "refundedAt" TIMESTAMP(3),
  PRIMARY KEY ("senderId", "requestId"),
  CHECK ("claimedAt" IS NULL OR "refundedAt" IS NULL)
);
CREATE INDEX "PendingWalletGift_email_claimedAt_refundedAt_expiresAt_idx" ON "PendingWalletGift"("email","claimedAt","refundedAt","expiresAt");
CREATE INDEX "PendingWalletGift_claimedAt_refundedAt_expiresAt_idx" ON "PendingWalletGift"("claimedAt","refundedAt","expiresAt");
