import '../src/database-env';
import { Occasion } from '@prisma/client';
import { prisma } from '../src/db';

const categories = [
  { slug: 'birthday', name: 'تولد', occasion: Occasion.BIRTHDAY, sortOrder: 10 },
  { slug: 'wedding', name: 'ازدواج', occasion: Occasion.WEDDING, sortOrder: 20 },
  { slug: 'anniversary', name: 'سالگرد', occasion: Occasion.ANNIVERSARY, sortOrder: 30 },
  { slug: 'graduation', name: 'فارغ‌التحصیلی', occasion: Occasion.GRADUATION, sortOrder: 40 },
  { slug: 'other', name: 'سایر مناسبت‌ها', occasion: Occasion.OTHER, sortOrder: 50 },
] as const;

async function seed() {
  for (const category of categories) {
    await prisma.occasionCategory.upsert({
      where: { locale_slug: { locale: 'fa-IR', slug: category.slug } },
      update: { name: category.name, occasion: category.occasion, sortOrder: category.sortOrder, isActive: true },
      create: { ...category, locale: 'fa-IR' },
    });
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});
