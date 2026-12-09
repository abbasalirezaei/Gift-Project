ALTER TABLE "CardTemplate" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "CardTemplate" ADD COLUMN "usageCount" INTEGER NOT NULL DEFAULT 0;

UPDATE "CardTemplate" AS template
SET "publishedAt" = publication.first_publish
FROM (
  SELECT "targetId", MIN("createdAt") AS first_publish
  FROM "AdminAuditLog"
  WHERE "targetType" = 'CardTemplate'
    AND "action" = 'TEMPLATE_STATUS_CHANGED'
    AND metadata->>'status' = 'PUBLISHED'
  GROUP BY "targetId"
) AS publication
WHERE template.id::text = publication."targetId";

UPDATE "CardTemplate" AS template
SET "usageCount" = usage.total
FROM (
  SELECT design->>'templateSlug' AS slug, COUNT(*)::INTEGER AS total
  FROM "CelebrationDesign"
  WHERE design ? 'templateSlug'
  GROUP BY design->>'templateSlug'
) AS usage
WHERE template.slug = usage.slug;
