# Лендинг Biznes Tahlil — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Одностраничный русскоязычный лендинг Biznes Tahlil (вариант A2), который записывает собственников на бесплатную встречу через CRM-форму Битрикс24.

**Architecture:** Статический сайт без сборки: HTML и один CSS-файл в папке `site/`, которую Cloudflare Pages раздаёт как есть. Тесты на `node:test` открывают страницу через предустановленный Playwright, страницу раздаёт крошечный локальный сервер из `tests/`. Отдельная проверка `check:launch` не пускает в прод страницу с незаполненными заглушками.

**Tech Stack:** HTML5, CSS (custom properties, flex/grid), Inter из Google Fonts, Node 18+ (`node:test`, `node:http`), Playwright (предустановлен, `require('playwright')`, без `npm install`).

**Spec:** `docs/superpowers/specs/2026-12-17-bitrix24-landing-design.md`
**Макет:** https://claude.ai/artifact/2ydPxFjTWvjpF9hCJm88is (артборд A2)

## Global Constraints

- В публичном тексте не должно быть слов: «Excel», «тетрад», «2 час», «онлайн», «в офисе», имён и фамилий людей.
- Длительность и место встречи не указываются нигде.
- Никаких придуманных цифр, отзывов и кейсов. Блок кейсов в разметке есть, но скрыт (`hidden`).
- Цвета: фон `#F6F5FB`; текст `#0B0B0F`; вторичный текст `#45444F`; карточка белая с рамкой `#E4E1F2`; лавандовый `#9E8CF2` только как заливка с чёрным текстом; ссылки и мелкие акценты `#4F3BC9`; CTA-кнопка `#0B0B0F` с белым текстом; «потери» `#C2410C`.
- Шрифт Inter, веса 400/500/600/700/800; H1 60px на десктопе, на телефоне 36px.
- Язык страницы `lang="ru"`. Узбекская версия и переключатель языка в этой итерации не публикуются.
- Все кнопки «Записаться…» ведут на якорь `#zapis`.
- В репозитории нет секретов и входящих вебхуков Битрикс24 (репозиторий публичный).
- Тариф: «от 288 000 сум/мес», ссылка `https://www.bitrix24.uz/prices/` (`target="_blank" rel="noopener"`), подпись «Актуальные цены и акции — на bitrix24.uz».
- Заглушки контента пишутся в квадратных скобках (`[TELEGRAM]`, `[ТЕЛЕФОН]`). CRM-форма до получения кода — элемент `data-placeholder="crm-form"`.

## Review Focus

1. **Телефон 360–390px.** Нет горизонтальной прокрутки, на первом экране воронка идёт после кнопки. Тест: `no horizontal overflow at 360px` (Task 1, затем повтор в Task 3).
2. **Запрещённые формулировки возвращаются при правке текста.** Тест: `forbidden copy is absent` проверяет весь видимый текст (Task 1, работает на всех следующих задачах).
3. **Заглушки уезжают в прод.** `npm run check:launch` падает, пока в `site/` есть `[` `]`-заглушки или `data-placeholder` (Task 3).
4. **Скрипт CRM-формы не загрузился** (Битрикс24 недоступен или заблокирован). Рядом с формой всегда видна запасная ссылка «Или напишите нам в Telegram». Тест: `form section has a visible Telegram fallback` (Task 3).
5. **Навигация с клавиатуры.** У CTA при фокусе с клавиатуры видна обводка. Тест: `CTA shows focus outline` (Task 1).

---

## Файлы

| Путь | Отвечает за |
|---|---|
| `site/index.html` | вся страница (RU) |
| `site/policy.html` | страница политики обработки персональных данных (каркас, текст — от юриста) |
| `site/assets/css/styles.css` | все стили, токены в `:root` |
| `site/assets/img/logo.png` | логотип (временный PNG 483×114 от пользователя, позже SVG) |
| `site/assets/img/favicon.png` | знак логотипа 64×64, вырезан из `logo.png` |
| `tests/serve.cjs` | `startServer(root: string): Promise<{url: string, close: () => Promise<void>}>` — статика на случайном порту |
| `tests/page.test.cjs` | тесты страницы |
| `tests/check-launch.cjs` | проверка заглушек перед запуском, exit 1 при находках |
| `package.json` | скрипты `test`, `check:launch`; без зависимостей |
| `docs/deploy-cloudflare.md` | настройка Cloudflare Pages |

Логотип лежит по адресу `/tmp/claude-0/-home-user-biznes-tahlil/14fbaa4b-7f51-5787-814d-5bf7c068a41a/images/1.png`. Если файла уже нет, попросите его у пользователя.

