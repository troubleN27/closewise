# Closewise

Closewise — простая CRM для небольших команд (2–10 человек): клиенты и компании, сделки по воронке продаж, задачи и отчёты в одном рабочем пространстве. Бесплатный тариф Free и тариф Pro по подписке.

Продукт доступен на русском и английском языках.

## Стек

- **Next.js 16** (App Router, TypeScript) — сайт, приложение и API
- **Tailwind CSS 4 + shadcn/ui**, иконки lucide-react, уведомления Sonner
- **next-intl** — RU/EN
- **Neon (PostgreSQL)** + **Drizzle ORM** / drizzle-kit
- **Better Auth** — email и пароль, подтверждение email, сброс пароля, рабочие пространства и роли (плагин `organization`), вход через Google
- **Stripe** — подписка Pro: Checkout, личный кабинет (Customer Portal), вебхуки; тестовый режим
- **nodemailer** (SMTP) + **React Email** — письма
- **Vitest** — тесты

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
| `GOOGLE_CLIENT_ID/SECRET` | Необязательно; без них кнопка Google скрыта |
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
3. Вебхуки локально — через Stripe CLI (`winget install Stripe.StripeCli`):
   ```powershell
   stripe login
   ```
   ```powershell
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   Команда выводит `whsec_…` — это `STRIPE_WEBHOOK_SECRET` для локальной разработки. Перезапустите `npm run dev`.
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
| `npm run db:generate` | Создать миграцию из `src/db/schema.ts` |
| `npm run db:migrate` | Применить миграции к `DATABASE_URL` |
| `npm run db:migrate:test` | Применить миграции к `TEST_DATABASE_URL` |
| `npm run db:studio` | Drizzle Studio |
| `npm run stripe:setup` | Продукт и цены Pro в Stripe, настройки Customer Portal (`-- --write` — записать ID цен в `.env.local`) |
| `npm run auth:generate` | Перегенерировать таблицы Better Auth в `src/db/auth-schema.ts` |

## Структура

```
docs/               PRD и техническая спецификация
messages/           Переводы RU/EN (сайт, приложение, письма)
db/migrations/      SQL-миграции drizzle-kit
scripts/            Служебные скрипты (генерация схемы Better Auth, миграции тестовой БД)
src/app/[locale]/   Сайт, вход и регистрация, онбординг, приложение /app/{workspace}
src/app/api/auth/   Обработчик Better Auth
src/app/api/stripe/ Вебхук Stripe
src/components/     UI-компоненты (ui — shadcn/ui)
src/db/             Схема Drizzle и подключение
src/emails/         Шаблоны писем
src/i18n/           Настройки next-intl
src/lib/            Авторизация, почта, валидация, утилиты
src/server/         Серверные запросы и Server Actions
src/proxy.ts        Локали и защита /app
tests/              Тесты
```

## Деплой

### Stripe на сервере

1. Выполните шаги из раздела «Stripe (тестовый режим)» (ключ и `npm run stripe:setup`) и перенесите переменные `STRIPE_*` в настройки хостинга.
2. **Developers → Webhooks → Add endpoint**: адрес `https://{ваш-домен}/api/stripe/webhook`, события `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.trial_will_end`.
3. Секрет подписи этого вебхука (`whsec_…`) укажите в `STRIPE_WEBHOOK_SECRET` на хостинге — он отличается от секрета `stripe listen`.

Инструкция по Vercel будет дополнена на следующем этапе.
