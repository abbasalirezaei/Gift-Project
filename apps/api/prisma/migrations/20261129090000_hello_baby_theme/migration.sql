ALTER TABLE "Celebration"
  DROP CONSTRAINT "Celebration_cardTheme_check",
  ADD CONSTRAINT "Celebration_cardTheme_check"
    CHECK ("cardTheme" IN ('TAZHIB', 'HAFT_RANG', 'GOL_MORGH', 'HELLO_BABY'));
