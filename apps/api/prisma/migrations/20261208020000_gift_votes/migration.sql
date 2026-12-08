ALTER TABLE "Celebration" ADD COLUMN "giftVoteOpen" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "GiftSuggestion_celebrationId_id_key" ON "GiftSuggestion" ("celebrationId", "id");
CREATE TABLE "GiftVote" (
  "celebrationId" UUID NOT NULL REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "voterId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "suggestionId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GiftVote_pkey" PRIMARY KEY ("celebrationId", "voterId"),
  CONSTRAINT "GiftVote_celebrationId_suggestionId_fkey" FOREIGN KEY ("celebrationId", "suggestionId")
    REFERENCES "GiftSuggestion"("celebrationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "GiftVote_celebrationId_suggestionId_idx" ON "GiftVote" ("celebrationId", "suggestionId");
