ALTER TABLE "ContributionMessage" ADD COLUMN "hiddenByHost" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CelebrationSettings" ADD COLUMN "notifyOnMessage" BOOLEAN NOT NULL DEFAULT false;
