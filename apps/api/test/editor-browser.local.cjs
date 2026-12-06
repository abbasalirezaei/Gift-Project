// Requires a production web build, local PostgreSQL, Chrome and playwright-core.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { randomUUID, randomBytes, createHash } = require('node:crypto');
const path = require('node:path');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { chromium } = require('playwright-core');
require('../dist/database-env');
const { prisma } = require('../dist/db');
const api = path.resolve(__dirname, '..'), web = path.resolve(api, '../web');
const origin = 'http://127.0.0.1:3381';
const evidence = mkdtempSync(path.join(tmpdir(), 'gift-editor-'));
const children = [];
function start(cwd, args, env) {
  const child = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, windowsHide: true, stdio: 'ignore' });
  children.push(child);
  return child;
}
async function ready(child, url) {
  for (let i = 0; i < 80; i++) {
    assert.equal(child.exitCode, null, 'Server exited: ' + url);
    if (await fetch(url).then(r => r.ok).catch(() => false)) return;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw Error('Server unavailable: ' + url);
}
async function run() {
  assert.ok(['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname));
  let browser, user;
  const ids = [];
  try {
    await ready(start(api, ['dist/main.js'], { API_PORT: '4381' }), 'http://127.0.0.1:4381/api/health');
    await ready(start(web, ['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3381'], { GIFT_API_ORIGIN: 'http://127.0.0.1:4381' }), origin + '/login');
    const token = randomBytes(32).toString('base64url');
    user = await prisma.user.create({ data: { displayName: 'آزمون مرورگر', authSessions: { create: {
      tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now()+300000) } } } });
    browser = await chromium.launch({channel:'chrome',headless:true});
    const context = await browser.newContext();
    await context.addCookies([{ name:'gift_session',value:token,url:origin }]);
    const page = await context.newPage();
    const title = 'از طرف همهٔ دوستان برای تو که همیشه کنارمان بودی '.repeat(2).trim();
    const dedication = 'این یادداشت کوچک را برای روزهای خوب پیش رو به تو تقدیم می‌کنیم. '.repeat(3).trim();
    for (const displayMode of ['CARD','BOARD']) {
      const card = await prisma.celebration.create({data:{slug:randomUUID(),title:'آزمون',occasion:'OTHER',currency:'IRR',
        members:{create:{userId:user.id,role:'OWNER'}},design:{create:{displayMode,design:{}}}}});
      ids.push(card.id);
      await page.goto(origin+'/dashboard/design/'+card.slug);
      for (const [theme,label] of Object.entries({TAZHIB:'مدار مرجانی',HAFT_RANG:'تای کاغذ',GOL_MORGH:'شکوفهٔ یاسی',HELLO_BABY:'سلام کوچولو'})) {
        await page.getByRole('button',{name:label,exact:true}).click();
        await page.getByLabel('عنوان',{exact:true}).fill(title);
        await page.locator('#appearance-copy textarea').fill(dedication);
        await Promise.all([
          page.waitForResponse(r => r.request().method() === 'POST' && r.url() === page.url() && r.ok()),
          page.getByRole('button',{name:'ذخیرهٔ طرح',exact:true}).click(),
        ]);
        await page.reload();
        assert.equal(await page.locator('#appearance-copy textarea').inputValue(),dedication);
        console.log('Restored',theme,displayMode);
        const preview = page.locator('.appearance-preview .celebration-card');
        assert.ok((await preview.innerText()).includes(title));
        assert.equal(await page.getByRole('button',{name:label,exact:true}).getAttribute('aria-pressed'),'true');
        for (const width of [390,1440]) {
          await page.setViewportSize({width,height:900});
          assert.ok(await preview.evaluate(el => el.querySelector('.celebration-card-paper').getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1), 'Text clipped: '+[theme,displayMode,width]);
          assert.ok(await preview.evaluate(el => el.scrollWidth <= el.clientWidth+1 && document.documentElement.scrollWidth <= innerWidth+1), 'Horizontal overflow: '+[theme,displayMode,width]);
          await preview.screenshot({path:path.join(evidence,[theme,displayMode,width].join('-')+'.png')});
        }
      }
    }
    console.log('Verified 16 editor layouts and 8 save/reload cycles.',evidence);
  } finally {
    await browser?.close();
    for (const child of children) child.kill();
    if (user) await prisma.$transaction([
      prisma.celebrationDesign.deleteMany({where:{celebrationId:{in:ids}}}),
      prisma.celebrationMember.deleteMany({where:{userId:user.id,celebrationId:{in:ids}}}),
      prisma.celebration.deleteMany({where:{id:{in:ids}}}),prisma.user.delete({where:{id:user.id}})]);
    await prisma.$disconnect();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
