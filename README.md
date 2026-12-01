# Лендинг «перманент бровей» — инструкция

Одна страница + два юридических документа + чек-лист. Чистый HTML/CSS/JS, без сборщика,
без внешних CDN и шрифтов из интернета: файл открывается двойным кликом и работает офлайн
(кроме Метрики и webhook, которые подключаются отдельно).

Демо-мастер «Айгуль» вымышленный, все данные в `TODO_REPLACE.md`.
Логика страницы — в `strategy.md`, съёмка — в `MEDIA_PLAN.md`, допущения — в `ASSUMPTIONS.md`.

---

## Быстрый старт

```bash
# 1. Открыть как есть
xdg-open index.html

# 2. Или через локальный сервер (нужен для корректных путей и webhook-тестов)
python3 -m http.server 8000
# → http://127.0.0.1:8000/index.html
```

При проверке правок в CSS/JS открывай с cache-bust (`index.html?v=2`) или делай
hard reload: `python3 -m http.server` не отдаёт `Cache-Control`, и Chromium может
показывать старые стили.

Для правки текстов нужен Python 3.8+ (только стандартная библиотека):

```bash
python3 tools/build.py
# ok  index.html
# ok  leadmagnet.html
```

**Не редактируйте `index.html` и `leadmagnet.html` руками** — они перезаписываются сборкой.
Правки — в `content/content.json` и `tools/*.template.html`.

---

## Структура

```
index.html                  ← собрано из шаблона, править нельзя
leadmagnet.html             ← чек-лист «12 вопросов мастеру»
privacy.html                ← политика конфиденциальности (152-ФЗ)
consent.html                ← согласие на обработку данных
content/content.json        ← ВСЕ тексты страницы
tools/build.py              ← сборка: JSON → HTML
tools/index.template.html   ← вёрстка главной
tools/leadmagnet.template.html
assets/css/styles.css       ← стили главной (палитра, адаптив)
assets/css/leadmagnet.css
assets/css/legal.css
assets/js/analytics.js      ← UTM, события, Метрика
assets/js/forms.js          ← формы, валидация, webhook
assets/js/quiz.js           ← квиз на 6 шагов
assets/js/app.js            ← шапка, модалки, sticky bar, exit-intent
assets/fonts/*.woff2        ← Cormorant 500 + Inter 400–600 (self-hosted)
assets/img/                 ← favicon.svg, og-cover.jpg, hero-master*.jpg,
                              master.jpg, work-1..5.jpg, proof-before-after.jpg
robots.txt / sitemap.xml
```

### Порядок секций (под референс nasstysiia.ru)

hero → услуги → подход (sticky-табы) → работы → клиенты → этапы → о себе →
закулисье (стерильность) → честно (заживление) → цена → главный страх + форма A →
расчёт + форма B → эскиз → отзывы → запись → финальный CTA → вопросы → футер.

Порядок подключения скриптов фиксирован: `analytics.js → forms.js → quiz.js → app.js`
(все с `defer`). Менять порядок нельзя: `app.js` рассчитывает, что `window.LAND` уже есть.

---

## Как менять тексты

Все тексты лежат в `content/content.json`. Ключи совпадают с секциями страницы:

| Ключ | Что это |
|---|---|
| `meta` | `<title>`, `description`, OG-картинка |
| `brand` | Имя мастера, подпись, город, район |
| `tokens` | Цена, мастер, адрес, телефон, мессенджеры, часы работы |
| `heroes.a / b / c` | Три варианта первого экрана (двухстрочный H1) |
| `services` | Услуги: 3 техники, цена, срок |
| `situations` | «Кто приходит ко мне» + «Кому не подойдёт» |
| `blockA` | Страх «татуаж 2000-х» + первая форма |
| `visit`, `benefits`, `blockB` | Этапы, подход (3 пункта), расчёт 91 часа + вторая форма |
| `safety`, `healing` | Стерильность, боль и заживление |
| `price` | Что входит в 15 000 ₽ и «Почему не 3 000 ₽» |
| `master`, `portfolio`, `sketch`, `reviews` | О себе, работы, эскиз, отзывы |
| `faq` | Противопоказания (7) + вопросы (12) |
| `booking`, `final`, `footer` | Запись, финальный блок, подвал |
| `forms` | Подписи полей, тексты ошибок и успеха |
| `quiz` | 6 шагов, результат, thank-you |
| `leadmagnet` | Чек-лист |
| `analytics` | `metrikaId`, `webhook` |

