# Deploy (Cloudflare Pages + D1)

The site and the API (`web/functions/api/[[path]].ts`) run on Cloudflare Pages at https://nook-cs.pages.dev. Data is in the D1 database `calm-cs` (location hint `apac`). Run every command from `web/`.

## Local run

```sh
npm run build
npx wrangler d1 migrations apply calm-cs --local
npx wrangler pages dev dist --port 8788
```

API tests against it: `cd api && API_BASE_URL=http://127.0.0.1:8788 API_LOG_FILE=<wrangler log> .venv/bin/python -m pytest -q`.
Browser tests against it: `PW_BASE_URL=http://127.0.0.1:8788 npx playwright test`.

## Deploy

```sh
npx wrangler d1 migrations apply calm-cs --remote   # only when web/migrations has a new file
npm run deploy                                      # builds, then deploys to project "nook-cs", branch main
```

First-time setup (already done): `npx wrangler d1 create calm-cs --location apac`, copy the `database_id` into `wrangler.toml`, then `npx wrangler pages project create nook-cs --production-branch main`.

## Password-reset email

Without `RESEND_API_KEY` the Function writes the reset link to the log (`npx wrangler pages deployment tail --project-name nook-cs`) and sends no email. To turn email on:

1. Verify a sending domain in Resend and set `EMAIL_FROM` in `wrangler.toml` to an address on it.
2. `npx wrangler pages secret put RESEND_API_KEY --project-name nook-cs`
3. `npm run deploy`

## Free plan: CPU and PBKDF2

The Free plan allows about 10 ms of CPU per request. Signup, login and reset each run PBKDF2-SHA256 (`PBKDF2_ITERATIONS` in `wrangler.toml`; Workers allows at most 100000). If signup or login fail with Error 1102 (CPU limit exceeded), lower `PBKDF2_ITERATIONS` and redeploy. Stored hashes keep their own count, and login re-hashes a password to the current count only when the current count is higher. On the Paid plan, keep 100000.
