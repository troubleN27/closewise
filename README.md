# Closewise

Closewise — простая CRM для небольших команд (2–10 человек): клиенты и компании, сделки по воронке продаж, задачи и отчёты в одном рабочем пространстве. Бесплатный тариф Free и тариф Pro по подписке.

Продукт доступен на русском и английском языках.

## Возможности

- **Клиенты и компании** — карточки с вкладками, фильтры, теги, массовые действия, проверка дублей, экспорт в CSV, импорт из CSV (Pro).
- **Воронки и сделки** — канбан с перетаскиванием (мышь, касание, клавиатура), список с фильтрами, выигрыш и проигрыш с причиной.
- **Задачи** — «Мои задачи» по срокам в часовом поясе пользователя, задачи в карточках.
- **Заметки, лента активности, глобальный поиск** (Ctrl/⌘+K).
- **Команда** — рабочие пространства, роли (владелец, администратор, участник), приглашения по email и ссылке.
- **Дашборд** — основные показатели на Free; выручка, конверсия, причины проигрыша, прогноз и результаты участников на Pro.
- **Тарифы** — Free и Pro (Stripe Checkout, личный кабинет Stripe, вебхуки, 14 дней пробного периода).
- **Онбординг** — пространство с примерами (компании, клиенты, сделки, задачи, заметки) или пустое; примеры удаляются одной кнопкой в настройках.
- **Публичный сайт** — главная, цены, условия использования и политика конфиденциальности; sitemap, robots, Open Graph.

## Стек

- **Next.js 16** (App Router, TypeScript) — сайт, приложение и API
- **Tailwind CSS 4 + shadcn/ui**, иконки lucide-react, уведомления Sonner; одна тёмная тема, шрифт Onest
- **GSAP** (`gsap`, `@gsap/react`) — анимации интерфейса и сайта (с учётом `prefers-reduced-motion`)
- **next-intl** — RU/EN
- **Neon (PostgreSQL)** + **Drizzle ORM** / drizzle-kit
- **Better Auth** — email и пароль, подтверждение email, сброс пароля, рабочие пространства и роли (плагин `organization`)
- **Stripe** — подписка Pro: Checkout, личный кабинет (Customer Portal), вебхуки; тестовый режим
- **nodemailer** (SMTP) + **React Email** — письма
- **Vitest** — юнит- и интеграционные тесты, **Playwright** — e2e-тесты и скриншоты для сайта

## Быстрый старт

Требования: Node.js 22+ (рекомендуется 24), npm.

```powershell
npm install
Copy-Item .env.example .env.local   # заполните значения
npm run db:migrate
npm run dev
```

Приложение откроется на http://localhost:3000 (корень перенаправляет на `/ru` или `/en` по языку браузера).

## Переменные окружения

Полный список — в [.env.example](.env.example). Файл `.env.local` не коммитится.

| Переменная | Назначение |
|---|---|
| `DATABASE_URL` | Pooled-строка подключения Neon (ветка `dev`) |
| `TEST_DATABASE_URL` | Ветка `test` для интеграционных тестов |
| `BETTER_AUTH_SECRET` | Секрет сессий; сгенерируйте: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` | Адрес приложения |
| `STRIPE_SECRET_KEY` | Секретный ключ Stripe тестового режима (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | Секрет подписи вебхуков (`whsec_…`) |
| `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY` | ID цен Pro — их записывает `npm run stripe:setup -- --write` |
| `SMTP_*`, `MAIL_FROM` | Отправка писем |

### Почта (Gmail)

Письма отправляются через SMTP Gmail с паролем приложения Google.

1. Включите двухэтапную аутентификацию в аккаунте Google: https://myaccount.google.com/signinoptions/twosv
2. Создайте пароль приложения: https://myaccount.google.com/apppasswords — введите название (например, `Closewise`) и скопируйте 16-значный пароль (пробелы можно не вводить).
3. Заполните в `.env.local`:
   - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`
   - `SMTP_USER` — полный адрес Gmail;
   - `SMTP_PASSWORD` — пароль приложения (не основной пароль аккаунта);
   - `MAIL_FROM` — `"Closewise <you@gmail.com>"`, адрес совпадает с `SMTP_USER` (иначе Gmail подставит адрес ящика сам).
4. Перезапустите `npm run dev`.

Ограничение Gmail — около 500 писем в сутки с одного аккаунта.

В режиме разработки без настроенного SMTP письма не отправляются, а ссылка из письма выводится в консоль сервера. В production отсутствие SMTP — ошибка.

### Stripe (тестовый режим)

Оплата работает в тестовом режиме Stripe (sandbox) — активировать аккаунт не нужно.

