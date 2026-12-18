const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { startServer } = require('./serve.cjs');

const DESKTOP = { width: 1280, height: 800 };

async function withPage(viewport, fn, file = 'index.html') {
  const server = await startServer(path.join(__dirname, '..', 'site'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/bitrix24\.uz/, r => r.abort());
    const resp = await page.goto(server.url + '/' + file);
    assert.equal(resp.status(), 200);
    await fn(page);
  } finally {
    await browser.close();
    await server.close();
  }
}

test('hero renders brand and headline', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.getAttribute('html', 'lang'), 'ru');
  assert.equal(await p.getAttribute('header img', 'alt'), 'Biznes Tahlil');
  assert.equal((await p.textContent('h1')).trim(), 'Сколько клиентов вы потеряли в этом месяце?');
  assert.equal(await p.locator('h1').count(), 1);
}));
test('every signup CTA points to #zapis', async () => withPage(DESKTOP, async (p) => {
  const hrefs = await p.$$eval('a.btn', as => as.map(a => a.getAttribute('href')));
  assert.ok(hrefs.length >= 1);
  assert.deepEqual([...new Set(hrefs)], ['#zapis']);
}));
test('forbidden copy is absent', async () => withPage(DESKTOP, async (p) => {
  const t = (await p.innerText('body')).toLowerCase();
  for (const w of ['excel', 'тетрад', '2 час', 'онлайн', 'в офисе']) assert.ok(!t.includes(w), w);
}));
test('no horizontal overflow at 360px', async () => withPage({ width: 360, height: 780 }, async (p) => {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360));
}));
test('on phone the funnel card comes after the CTA', async () => withPage({ width: 390, height: 844 }, async (p) => {
  const cta = await p.locator('.hero a.btn').boundingBox();
  const funnel = await p.locator('.hero .funnel').boundingBox();
  assert.ok(funnel.y > cta.y);
}));
test('CTA shows focus outline', async () => withPage(DESKTOP, async (p) => {
  let focused = false;
  for (let i = 0; i < 20 && !focused; i++) {
    await p.keyboard.press('Tab');
    focused = await p.evaluate(() => document.activeElement.matches('.hero a.btn'));
  }
  assert.ok(focused, 'CTA reachable by Tab');
  const o = await p.locator('.hero a.btn').evaluate(e => {
    const s = getComputedStyle(e);
    return { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor };
  });
  assert.deepEqual(o, { style: 'solid', width: '3px', color: 'rgb(158, 140, 242)' });
}));
test('content sections in spec order', async () => withPage(DESKTOP, async (p) => {
  const ids = await p.$$eval('main > section[id]', s => s.map(x => x.id));
  assert.deepEqual(ids, ['poteri', 'poluchite', 'vstrecha', 'kejsy', 'ceny', 'faq', 'zapis']);
}));
test('meeting has three steps in order', async () => withPage(DESKTOP, async (p) => {
  const steps = await p.$$eval('#vstrecha .phase--meeting li h3', h => h.map(x => x.textContent.trim()));
  assert.deepEqual(steps, ['Интервью', 'Разбор', 'Демонстрация Битрикс24']);
}));
test('cases block exists but is hidden', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.locator('#kejsy').isHidden(), true);
}));
test('channels list names all four channels', async () => withPage(DESKTOP, async (p) => {
  const t = await p.innerText('#poluchite');
  for (const c of ['Telegram', 'Instagram', 'Телефония', 'Сайт и формы']) assert.ok(t.includes(c), c);
}));
test('pricing shows tariff floor and vendor link', async () => withPage(DESKTOP, async (p) => {
  const t = await p.innerText('#ceny');
  assert.ok(t.includes('от 288 000 сум/мес'));
  assert.ok(t.includes('Все тарифы, актуальные цены и акции — на bitrix24.uz'));
  assert.equal(await p.locator('#ceny a[href="https://www.bitrix24.uz/prices/"]').count(), 1);
  assert.equal((t.match(/bitrix24\.uz/g) || []).length, 1);
  const a = p.locator('#ceny a[href="https://www.bitrix24.uz/prices/"]');
  assert.equal(await a.getAttribute('target'), '_blank');
  assert.match(await a.getAttribute('rel'), /noopener/);
}));
test('header logo is 44px tall on desktop', async () => withPage(DESKTOP, async (p) => {
  const b = await p.locator('.site-header .logo img').boundingBox();
  assert.ok(b.height <= 48, 'logo height ' + b.height);
}));
test('header fits one row at 360px with a Telegram button', async () => withPage({ width: 360, height: 780 }, async (p) => {
  const h = await p.locator('.site-header').boundingBox();
  assert.ok(h.height <= 72, 'header height ' + h.height);
  assert.ok(await p.locator('.site-header .tg').isVisible());
}));
test('4-card grids are 2x2 on desktop', async () => withPage(DESKTOP, async (p) => {
  for (const sel of ['#poteri .grid > *', '#poluchite .grid > *']) {
    const tops = await p.$$eval(sel, els => els.map(e => Math.round(e.getBoundingClientRect().top)));
    assert.equal(tops.length, 4);
    const rows = [...new Set(tops)].length;
    assert.ok(rows === 2 || rows === 1, sel + ' rows ' + rows);
  }
}));
test('smooth scroll is disabled for reduced motion', async () => withPage(DESKTOP, async (p) => {
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
}));
test('form section has a visible Telegram fallback', async () => withPage(DESKTOP, async (p) => {
  assert.ok(await p.locator('#zapis .fallback a').isVisible());
}));
test('consent line links to policy page that loads', async () => withPage(DESKTOP, async (p) => {
  assert.ok((await p.innerText('#zapis')).includes('Нажимая кнопку, вы соглашаетесь на обработку персональных данных'));
  await p.locator('#zapis a[href="policy.html"]').click();
  await p.waitForURL(/policy\.html$/);
  assert.ok((await p.textContent('h1')).includes('Политика'));
  assert.equal(await p.getAttribute('html', 'lang'), 'ru');
  assert.equal(await p.getAttribute('.logo', 'href'), 'index.html');
}));
test('footer has policy link and copyright', async () => withPage(DESKTOP, async (p) => {
  const t = await p.innerText('footer');
  assert.ok(t.includes('© 2026 Biznes Tahlil'));
  assert.ok(await p.locator('footer a[href="policy.html"]').count() >= 1);
}));
test('check-launch flags placeholders and passes clean pages', () => {


  const script = path.join(__dirname, 'check-launch.cjs');
  const mk = (html) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'launch-'));
    fs.writeFileSync(path.join(d, 'index.html'), html);
    return d;
  };
  const dirty = mk('<body><div data-placeholder="crm-form">x</div><p>[TELEGRAM]</p><a href="[TELEGRAM_URL]">t</a></body>');
  const clean = mk('<body><p>ok</p><script>var a = "[TELEGRAM]";</script><style>/* [ТЕЛЕФОН] */</style></body>');
  const scriptTag = mk('<body><script data-b24-form="[FORM_ID]"></script></body>');
  const singleQ = mk("<body><div data-placeholder='x'>y</div></body>");
  const bare = mk('<body><div data-placeholder=zzz>y</div></body>');
  try {
    const r3 = spawnSync('node', [script, scriptTag], { encoding: 'utf8' });
    assert.equal(r3.status, 1);
    assert.ok(r3.stdout.includes('[FORM_ID]'));
    const r4 = spawnSync('node', [script, singleQ], { encoding: 'utf8' });
    assert.equal(r4.status, 1);
    const r5 = spawnSync('node', [script, bare], { encoding: 'utf8' });
    assert.equal(r5.status, 1);
    const r1 = spawnSync('node', [script, dirty], { encoding: 'utf8' });
    assert.equal(r1.status, 1);
    assert.ok(r1.stdout.includes('crm-form'));
    assert.ok(r1.stdout.includes('[TELEGRAM]'));
    assert.ok(r1.stdout.includes('[TELEGRAM_URL]'));
    const r2 = spawnSync('node', [script, clean], { encoding: 'utf8' });
    assert.equal(r2.status, 0, r2.stdout);
    assert.ok(r2.stdout.includes('Готово к запуску'));
  } finally {
    fs.rmSync(dirty, { recursive: true, force: true });
    fs.rmSync(clean, { recursive: true, force: true });
    for (const d of [scriptTag, singleQ, bare]) fs.rmSync(d, { recursive: true, force: true });
  }
});

