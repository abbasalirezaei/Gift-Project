import assert from 'node:assert/strict';
import { seedCatalog } from '../prisma/seed';
import { prisma } from '../src/db';
import { occasionCatalog } from '../../web/app/occasion-catalog';

async function run() {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname));
  const rollback = new Error('rollback fixtures');
  await assert.rejects(prisma.$transaction(async tx => {
    await seedCatalog(tx);
    const slug = 'hello-baby-new-baby-card';
    await tx.cardTemplate.update({ where: { slug }, data: { name: 'عنوان ویراستار', status: 'ARCHIVED' } });
    await seedCatalog(tx);
    const saved = await tx.cardTemplate.findUniqueOrThrow({ where: { slug } });
    assert.equal(saved.name, 'عنوان ویراستار');
    assert.equal(saved.status, 'ARCHIVED');
    for (const category of occasionCatalog) {
      const rows = await tx.cardTemplate.findMany({ where: {
        occasionCategory: { slug: category.slug, locale: 'fa-IR' },
        design: { path: ['cardTheme'], equals: category.theme },
      }, select: { kind: true } });
      assert.deepEqual(new Set(rows.map(row => row.kind)), new Set(['CARD', 'BOARD']));
    }
    throw rollback;
  }, { timeout: 30000 }), error => error === rollback);
  console.log('Passed catalog coverage and reseed preservation; fixtures rolled back.');
}
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