1. Зарегистрируйтесь на https://dashboard.stripe.com и включите тестовый режим (sandbox). В **Developers → API keys** скопируйте **Secret key** (`sk_test_…`) в `STRIPE_SECRET_KEY` в `.env.local`.
2. Создайте продукт и цены Pro ($29 в месяц, $290 в год) и настройте личный кабинет:
   ```powershell
   npm run stripe:setup -- --write
   ```
   Скрипт можно запускать повторно — он находит уже созданные продукт и цены. С `--write` ID цен записываются в `.env.local`, без флага — печатаются. Он же настраивает Customer Portal: смена периода оплаты, отмена в конце периода, смена карты, счета (изменить можно в **Settings → Billing → Customer portal**).
3. Вебхуки локально — через Stripe CLI (`winget install Stripe.StripeCli`). Во втором терминале рядом с `npm run dev`:
   ```powershell
   npm run stripe:listen
   ```
   Команда берёт тестовый ключ из `.env.local` (`stripe login` не нужен) и пересылает нужные события на `localhost:3000/api/stripe/webhook` (другой порт — `npm run stripe:listen -- --port 3100`). Она выводит `whsec_…` — это `STRIPE_WEBHOOK_SECRET` для локальной разработки; если в `.env.local` записан другой, команда предупредит — замените значение и перезапустите `npm run dev`. **Без запущенной команды оплата в Stripe проходит, но Pro в приложении не включается** — вебхук некому принять.
4. Проверка: **Настройки → Тариф и оплата → Перейти на Pro**, карта `4242 4242 4242 4242`, любая будущая дата и любой CVC. После оплаты страница показывает «Подписка активируется…», пока не придёт вебхук.

Пробный период (14 дней) выдаётся пространству один раз. Статус подписки меняется только по вебхукам Stripe; повторная доставка события ничего не меняет (таблица `stripe_events`).

### Neon

1. Создайте проект в Neon, ветки `dev` и `test` (compute 0.25 CU достаточно).
2. Скопируйте pooled-строки подключения в `DATABASE_URL` и `TEST_DATABASE_URL`.
3. Примените миграции: `npm run db:migrate` (dev) и `npm run db:migrate:test` (test).

## Команды

| Команда | Что делает |
|---|---|
| `npm run dev` | Сервер разработки |
| `npm run build` / `npm start` | Production-сборка и запуск |
| `npm run lint` | ESLint |
| `npm run typecheck` | Проверка типов TypeScript |
| `npm test` | Юнит- и интеграционные тесты (Vitest; интеграционным нужен `TEST_DATABASE_URL`) |
| `npm run test:e2e` | E2E-тесты Playwright (см. «Тесты») |
| `npm run screenshots` | Снять скриншоты приложения (3x) для сайта в `public/screenshots/` |
| `npm run db:generate` | Создать миграцию из `src/db/schema.ts` |
| `npm run db:migrate` | Применить миграции к `DATABASE_URL` |
| `npm run db:migrate:test` | Применить миграции к `TEST_DATABASE_URL` |
| `npm run db:studio` | Drizzle Studio |
| `npm run stripe:setup` | Продукт и цены Pro в Stripe, настройки Customer Portal (`-- --write` — записать ID цен в `.env.local`) |
| `npm run stripe:listen` | Пересылка вебхуков Stripe на локальный сервер — нужна, чтобы тестовая оплата включала Pro (`-- --port 3100` — другой порт) |
| `npm run auth:generate` | Перегенерировать таблицы Better Auth в `src/db/auth-schema.ts` |

## Тесты

- **Юнит-тесты** (`tests/unit`) — права, лимиты, расчёты дашборда, CSV, примеры данных, переводы (ключи RU и EN совпадают).
- **Интеграционные** (`tests/integration`) — изоляция пространств, роли, лимиты, вебхуки Stripe, импорт, примеры данных. Работают с веткой Neon `test` (`TEST_DATABASE_URL`) и удаляют за собой созданные записи.
- **E2E** (`tests/e2e`) — регистрация с подтверждением email → онбординг с примерами → создание сделки и перенос на другой этап → приглашение участника → лимит Free → переход на Pro тестовой картой в Stripe Checkout → снятие лимита; страницы сайта на RU и EN.

Тесты запускаются в установленном Google Chrome (`channel: "chrome"`). Перед первым запуском e2e войдите в Stripe CLI:

```powershell
stripe login
```

`npm run test:e2e` сам запускает:

- отдельный сервер разработки на порту 3100 (папка сборки `.next-e2e`, база — ветка `test`); письма не отправляются, а сохраняются в `.e2e/mail` — тест берёт из них ссылки;
- `stripe listen` с пересылкой вебхуков на порт 3100 (нужен Stripe CLI с выполненным `stripe login` и тестовые ключи Stripe в `.env.local`).

`npm run dev` на порту 3000 можно не останавливать. Созданные тестом пользователь, пространство и подписка Stripe удаляются после прогона. Отчёт о неудачном прогоне — `npx playwright show-report`.

`npm run screenshots` запускает тот же сервер, создаёт пространства с примерами на RU и EN и снимает приложение в 3x в `public/screenshots/`: доску целиком (`{locale}-deals.png`) и страницы без бокового меню (`{locale}-{name}-content.png`). Сайт подключает снимки статическим импортом (`src/lib/screenshot-images.ts`): размеры берутся из файлов, а хеш содержимого в адресе гарантирует, что после пересъёмки показывается новая версия, а не кэш старой.

## Структура

```
docs/               PRD и техническая спецификация
messages/           Переводы RU/EN (сайт, приложение, письма)
db/migrations/      SQL-миграции drizzle-kit
public/screenshots/ Скриншоты приложения для сайта (npm run screenshots)
scripts/            Служебные скрипты (Stripe, схема Better Auth, миграции тестовой БД)
src/app/[locale]/   Сайт, вход и регистрация, онбординг, приложение /app/{workspace}
src/app/api/auth/   Обработчик Better Auth
src/app/api/stripe/ Вебхук Stripe
src/components/     UI-компоненты (ui — shadcn/ui, marketing — сайт)
src/db/             Схема Drizzle и подключение
src/emails/         Шаблоны писем
src/i18n/           Настройки next-intl
src/lib/            Авторизация, права, тарифы, почта, валидация, примеры данных
src/server/         Серверные запросы и Server Actions
src/proxy.ts        Локали и защита /app
tests/              Юнит-, интеграционные и e2e-тесты
```

## Деплой

Деплой — на Vercel, база — Neon. Перед деплоем проверьте, что проект собирается: `npm run build`.

### 1. Neon

1. Проект в Neon (регион ближе к пользователям), compute 0.25 CU.
2. Pooled-строку подключения основной ветки сохраните — это `DATABASE_URL` для production.
3. Примените миграции к production-базе: временно укажите эту строку в `DATABASE_URL` в `.env.local`, выполните `npm run db:migrate` и верните строку ветки `dev`.

### 2. Stripe (тестовый режим)

1. В sandbox Stripe: ключ `sk_test_…` и `npm run stripe:setup` (см. «Stripe (тестовый режим)» выше) — продукт, цены $29 в месяц и $290 в год, настройки Customer Portal (смена периода, отмена в конце периода, обновление карты, счета).
2. **Developers → Webhooks → Add endpoint**: адрес `https://{ваш-домен}/api/stripe/webhook`, события `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.trial_will_end`.
3. Секрет подписи этого вебхука (`whsec_…`) — `STRIPE_WEBHOOK_SECRET` на хостинге; он отличается от секрета `stripe listen`.

### 3. Почта (Gmail)

Аккаунт Gmail с двухэтапной аутентификацией и паролем приложения — см. «Почта (Gmail)» выше. Переменные `SMTP_*` и `MAIL_FROM`. В production без SMTP письма не отправляются, и пользователи не смогут подтвердить email.

### 4. Vercel

1. **Add New → Project**, импортируйте репозиторий (Framework Preset — Next.js, настройки сборки по умолчанию).
2. **Settings → Environment Variables** — все переменные из `.env.example`, кроме `TEST_DATABASE_URL`:
   - `DATABASE_URL` — production-строка Neon;
   - `BETTER_AUTH_SECRET` — новый случайный секрет (не тот, что локально);
   - `BETTER_AUTH_URL` и `NEXT_PUBLIC_APP_URL` — `https://{ваш-домен}` без `/` в конце;
   - `STRIPE_*`, `SMTP_*`, `MAIL_FROM`.
3. **Deploy**. После смены `NEXT_PUBLIC_APP_URL` сделайте повторный деплой — переменная встраивается при сборке.
4. Если подключаете свой домен (**Settings → Domains**), обновите `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` и адрес вебхука Stripe.

### 5. Проверка после деплоя

1. Регистрация → письмо подтверждения приходит → онбординг «с примерами».
2. **Настройки → Тариф и оплата → Перейти на Pro**: тестовая карта `4242 4242 4242 4242`, любая будущая дата, любой CVC → статус «Пробный период».
3. В Stripe Dashboard у вебхука все события доставлены с ответом 200.