---

### Task 1: Каркас, тестовый стенд, шапка и первый экран

**Files:**
- Create: `package.json`, `tests/serve.cjs`, `tests/page.test.cjs`, `site/index.html`, `site/assets/css/styles.css`, `site/assets/img/logo.png`

**Interfaces:**
- Produces: `startServer(root)` из `tests/serve.cjs`; хелпер в `tests/page.test.cjs` — `withPage(viewport: {width:number,height:number}, fn: (page) => Promise<void>)`; CSS-переменные `--bg --ink --ink-2 --card --line --lav --accent --loss --cta`; классы `.container`, `.btn`, `.section`, `.eyebrow`, `.card`.

- [ ] **Step 1: Написать падающие тесты** в `tests/page.test.cjs`:

```js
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
test('no horizontal overflow at 360px', async () => withPage({width: 360, height: 780}, async (p) => {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 360));
}));
test('on phone the funnel card comes after the CTA', async () => withPage({width: 390, height: 844}, async (p) => {
  const cta = await p.locator('.hero a.btn').boundingBox();
  const funnel = await p.locator('.hero .funnel').boundingBox();
  assert.ok(funnel.y > cta.y);
}));
test('CTA shows focus outline', async () => withPage(DESKTOP, async (p) => {
  await p.keyboard.press('Tab'); // first focusable may be logo link; tab until .hero a.btn
  await p.locator('.hero a.btn').focus();
  const o = await p.locator('.hero a.btn').evaluate(e => getComputedStyle(e).outlineStyle);
  assert.notEqual(o, 'none');
}));
```

`DESKTOP = {width: 1280, height: 800}`. `withPage` запускает `chromium`, открывает `startServer('site')` и `url + '/index.html'`, после себя всё закрывает.

- [ ] **Step 2: Запустить и убедиться, что падает.** `npm test` → FAIL (нет `site/index.html`).

- [ ] **Step 3: Сделать стенд и страницу.**
  - `package.json`: `{"name":"biznes-tahlil-landing","private":true,"scripts":{"test":"node --test tests/","check:launch":"node tests/check-launch.cjs"}}`.
  - `tests/serve.cjs`: `node:http` и `fs`, MIME-типы для html/css/png/svg, порт `0`.
  - `site/index.html`:
    - `<head>`: charset, viewport, `<title>Biznes Tahlil — внедрение Битрикс24</title>`, Inter через `fonts.googleapis.com` (`display=swap`), `styles.css`.
    - `<header>`: логотип (`<a href="/">` + `<img src="assets/img/logo.png" alt="Biznes Tahlil" height="44">`), навигация «Как работаем» `#vstrecha`, «Цены» `#ceny`. Пункт «Кейсы» не выводить: блок скрыт. Переключателя языка нет.
    - `<main>` оборачивает все секции; `<section class="hero">` (без `id`): текст первого экрана дословно из спеки, раздел 5, блок 2. CTA `<a class="btn" href="#zapis">`. Карточка `.funnel` с четырьмя этапами шириной 100/82/62/42 % и тремя строками потерь.
    - Пустая `<section id="zapis">` — её наполнит Task 3.
  - `styles.css`:
    - токены из Global Constraints;
    - `.hero`: grid, две колонки `1fr 440px` от 900px, одна колонка ниже 900px; H1 `clamp(36px, 5vw, 60px)`;
    - `.btn:focus-visible { outline: 3px solid #4F3BC9; outline-offset: 3px }`;
    - контейнер `max-width: 1136px`, поля 24px на телефоне и 72px от 900px.
  - Скопировать логотип в `site/assets/img/logo.png`.

- [ ] **Step 4: Прогнать тесты.** `npm test` → все 6 PASS.

- [ ] **Step 5: Коммит.** `git add package.json tests site && git commit -m "Landing skeleton: header, hero, test harness"`

---

### Task 2: Блоки «Где теряются клиенты», «Что вы получите», «Как проходит встреча», «Что после встречи»

**Files:**
- Modify: `site/index.html`, `site/assets/css/styles.css`, `tests/page.test.cjs`

**Interfaces:**
- Consumes: классы `.section`, `.card`, `.eyebrow`, токены из Task 1.
- Produces: `section#poteri`, `section#poluchite`, `section#vstrecha`, `section#dalshe`.

- [ ] **Step 1: Написать падающие тесты.**

```js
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
```

- [ ] **Step 2: Запустить, убедиться, что падает.** `npm test` → 4 новых FAIL.

