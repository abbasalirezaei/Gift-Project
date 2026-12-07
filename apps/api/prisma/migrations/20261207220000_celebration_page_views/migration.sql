CREATE TABLE "CelebrationPageView" (
  "celebrationId" UUID NOT NULL REFERENCES "Celebration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "id" UUID NOT NULL,
  "visitorHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("celebrationId", "id")
);
CREATE INDEX "CelebrationPageView_celebrationId_visitorHash_idx" ON "CelebrationPageView"("celebrationId", "visitorHash");
