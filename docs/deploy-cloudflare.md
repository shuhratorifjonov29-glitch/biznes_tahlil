# Публикация на Cloudflare Pages

Сайт статический: сборки нет, Cloudflare Pages раздаёт папку `site/` как есть (команда сборки нужна только как защитный барьер от заглушек).

## Первичная настройка

1. Cloudflare → **Workers & Pages** → **Create** → вкладка **Pages** → **Connect to Git**.
2. Подключите GitHub-репозиторий `biznes_tahlil`.
3. Параметры сборки:
   - Framework preset: **None**
   - Build command: **`[ "$CF_PAGES_BRANCH" != "main" ] || node tests/check-launch.cjs`** — production-сборка (ветка `main`) упадёт, пока в `site/` остались заглушки, а предпросмотры других веток деплоятся как обычно. Проверьте в документации Cloudflare Pages (Build configuration → Environment variables), что переменная `CF_PAGES_BRANCH` передаётся в сборку.
   - Build output directory: **`site`**
4. Production branch: **`main`**. Остальные ветки получают предпросмотр (preview-адрес на каждую ветку и PR).
5. После первого деплоя сайт доступен по адресу `<проект>.pages.dev`.
6. Позже: проект → **Custom domains** → подключить свой домен.

## Перед слиянием в `main`

Выполните оба шага:

```
npm test
npm run check:launch
```

`npm run check:launch` обязан завершиться с кодом 0 (напишет «Готово к запуску»). Сейчас он завершается с кодом 1, потому что в `site/` остались заглушки:

- значок партнёра (`data-placeholder="partner-badge"`, `[ЗНАЧОК ПАРТНЁРА]`);
- статус партнёра в первом экране (`data-placeholder="partner-status"` — проверить формулировку и снять атрибут);
- факты о партнёрстве (`data-placeholder="partner-facts"`, `[ФАКТЫ: …]`);
- скриншот воронки из демо-портала вместо иллюстрации (`data-placeholder="crm-screenshot"`);
- запрет индексации `noindex` во всех страницах;
- узбекская версия `site/uz/`: вычитка носителем языка (`data-placeholder="uz-review"`), отдельная CRM-форма на узбекском (`data-placeholder="crm-form-uz"`), текст политики `[SIYOSAT MATNI — YURISTDAN]`;
- ссылка и ник Telegram (`[TELEGRAM_URL]`, `[TELEGRAM]`);
- телефон (`[ТЕЛЕФОН]`);
- текст политики обработки персональных данных от юриста (`[ТЕКСТ ПОЛИТИКИ — ОТ ЮРИСТА]` в `site/policy.html`).

Не сливайте в `main`, пока все заглушки не заменены: `main` публикуется в прод.

## Как вставить CRM-форму

1. В `site/index.html` найдите `div.crm-form` (секция `#zapis`).
2. Вставьте внутрь код встраивания формы Битрикс24.
3. Удалите у этого `div` атрибут `data-placeholder` и текст в квадратных скобках `[CRM-ФОРМА БИТРИКС24]`.
4. Запустите `npm run check:launch` — форма больше не должна попадать в список заглушек.

## После подключения домена

- Сделайте `og:image` абсолютным URL: `https://<домен>/assets/img/logo.png` (сейчас путь относительный, потому что домена нет, и многие соцсети не покажут превью).
- Когда партнёры пришлют логотип в SVG или PNG большего размера, замените `site/assets/img/logo.png` (и при необходимости `favicon.png`, 64×64).
