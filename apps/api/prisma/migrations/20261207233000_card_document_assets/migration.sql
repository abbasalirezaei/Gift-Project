CREATE TABLE "CardDocumentAsset" (
  "celebrationId" UUID NOT NULL REFERENCES "CardDocument"("celebrationId") ON DELETE CASCADE ON UPDATE CASCADE,
  "mediaId" UUID NOT NULL REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  PRIMARY KEY ("celebrationId", "mediaId")
);
CREATE INDEX "CardDocumentAsset_mediaId_idx" ON "CardDocumentAsset"("mediaId");