- [ ] **Step 3: Сверстать блоки.** Текст дословно:
  - **#poteri.** Заголовок «Где теряются клиенты». Четыре карточки:
    1. «Ночью написали в Instagram — утром клиент уже купил у других»
    2. «Менеджер уволился — клиенты ушли вместе с его телефоном»
    3. «Обещали перезвонить — и забыли»
    4. «Сколько заявок пришло и сколько из них купили — никто точно не знает»
  - **#poluchite.** Заголовок «Что вы получите». Подзаголовок «Все каналы — в одной CRM Битрикс24». Плитки каналов: Telegram, Instagram, Телефония, Сайт и формы; иконки — линейные SVG, `aria-hidden="true"`, без чужих логотипов. Ниже два пункта:
    - «Воронка и отчёты для собственника: видно, на каком этапе уходят клиенты»
    - «Всё под рукой с телефона»
  - **#vstrecha.** Заголовок «Как проходит бесплатная встреча». Нумерованный `<ol>` из трёх шагов:
    1. «Интервью» — «Как к вам приходят клиенты и кто с ними работает»
    2. «Разбор» — «Где именно теряются заявки и почему»
    3. «Демонстрация Битрикс24» — «Показываем на ваших процессах, а не на абстрактном примере»

    В конце блока CTA `#zapis`.
  - **#dalshe.** Заголовок «Что после встречи». Три шага: «План и коммерческое предложение» → «Внедрение» → «Обучение и поддержка». В HTML оставить комментарий `<!-- процесс ждёт подтверждения партнёрами -->`.
  - **#kejsy.** `<section id="kejsy" hidden>` с заголовком «Кейсы» и пустым списком.

  Стили: сетка карточек `repeat(auto-fit, minmax(240px, 1fr))`, отступ между секциями 96px на десктопе и 64px на телефоне.

- [ ] **Step 4: Прогнать тесты.** `npm test` → все PASS, тесты Task 1 тоже (`forbidden copy`, `overflow 360px`).

- [ ] **Step 5: Коммит.** `git commit -am "Landing: loss, channels, meeting, next-steps sections"`

---

### Task 3: Партнёр и тарифы, форма записи, политика, подвал, проверка перед запуском

**Files:**
- Modify: `site/index.html`, `site/assets/css/styles.css`, `tests/page.test.cjs`
- Create: `site/policy.html`, `tests/check-launch.cjs`

**Interfaces:**
- Consumes: `#zapis` из Task 1, `withPage`.
- Produces: `section#ceny`, наполненная `section#zapis`; `check-launch.cjs` печатает `файл:строка: заглушка` и выходит с кодом 1, если что-то нашёл.

- [ ] **Step 1: Написать падающие тесты.**

```js
test('pricing shows tariff floor and vendor link', async () => withPage(DESKTOP, async (p) => {
  const t = await p.innerText('#ceny');
  assert.ok(t.includes('от 288 000 сум/мес'));
  assert.ok(t.includes('Актуальные цены и акции — на bitrix24.uz'));
  const a = p.locator('#ceny a[href="https://www.bitrix24.uz/prices/"]');
  assert.equal(await a.getAttribute('target'), '_blank');
  assert.match(await a.getAttribute('rel'), /noopener/);
}));
test('form section has a visible Telegram fallback', async () => withPage(DESKTOP, async (p) => {
  assert.ok(await p.locator('#zapis .fallback a').isVisible());
}));
test('consent line links to policy page that loads', async () => withPage(DESKTOP, async (p) => {
  const a = p.locator('#zapis a[href="policy.html"]');
  assert.ok((await p.innerText('#zapis')).includes('Нажимая кнопку, вы соглашаетесь на обработку персональных данных'));
  await a.click(); await p.waitForURL(/policy\.html$/);
  assert.ok((await p.textContent('h1')).includes('Политика'));
}));
test('no horizontal overflow at 360px on the full page', ...);  // как в Task 1, после всех блоков
```

Плюс тест самой проверки в `tests/page.test.cjs`: `check-launch fails on placeholders` вызывает `child_process.spawnSync('node', ['tests/check-launch.cjs'])` и ожидает `status === 1` и `crm-form` в stdout. Пока заглушки есть, так и должно быть.

- [ ] **Step 2: Запустить, убедиться, что падает.** `npm test` → новые FAIL.

