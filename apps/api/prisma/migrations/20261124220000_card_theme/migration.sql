ALTER TABLE "Celebration" ADD COLUMN "cardTheme" TEXT NOT NULL DEFAULT 'TAZHIB';
ALTER TABLE "Celebration" ADD CONSTRAINT "Celebration_cardTheme_check"
  CHECK ("cardTheme" IN ('TAZHIB', 'HAFT_RANG', 'GOL_MORGH'));
