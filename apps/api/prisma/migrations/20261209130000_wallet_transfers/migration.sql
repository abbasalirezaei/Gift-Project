CREATE TABLE "Wallet" (
  "userId" UUID PRIMARY KEY REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "balanceToman" BIGINT NOT NULL CHECK ("balanceToman" >= 0)
);
CREATE TABLE "WalletTransfer" (
  "senderId" UUID NOT NULL REFERENCES "Wallet"("userId") ON DELETE RESTRICT ON UPDATE CASCADE,
  "requestId" UUID NOT NULL,
  "recipientId" UUID NOT NULL REFERENCES "Wallet"("userId") ON DELETE RESTRICT ON UPDATE CASCADE,
  "amountToman" BIGINT NOT NULL CHECK ("amountToman" > 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("senderId", "requestId"),
  CHECK ("senderId" <> "recipientId")
);
CREATE INDEX "WalletTransfer_recipientId_createdAt_idx" ON "WalletTransfer"("recipientId", "createdAt");
CREATE INDEX "WalletTransfer_senderId_createdAt_idx" ON "WalletTransfer"("senderId", "createdAt");
