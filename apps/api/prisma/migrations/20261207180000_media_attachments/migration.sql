ALTER TABLE "User" ADD COLUMN "avatarId" UUID;
ALTER TABLE "ContributionMessage" ADD COLUMN "mediaId" UUID;
ALTER TABLE "User" ADD CONSTRAINT "User_avatarId_fkey" FOREIGN KEY ("avatarId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContributionMessage" ADD CONSTRAINT "ContributionMessage_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "User_avatarId_idx" ON "User"("avatarId");
CREATE INDEX "ContributionMessage_mediaId_idx" ON "ContributionMessage"("mediaId");
