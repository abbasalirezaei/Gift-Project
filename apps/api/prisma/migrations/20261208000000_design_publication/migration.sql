ALTER TABLE "CardDocument" ADD COLUMN "publishedDocument" JSONB, ADD COLUMN "publishedVersion" INTEGER;
ALTER TABLE "BoardDocument" ADD COLUMN "publishedDocument" JSONB, ADD COLUMN "publishedVersion" INTEGER;
ALTER TABLE "CardDocumentAsset" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT false;
