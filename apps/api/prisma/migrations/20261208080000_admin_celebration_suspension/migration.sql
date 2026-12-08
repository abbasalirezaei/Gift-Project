ALTER TYPE "CelebrationStatus" ADD VALUE 'SUSPENDED';
ALTER TABLE "Celebration" ADD COLUMN "suspendedFrom" "CelebrationStatus", ADD COLUMN "suspendedAt" TIMESTAMP(3);
