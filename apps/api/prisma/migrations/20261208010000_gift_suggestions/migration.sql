CREATE TABLE "GiftSuggestion" (
  "id" UUID NOT NULL,
  "celebrationId" UUID NOT NULL REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "authorId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "removedAt" TIMESTAMP(3),
  CONSTRAINT "GiftSuggestion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "GiftSuggestion_celebrationId_removedAt_id_idx" ON "GiftSuggestion" ("celebrationId", "removedAt", "id");
