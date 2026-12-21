# Ariakit Admin

The internal dashboard of Ariakit, at https://admin.ariakit.com. Staff use it to find accounts and purchases, link a purchase to an account, and grant or revoke a license by hand. Each change goes to a log, with the staff person and a reason.

## How it works

- One Cloudflare Worker, `ariakit-admin`, with [Hono](https://hono.dev). The pages render on the server and need no scripts. The styles use Tailwind CSS and Ariakit Tailwind from this repository.
- Cloudflare Access, application "Ariakit Admin", lets in only the people of its policy. The Worker also checks the header that Access signs (`src/access.ts`), so a request that skips Access gets `403`.
- The Worker reads both D1 databases of the site: production at `/`, and preview at `/preview/`. Preview is the database of preview.ariakit.com and the previews of pull requests, and holds test people only.
- Each change and its log entry are saved in one batch (`src/data.ts`), so one is never saved without the other.

## The tables

The site owns the tables: `src/schema.ts` exports the ones of `app/src/lib`, and the deploys of the site apply `app/migrations`. A change to a table and to the dashboard can land in one pull request.

## Develop

From the root of the repository:

```sh
pnpm -F admin db-migrate-local   # the tables, in both local databases
pnpm -F admin db-seed-local      # sample people and purchases
pnpm -F admin dev
```

A local server has no Access in front of it, so it signs everyone in as `dev@localhost`. Only development builds have this, and CI checks that the production build does not.

The tests run in the Workers runtime with `pnpm -F admin test`, so the root `pnpm test` leaves them out. `pnpm lint` and `pnpm tsc` cover the dashboard.

## Deploy

The "deploy" workflow deploys the dashboard after the site, in the same run and with the same approval. Before the dashboard, it checks that both databases have exactly the migrations of `app/migrations`. The deploy of preview.ariakit.com applies them to the preview database on each push to `main`.

The `Production` environment holds `ADMIN_CLOUDFLARE_API_TOKEN`, the token of the dashboard, which can also attach admin.ariakit.com.

## Staff

- To let a person open the dashboard, add their email address to the policy of the application "Ariakit Admin" in Cloudflare Zero Trust, under Access, Applications. They sign in with GitHub, and Access checks their primary GitHub email.
- To remove a person, take their address out of the policy, then revoke their sessions in Zero Trust, under My Team, Users. A session that Access already signed lasts up to 24 hours otherwise.
