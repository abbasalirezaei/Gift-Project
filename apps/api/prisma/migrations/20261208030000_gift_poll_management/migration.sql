CREATE TABLE "GiftSelection" (
  "celebrationId" UUID PRIMARY KEY REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "suggestionId" UUID NOT NULL,
  CONSTRAINT "GiftSelection_celebrationId_suggestionId_fkey" FOREIGN KEY ("celebrationId", "suggestionId")
    REFERENCES "GiftSuggestion"("celebrationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GiftSelection_celebrationId_suggestionId_key" ON "GiftSelection" ("celebrationId", "suggestionId");