После правки — `python3 tools/build.py`. Если в тексте нужны неразрывные пробелы
(«15 000 ₽», «2,5 часа»), вставляйте `\u00a0`, а не обычный пробел: иначе цена
и единицы могут разорваться на две строки.

**Чего нельзя делать в текстах:** выдумывать отзывы, цифры, «лучший мастер», гарантии
результата, медицинские обещания. Причины — в `ASSUMPTIONS.md`.

### Замена города, цены, бренда

1. `brand.city`, `brand.district`, `brand.name` (имя мастера), `brand.suffix`.
2. `tokens.price`, `tokens.priceShort` — и проверьте упоминания цены в `heroes`,
   `price.title`, `price.total`, `blockB.title`, `final.text` (там цена вписана в текст).
3. `tokens.district`, `tokens.address`, `tokens.mapsNote`, `tokens.seats`, `tokens.parking`.
   В `mapsNote` и `booking.contacts` убрать вымышленную вывеску.
4. `meta.title`, `meta.description`, `footer.brand`.
5. `privacy.html` и `consent.html` — оператор, адрес, e-mail (правятся руками, это не JSON).

Цена 15 000 ₽ встречается в 15 местах, везде с неразрывным пробелом. После замены
проверьте поиском по файлу: в редакторе ищите `15 000`, а в терминале —

```bash
python3 -c "s=open('content/content.json',encoding='utf-8').read();print(s.count('15\u00a0000'))"
```

---

## Подключение Метрики и заявок

### 1. Метрика

В `content/content.json` → `analytics.metrikaId` замените `{{METRIKA_ID}}` на номер счётчика
(только цифры). Пока стоит маркер, счётчик не грузится и события идут только в `dataLayer`.

### 2. Webhook для заявок

`analytics.webhook` — URL, куда уходит `POST` с JSON. Пока там `{{WEBHOOK_URL}}`,
работает **демо-режим**: форма показывает успех, заявка никуда не отправляется
(в консоли видно `[lead:demo]` при `window.__LAND_DEBUG = true`).

Подойдёт любой приёмник JSON: свой обработчик на VPS, n8n, Make, Google Apps Script,
Telegram-бот через Bot API. Требования: принимать `POST` с `Content-Type: application/json`
и отвечать `2xx`. Ответ парсить не обязательно.

Пример полезной нагрузки:

```json
{
  "page": "/index.html",
  "url": "https://example.ru/index.html?utm_source=ya&utm_campaign=brows",
  "variant": "a",
  "utm": { "utm_source": "ya", "utm_medium": "cpc", "utm_campaign": "brows" },
  "yclid": "1234567890",
  "gclid": "",
  "timestamp": "2026-12-01T09:15:00.000Z",
  "name": "Алина",
  "contact": "+7 (900) 123-45-67",
  "phone": "79001234567",
  "channel": "telegram",
  "form": "inline_a",
  "source": "block-a"
}
```

`form` = `inline_a` / `inline_b`, `channel` = `telegram` / `max` / `whatsapp`.
Если webhook ответил не-2xx или упал по сети — форма показывает ошибку
и кнопку повтора, заявка не «исчезает молча».

**Проверка ошибки:** временно поставьте в `webhook` несуществующий URL
(`http://127.0.0.1:8000/nope`), отправьте форму и убедитесь, что появился красный статус.

### 3. Цели в Метрике

Создайте цели типа «JavaScript-событие» с теми же именами, что в таблице ниже.
Минимум для запуска: `quiz_complete`, `form_submit_inline_a`, `form_submit_inline_b`.

---

## События

Все события уходят в `window.dataLayer` и, если задан `metrikaId`, в `ym(..., 'reachGoal', ...)`.

