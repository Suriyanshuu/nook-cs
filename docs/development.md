# Development

The product rules are in the root `README.md`. Read it before changing code or lessons.

## Layout

| Folder | What it holds |
|---|---|
| `web/` | React + TypeScript app (Vite). |
| `web/content/` | Lessons, modules, glossary and banned phrases as JSON, plus `schema.ts` (README §8). Lessons are content, not code. |
| `web/scripts/` | `validate-content.ts`, `lint-content.ts` (README §7), `check-size.ts`. |
| `web/e2e/` | Playwright tests for the README §14 automated checks. |
| `api/` | FastAPI server: optional 18+ accounts, sync, reports, contact, anonymous metrics, survey. |

## Run it

```sh
# Web (http://localhost:5173). Every lesson works without the API.
cd web && npm install && npm run dev

# API (http://127.0.0.1:8000, proxied by Vite at /api). Python 3.12.
cd api && python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Without `SMTP_HOST`, password-reset links are printed in the API log.

API environment variables: `DATABASE_URL` (default SQLite file; use a Postgres URL in production and add `psycopg[binary]`),
`ALLOWED_ORIGINS`, `APP_URL`, `COOKIE_SECURE=1` (production, HTTPS), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`.

## Checks

```sh
cd web
npm run check     # typecheck + lesson schema + content linter + unit tests (incl. theme contrast)
npm run e2e       # Playwright + axe. The Python test needs the internet; SKIP_NETWORK=1 skips it.
npm run build && npm run size
cd ../api && .venv/bin/python -m pytest -q
```

## Adding a lesson

1. Write `web/content/lessons/<id>.json` following `web/content/schema.ts`. Add its id to the module in `web/content/modules/`.
2. Every new term goes in the lesson's `terms` and in `web/content/glossary.json`. Add plurals to `forms`.
3. Code lines must be 60 characters or fewer (the linter checks this).
4. A diagram is an SVG component in `web/src/diagrams/<id>.tsx`, drawn with the `dg-*` CSS classes so every theme recolours it. A lesson refers to it with `diagram: { id, alt, caption, labels }`. The words inside the diagram come from `labels`, so the linter checks them.
5. Run `npm run validate-content` and `npm run lint-content`. Both must pass.

## Changing the UI

README §6 applies: a functional reason, batched releases, an entry in `CHANGELOG-FOR-LEARNERS.md`, and an update to `latestChange` in `web/src/lib/seen.ts` so learners see a "What changed" note once.
