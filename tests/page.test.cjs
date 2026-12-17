const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./serve.cjs');

const DESKTOP = { width: 1280, height: 800 };

async function withPage(viewport, fn) {
  const server = await startServer(path.join(__dirname, '..', 'site'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const resp = await page.goto(server.url + '/index.html');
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
  assert.deepEqual(o, { style: 'solid', width: '3px', color: 'rgb(79, 59, 201)' });
}));
test('content sections in spec order', async () => withPage(DESKTOP, async (p) => {
  const ids = await p.$$eval('main > section[id]', s => s.map(x => x.id));
  assert.deepEqual(ids.slice(0, 5), ['poteri', 'poluchite', 'vstrecha', 'dalshe', 'kejsy']);
}));
test('meeting has three steps in order', async () => withPage(DESKTOP, async (p) => {
  const steps = await p.$$eval('#vstrecha ol > li h3', h => h.map(x => x.textContent.trim()));
  assert.deepEqual(steps, ['Интервью', 'Разбор', 'Демонстрация Битрикс24']);
}));
test('cases block exists but is hidden', async () => withPage(DESKTOP, async (p) => {
  assert.equal(await p.locator('#kejsy').isHidden(), true);
}));
test('channels list names all four channels', async () => withPage(DESKTOP, async (p) => {
  const t = await p.innerText('#poluchite');
  for (const c of ['Telegram', 'Instagram', 'Телефония', 'Сайт и формы']) assert.ok(t.includes(c), c);
}));