- [ ] **Step 3: Сверстать.**
  - **#ceny.** Заголовок «Официальный партнёр Битрикс24». Место под значок партнёра: `<div data-placeholder="partner-badge">[ЗНАЧОК ПАРТНЁРА]</div>`. Строки:
    - «Тарифы Битрикс24 — от 288 000 сум/мес»
    - ссылка «Все тарифы на bitrix24.uz»
    - мелко: «Актуальные цены и акции — на bitrix24.uz»
    - «Для крупных компаний — Энтерпрайз и интеграция с 1С, обсудим отдельно.»

    Пункт навигации «Цены» ведёт сюда.
  - **#zapis.** Заголовок «Запишитесь на бесплатную встречу». Под ним «Интервью, разбор ваших продаж и демонстрация Битрикс24». Блок `<div data-placeholder="crm-form" class="crm-form">[CRM-ФОРМА БИТРИКС24]</div>`; сюда позже встанет код встраивания, ничего больше править не придётся. Под формой:
    - `<p class="consent">Нажимая кнопку, вы соглашаетесь на обработку персональных данных — <a href="policy.html">политика</a>.</p>`
    - `<p class="fallback">Или напишите нам в Telegram: <a href="[TELEGRAM_URL]">[TELEGRAM]</a></p>`
  - **Подвал.** Логотип, `[ТЕЛЕФОН]`, `[TELEGRAM]`, «© 2026 Biznes Tahlil», ссылка на политику.
  - **policy.html.** Та же шапка (логотип ведёт на `/`). H1 «Политика обработки персональных данных», абзац `[ТЕКСТ ПОЛИТИКИ — ОТ ЮРИСТА]`, ссылка «Вернуться на главную».
  - **tests/check-launch.cjs.** Обходит `site/**/*.html`. Находит `data-placeholder=` и текстовые заглушки по regex `/\[[A-ZА-ЯЁ_ ]{3,}[^\]]*\]/` в теле страницы, но не внутри `<script>` и `<style>`. Печатает находки, exit 1. Если ничего нет, печатает «Готово к запуску», exit 0.

- [ ] **Step 4: Прогнать тесты.** `npm test` → все PASS. `npm run check:launch` → exit 1, в списке есть `crm-form`, `partner-badge`, `[TELEGRAM]`, `[ТЕЛЕФОН]`, `[ТЕКСТ ПОЛИТИКИ — ОТ ЮРИСТА]`.

- [ ] **Step 5: Коммит.** `git add -A site tests && git commit -m "Landing: pricing, signup form slot, policy, footer, launch check"`

---

### Task 4: Метаданные, превью и инструкция по Cloudflare Pages

**Files:**
- Modify: `site/index.html`, `site/policy.html`, `tests/page.test.cjs`
- Create: `site/assets/img/favicon.png`, `docs/deploy-cloudflare.md`

- [ ] **Step 1: Написать падающий тест.**

```js
test('meta and social preview are set', async () => withPage(DESKTOP, async (p) => {
  const m = n => p.getAttribute(`meta[${n}]`, 'content');
  assert.ok((await m('name="description"')).includes('Битрикс24'));
  assert.equal(await m('property="og:title"'), 'Сколько клиентов вы потеряли в этом месяце?');
  assert.match(await m('property="og:image"'), /logo\.png$/);
  assert.ok(await p.getAttribute('link[rel="icon"]', 'href'));
}));
```

- [ ] **Step 2: Запустить, убедиться, что падает.** `npm test` → FAIL.

- [ ] **Step 3: Добавить метаданные.**
  - `description`: «Внедрение Битрикс24: Telegram, Instagram и звонки в одной CRM. Бесплатная встреча — покажем, где вы теряете клиентов.»
  - `og:title`, `og:description` (тот же текст), `og:image`: `assets/img/logo.png`, `og:type`: `website`.
  - Favicon: левые 114×114 px из `logo.png` (знак), уменьшить до 64×64 через Pillow (`python3 -I`).
  - `docs/deploy-cloudflare.md`:
    - Cloudflare → Workers & Pages → Create → Pages → подключить GitHub-репозиторий;
    - Framework preset **None**, Build command **пусто**, Build output directory **`site`**;
    - Production branch `main`, остальные ветки — предпросмотр;
    - адрес `*.pages.dev`, позже Custom domains;
    - перед слиянием в `main` выполнить `npm test` и `npm run check:launch`.

- [ ] **Step 4: Прогнать тесты.** `npm test` → все PASS.

- [ ] **Step 5: Коммит.** `git add -A site docs tests && git commit -m "Landing: meta, favicon, Cloudflare Pages guide"`

---

## Что остаётся за пределами плана (ждёт партнёров)

Код CRM-формы, значок партнёра, контакты, текст политики, кейсы, узбекская версия, SVG-логотип, домен. `npm run check:launch` покажет, что из этого ещё не сделано.
