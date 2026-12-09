import '../src/database-env';
import { prisma } from '../src/db';
import { occasionCatalog } from '../../web/app/occasion-catalog';
import type { Prisma } from '@prisma/client';

export async function seedCatalog(tx: Prisma.TransactionClient) {
    const categoryIds = new Map<string, string>();
    for (const [index, category] of occasionCatalog.entries()) {
      const { slug, title, description, occasion, parentSlug } = category;
      const parentId = parentSlug ? categoryIds.get(parentSlug) : null;
      if (parentSlug && !parentId) throw new Error(`Missing parent category: ${parentSlug}`);
      const fields = { name: title, description, occasion, parentId, sortOrder: (index + 1) * 10, isActive: true };
      const saved = await tx.occasionCategory.upsert({
        where: { locale_slug: { locale: 'fa-IR', slug } },
        update: fields,
        create: { ...fields, locale: 'fa-IR', slug },
        select: { id: true },
      });
      categoryIds.set(slug, saved.id);

      for (const kind of ['CARD', 'BOARD'] as const) {
        const templateSlug = `${category.theme === 'HELLO_BABY' ? 'hello-baby' : 'illustrated'}-${slug}-${kind.toLowerCase()}`;
        const template = {
          name: title,
          description,
          occasion,
          occasionCategoryId: saved.id,
          kind,
          design: { cardTheme: category.theme },
          sortOrder: (index + 1) * 10,
        };
        await tx.cardTemplate.upsert({
          where: { slug: templateSlug },
          update: {},
          create: { ...template, slug: templateSlug, status: 'PUBLISHED', access: 'FREE', publishedAt: new Date() },
        });
      }
    }
}

if (require.main === module) prisma.$transaction(seedCatalog).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});
