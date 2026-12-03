@AGENTS.md

# Closewise

CRM для небольших команд (SaaS, Free/Pro). Требования — `docs/PRD.md`, техническая спецификация и этапы — `docs/SPEC.md`.

## Порядок работы (SPEC, раздел 0)

- Проект делается строго по этапам из раздела 13 `docs/SPEC.md`.
- **Каждый этап — с чистым контекстом:** перед этапом выполняется `/clear` (или новая сессия). Всё нужное берётся из `docs/SPEC.md` и кода.
- В начале этапа: прочитать `docs/PRD.md` и `docs/SPEC.md`; в таблице 13.0 взять **первый этап со статусом «⬜ Не начат» или «🟡 В процессе»**; прочитать «Итог этапа» и заметки всех завершённых этапов; проверить, что git чистый и последний коммит `stage N: …` соответствует последнему завершённому этапу.
- План — только для текущего этапа. Следующие этапы не начинать.
- В конце этапа: `npm run build`, `npm run lint`, `npm test` (на Этапе 7 — и `npm run test:e2e`) проходят; сверить с «Готово, когда»; **отметить этап в `docs/SPEC.md`** (таблица 13.0 + блок «Итог этапа»); коммит `stage N: …`; краткий отчёт.
- Не добавлять функции вне SPEC и ничего из раздела 14 PRD. Новые библиотеки (кроме перечисленных в SPEC §1) — только по согласованию. Неясности — спрашивать.

## Главное правило данных (SPEC 0.12)

**Каждый запрос к данным CRM фильтруется по рабочему пространству** (`organization_id`). Никаких исключений. Идентификаторы связанных объектов из форм проверяются на принадлежность тому же пространству. Права и лимиты проверяются на сервере.

## Команды

```
npm run dev | build | lint | typecheck | test
npm run db:generate      # миграция из src/db/schema.ts
npm run db:migrate       # dev-ветка Neon (DATABASE_URL)
npm run db:migrate:test  # test-ветка Neon (TEST_DATABASE_URL)
npm run auth:generate    # таблицы Better Auth → src/db/auth-schema.ts
npm run test:e2e         # Playwright: свой dev-сервер :3100 на ветке test + stripe listen
npm run stripe:listen    # вебхуки Stripe → localhost:3000 (держать рядом с dev при проверке оплаты)
npm run screenshots      # скриншоты для сайта → public/screenshots/
```

## Структура и соглашения

- `src/app/[locale]/…` — все страницы под префиксом локали (`ru` по умолчанию, `en`). Приложение: `/{locale}/app/{workspaceSlug}/…`.
- `src/proxy.ts` — next-intl + оптимистичная проверка cookie сессии для `/app` и `/onboarding` (Next 16: `proxy` вместо `middleware`). Настоящая проверка сессии и членства — в серверных layout/страницах/actions.
- `src/lib/auth.ts` — Better Auth (runtime). Опции, влияющие на схему БД, — в `src/lib/auth-schema-options.ts` (используются и `scripts/auth-cli.config.ts` для `auth:generate`).
- `src/db/auth-schema.ts` генерируется CLI — руками не править. Таблицы CRM — в `src/db/schema.ts`. ID везде uuid.
- `src/server/*` — серверные запросы и Server Actions (`server-only`).
- Тексты — только в `messages/ru.json` и `messages/en.json` (ключи должны совпадать — проверяется тестом). Сообщения zod — ключи `validation.*`.
- Цвета и шрифт — SPEC §10 (токены в `src/app/globals.css`). UI — shadcn/ui (стиль radix-nova, формы через компонент `Field`).
- Секреты — только в `.env.local`; не коммитить и не выводить в чат.
- Windows/PowerShell, Docker не используется.
