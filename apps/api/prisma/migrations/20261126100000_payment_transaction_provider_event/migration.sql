ALTER TABLE "PaymentTransaction"
  ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'legacy',
  ADD COLUMN "metadata" JSONB;

DROP INDEX "PaymentTransaction_paymentId_providerEventId_key";

CREATE UNIQUE INDEX "PaymentTransaction_provider_providerEventId_key"
  ON "PaymentTransaction"("provider", "providerEventId");