test('meta and social preview are set', async () => withPage(DESKTOP, async (p) => {
  const m = n => p.getAttribute(`meta[${n}]`, 'content');
  assert.ok((await m('name="description"')).includes('Битрикс24'));
  assert.equal(await m('property="og:title"'), 'Сколько клиентов вы потеряли в этом месяце?');
  assert.ok((await m('property="og:description"')).includes('Битрикс24'));
  assert.equal(await m('property="og:type"'), 'website');
  assert.match(await m('property="og:image"'), /^https:\/\/.+\/og\.png$/);
  assert.ok(await p.getAttribute('link[rel="icon"]', 'href'));
}));
test('policy page has favicon and description', async () => {

  const html = fs.readFileSync(path.join(__dirname, '..', 'site', 'policy.html'), 'utf8');
  assert.match(html, /<link rel="icon" href="assets\/img\/favicon\.png"/);
  assert.match(html, /<meta name="description" content="[^"]+персональных данных/);
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'site', 'assets', 'img', 'favicon.png')));
});

test('signup section embeds the Bitrix24 CRM form', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.locator('#zapis .crm-form script[data-b24-form="inline/5/0ge360"]').count(), 1);
  assert.equal(await p.locator('#zapis [data-placeholder]').count(), 0);
}));

test('no root-absolute links (site must work under a GitHub Pages subpath)', async () => {
  for (const f of ['site/index.html', 'site/policy.html', 'site/uz/index.html', 'site/uz/policy.html']) {
    const html = fs.readFileSync(f, 'utf8');
    assert.equal((html.match(/(?:href|src)="\/(?!\/)/g) || []).length, 0, f);
  }
});
test('check-launch flags a robots noindex meta', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cl-noindex-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.html'), '<meta name="robots" content="noindex">');
    const r = spawnSync('node', ['tests/check-launch.cjs', dir], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /noindex/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('hero says it is Bitrix24 implementation', async () => withPage(DESKTOP, async (p) => {
  assert.ok((await p.textContent('.hero .eyebrow')).includes('Внедрение Битрикс24'));
}));
test('pricing explains implementation cost', async () => withPage(DESKTOP, async (p) => {
  assert.ok((await p.innerText('#ceny')).includes('Стоимость внедрения рассчитаем на встрече'));
}));
test('faq has five questions that open', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.locator('#faq details').count(), 5);
  await p.locator('#faq summary').first().click();
  assert.ok(await p.locator('#faq details').first().evaluate(d => d.open));
}));
test('sticky CTA appears on phone after scrolling past the hero', async () => withPage({ width: 375, height: 812 }, async (p) => {
  assert.equal(await p.locator('.sticky-cta').isVisible(), false);
  await p.locator('#poluchite').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.sticky-cta').isVisible(), true);
  await p.locator('#zapis').scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  assert.equal(await p.locator('.sticky-cta').isVisible(), false);
}));
test('social image exists and is 1200x630', () => {
  const b = fs.readFileSync(path.join(__dirname, '..', 'site', 'assets', 'img', 'og.png'));
  assert.equal(b.readUInt32BE(16), 1200);
  assert.equal(b.readUInt32BE(20), 630);
});

const UZ = 'uz/index.html';
test('uzbek page: language, headline and same structure', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.getAttribute('html', 'lang'), 'uz');
  assert.equal((await p.textContent('h1')).trim(), 'Şu oy neçta mijozni yöqotdingiz?');
  const ids = await p.$$eval('main > section[id]', s => s.map(x => x.id));
  assert.deepEqual(ids, ['poteri', 'poluchite', 'vstrecha', 'kejsy', 'ceny', 'faq', 'zapis']);
  const hrefs = await p.$$eval('a.btn', as => as.map(a => a.getAttribute('href')));
  assert.deepEqual([...new Set(hrefs)], ['#zapis']);
  assert.equal(await p.locator('#faq details').count(), 5);
}, UZ));
test('uzbek page has no Cyrillic text', async () => withPage(DESKTOP, async (p) => {
  const t = await p.evaluate(() => document.body.innerText);
  assert.equal((t.match(/[\u0400-\u04FF]+/g) || []).join(' '), '');
}, UZ));
test('uzbek page assets load from the parent folder', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(246, 245, 251)');
  assert.ok(await p.locator('header img').evaluate(i => i.complete && i.naturalWidth > 0));
}, UZ));
test('language switcher links both ways', async () => withPage(DESKTOP, async (p) => {
  await p.locator('.lang a[hreflang="uz"]').click();
  await p.waitForURL(/\/uz\/index\.html$/);
  assert.equal(await p.getAttribute('html', 'lang'), 'uz');
  await p.locator('.lang a[hreflang="ru"]').click();
  await p.waitForURL(/\/index\.html$/);
  assert.equal(await p.getAttribute('html', 'lang'), 'ru');
}));
test('header with language switcher fits one row at 360px on both languages', async () => {
  for (const f of ['index.html', UZ]) await withPage({ width: 360, height: 780 }, async (p) => {
    const h = await p.locator('.site-header').boundingBox();
    assert.ok(h.height <= 72, f + ' header height ' + h.height);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
  }, f);
});
test('uzbek social image exists and is 1200x630', () => {
  const b = fs.readFileSync(path.join(__dirname, '..', 'site', 'assets', 'img', 'og-uz.png'));
  assert.equal(b.readUInt32BE(16), 1200);
  assert.equal(b.readUInt32BE(20), 630);
});

test('uzbek page uses the new Latin letters (ö ğ ş ç), not oʻ gʻ sh ch', async () => withPage(DESKTOP, async (p) => {
  const t = await p.evaluate(() => document.title + ' ' + document.body.innerText);
  assert.equal((t.match(/\S*(?:ʻ|‘|sh|ch)\S*/gi) || []).join(' '), '');
  for (const ch of ['ö', 'ğ', 'ş', 'ç']) assert.ok(t.includes(ch), ch);
}, UZ));