| Событие | Когда | Payload |
|---|---|---|
| `hero_cta_quiz` | Клик по кнопке квиза в hero | — |
| `quiz_start` | Открытие квиза | `entry` — откуда открыли |
| `quiz_step_2` … `quiz_step_6` | Переход на шаг | `step_name` |
| `quiz_complete` | Заявка из квиза отправлена | — |
| `form_submit_inline_a` | Отправка формы в блоке A | `channel` |
| `form_submit_inline_b` | Отправка формы в блоке B | `channel` |
| `messenger_click_telegram` / `_max` / `_whatsapp` | Клик по ссылке в мессенджер | `entry` |
| `phone_click` | Клик по `tel:` | — |
| `leadmagnet_open` | Открытие модалки чек-листа | `entry` |
| `faq_open` | Раскрытие вопроса | `question` |
| `scroll_75` | Прокрутка 75% страницы | — |
| `engaged_30s` | 30 секунд на странице | — |
| `exit_intent_shown` | Показан exit-intent | `after_seconds` |
| `thankyou_messenger_click` | Клик по мессенджеру на экране успеха | — |

UTM (`utm_*`, `yclid`, `gclid`) снимаются с URL при входе, лежат в `sessionStorage`
под ключом `land_utm` и переживают переходы внутри сайта. Без UTM заявка всё равно
отправится, просто с пустым объектом.

Отладка: в консоли `window.__LAND_DEBUG = true;` — события и demo-заявки печатаются в консоль.

---

## Hero-варианты

По умолчанию — вариант A (в HTML). Переключение: `index.html?v=b` или `?v=c`,
выбор запоминается в `sessionStorage`. H1 на странице всегда один, тексты берутся
из `content.json → heroes`.

Для A/B-теста в рекламе: два объявления на `?v=a` и `?v=b`, смотреть не CTR,
а `quiz_complete` и `form_submit_inline_*`.

---

## Деплой

Любой статический хостинг. Три варианта:

**Nginx на VPS** (полный контроль, бесплатно, нужен сервер):

```nginx
server {
    listen 443 ssl http2;
    server_name example.ru;
    root /var/www/brows;
    index index.html;
    location / { try_files $uri $uri/ =404; }
    location ~* \.(css|js|woff2|svg|png|webp|avif)$ {
        expires 30d; add_header Cache-Control "public, immutable";
    }
}
```

**GitHub Pages** — залить папку в репозиторий, включить Pages. Бесплатно, но
медленнее и без своего домена без DNS-настроек.

**Netlify / Cloudflare Pages** — drag-and-drop папки, HTTPS и домен из коробки.
Для одного лендинга — самый быстрый путь.

После деплоя:

1. В `sitemap.xml` и `robots.txt` заменить домен на реальный.
2. В `content.json → meta.domain` заменить `{{DOMAIN}}` (используется в canonical/OG).
3. Пересобрать, проверить, что `https://домен/privacy.html` и `/consent.html` открываются.
4. Проверить, что `robots.txt` не закрывает страницу от индексации.
5. Прогнать Lighthouse (цель: accessibility 1.0, SEO 1.0).

---

## Проверки перед публикацией

- [ ] Нет `{{...}}` в `index.html` (`grep -o "{{[A-Z_]*}}" index.html`).
- [ ] Нет демо-данных: телефон `+7 (900) 000-00-00`, `t.me/arka_demo`, «ул. Примерная».
- [ ] Квиз проходится на телефоне: 6 шагов, «Назад» работает, после перезагрузки предлагает продолжить.
- [ ] Обе формы отправляют заявку на реальный webhook и показывают ошибку при 500.
- [ ] Все ссылки в мессенджеры открываются, `tel:` звонит.
- [ ] 375 / 768 / 1440 px — нет горизонтальной прокрутки.
- [ ] `privacy.html` и `consent.html` доступны и с них работает «назад».
- [ ] Метрика видит `quiz_complete` (проверить в режиме «Вебвизор» или отладчике целей).

---

## Ограничения

- Нет бэкенда: заявки идут только через webhook, база не ведётся.
- Нет интеграции с YCLIENTS/Dikidi: запись подтверждает человек в мессенджере.
- Instagram Direct и WhatsApp не подключены (нет официального API для личных сообщений).
- Фото — реальные работы мастера из папки Айгуль; карта и скриншоты отзывов ещё
  не готовы, см. `MEDIA_PLAN.md`.
- Форма не отправляет файлы: фото бровей клиент присылает уже в мессенджере.
