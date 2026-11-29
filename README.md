# Closewise

Closewise — простая CRM для небольших команд (2–10 человек): клиенты и компании, сделки по воронке продаж, задачи и отчёты в одном рабочем пространстве. Бесплатный тариф Free и тариф Pro по подписке.

Продукт доступен на русском и английском языках.

## Стек

- **Next.js 16** (App Router, TypeScript) — сайт, приложение и API
- **Tailwind CSS 4 + shadcn/ui**, иконки lucide-react, уведомления Sonner
- **next-intl** — RU/EN
- **Neon (PostgreSQL)** + **Drizzle ORM** / drizzle-kit
- **Better Auth** — email и пароль, подтверждение email, сброс пароля, рабочие пространства и роли (плагин `organization`), вход через Google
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
| `npm test` | Юнит-тесты (Vitest) |
| `npm run db:generate` | Создать миграцию из `src/db/schema.ts` |
| `npm run db:migrate` | Применить миграции к `DATABASE_URL` |
| `npm run db:migrate:test` | Применить миграции к `TEST_DATABASE_URL` |
| `npm run db:studio` | Drizzle Studio |
| `npm run auth:generate` | Перегенерировать таблицы Better Auth в `src/db/auth-schema.ts` |

## Структура

```
docs/               PRD и техническая спецификация
messages/           Переводы RU/EN (сайт, приложение, письма)
db/migrations/      SQL-миграции drizzle-kit
scripts/            Служебные скрипты (генерация схемы Better Auth, миграции тестовой БД)
src/app/[locale]/   Сайт, вход и регистрация, онбординг, приложение /app/{workspace}
src/app/api/auth/   Обработчик Better Auth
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

Инструкции по Stripe и Vercel будут дополнены по мере подключения оплаты.
