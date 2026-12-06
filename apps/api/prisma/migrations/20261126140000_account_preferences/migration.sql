ALTER TABLE "User"
  ADD COLUMN "preferredLocale" VARCHAR(10) NOT NULL DEFAULT 'fa-IR',
  ADD COLUMN "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "User"
  ADD CONSTRAINT "User_preferredLocale_supported" CHECK ("preferredLocale" IN ('fa-IR', 'en-US'));
