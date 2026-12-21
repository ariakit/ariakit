# Ariakit Admin

The internal dashboard of Ariakit, at https://admin.ariakit.com. Staff use it to find accounts and purchases, link a purchase to an account, grant or revoke a license by hand, refund a payment, pass a team to another owner, and set the prices and promotions of the checkout. Each change goes to a log, with the staff person and a reason.

## How it works

- One Cloudflare Worker, `ariakit-admin`, with [Astro](https://astro.build). Each page in `src/pages/[...env]` loads its data and renders a React view from `src/views` with the style components of Ariakit UI. The server renders each view, and the view then hydrates in the browser, so components such as disclosures work. Each change is still a form that the server handles. A view sends its props to the browser, so it imports nothing that only the server can run, such as the database or Stripe: `src/rules.ts` holds the rules that both sides read.
- Cloudflare Access, application "Ariakit Admin", lets in only the people of its policy. The Worker also checks the header that Access signs (`src/access.ts`), so a request that skips Access gets `403`.
- The Worker reads both D1 databases of the site: production at `/`, and preview at `/preview/`. The `env` parameter of the routes picks the database, and `src/middleware.ts` refuses any other start of the address. Preview is the database of preview.ariakit.com and the previews of pull requests, and holds test data only. Those previews run code that nobody has reviewed yet and can read the database, so a change in preview saves the label "Staff" in place of the staff address.
- Astro refuses a form that another site sends. Astro also sends the Content Security Policy of each page, which allows only the scripts of the dashboard and the inline scripts that it hashes (`astro.config.ts`), and `src/headers.ts` adds the other security headers to the response of each page and endpoint.
- Each change and its log entry are saved in one batch (`src/change-log.ts`), so one is never saved without the other.
- A new price, promotion, or refund goes to Stripe first, with an idempotency key made from the id of the form. D1 then saves the result with its log entry, which has the id of the form. Each of these forms applies once: when the log already has its id, a later send of it, with any values, changes nothing and answers that it was sent before. The dashboard reads the Stripe account of Ariakit FZ-LLC: the live mode for production, and the test mode for preview. It cannot refund a payment of the legacy account.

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

Without `STRIPE_SECRET_KEY` and `PREVIEW_STRIPE_SECRET_KEY` in its environment, a local server shows the pages but no form that changes Stripe. To try the forms of the preview pages against the test mode of Stripe, give it the test key. A development build never uses the live key, because its production pages use a local copy of the database.

```sh
PREVIEW_STRIPE_SECRET_KEY="$(op environment secret get PREVIEW_STRIPE_SECRET_KEY --environment "Ariakit Admin" --reveal --format json | jq -je .value)" pnpm -F admin dev
```

The tests send the requests of the Stripe client to a fake Stripe (`tests/stripe.ts`).

The tests run in the Workers runtime with `pnpm -F admin test`, so the root `pnpm test` leaves them out. They render the views to HTML with the data of local databases. `pnpm lint` and `pnpm tsc` cover the dashboard.

## Deploy

The "deploy" workflow deploys the dashboard after the site, in the same run and with the same approval. Before the dashboard, it checks that production has exactly the migrations of `app/migrations`, and only warns for the preview database, which the previews of pull requests can change. The deploy of preview.ariakit.com applies the migrations to it on each push to `main`.

The `Production` environment holds the secrets of the dashboard. The deploy stops before any change when a Stripe key is missing, and the dashboard step fails without the token:

- `ADMIN_CLOUDFLARE_API_TOKEN`, the token of the dashboard, which can also attach admin.ariakit.com.
- `ADMIN_STRIPE_SECRET_KEY` and `ADMIN_PREVIEW_STRIPE_SECRET_KEY`, the live and test keys of the Stripe account of Ariakit FZ-LLC. They are restricted keys with write access to Charges and Refunds, Products, Prices, Coupons, and Promotion Codes, and read access to Payment Intents. A key with less access makes a change fail with the error that Stripe refused it.

The 1Password Environment "Ariakit Admin" holds the same keys as `STRIPE_SECRET_KEY` and `PREVIEW_STRIPE_SECRET_KEY`, the names that the Worker reads.

## Staff

- To let a person open the dashboard, add their email address to the policy of the application "Ariakit Admin" in Cloudflare Zero Trust, under Access, Applications. They sign in with GitHub, and Access checks their primary GitHub email.
- To remove a person, take their address out of the policy, then revoke their sessions in Zero Trust, under My Team, Users. A session that Access already signed lasts up to 24 hours otherwise.
