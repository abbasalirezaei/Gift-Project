CREATE TABLE "SystemSetting" (
  "key" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL,
  CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "AdminAuditLog_createdAt_id_idx" ON "AdminAuditLog"("createdAt", "id");
