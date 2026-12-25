/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { bindings, defineConfig } from "cf/config";
import type { WorkerConfig } from "cf/config";

const sharedWorkerConfig = {
  compatibilityDate: "2026-12-08",
  compatibilityFlags: ["nodejs_compat"],
  entrypoint: "./src/worker.ts",
  placement: { mode: "smart" },
  observability: { enabled: true },
} satisfies Partial<WorkerConfig>;

// Staging and previews have their own sender, so nobody takes a test email for
// a real one. Each Worker can send only from its own address.
function getEmailBindings(sender: string) {
  return {
    EMAIL: bindings.sendEmail({ allowedSenderAddresses: [sender] }),
    EMAIL_SENDER: bindings.text(sender),
  };
}

// The keys of the Stripe account of Ariakit FZ-LLC: live in production, and
// test everywhere else. `getStripeClient` lists the permissions of the secret
// key. The publishable key goes to the checkout page, but it names the account,
// so it stays out of this public file too.
function getStripeBindings() {
  return {
    STRIPE_SECRET_KEY: bindings.secret(),
    STRIPE_WEBHOOK_SECRET: bindings.secret(),
    STRIPE_PUBLISHABLE_KEY: bindings.secret(),
  };
}

// The mode is the Vite mode: `astro build --mode preview` selects the preview
// Worker, and `astro dev` (development) and `astro build` (production) select
// the production Worker. Pull request builds also set CLOUDFLARE_PREVIEW_BUILD,
// which makes `isPreview` true, so `cf previews deploy` uploads them as Workers
// Previews of the preview Worker.
export default defineConfig(({ mode, isPreview }) => {
  if (mode === "preview" || isPreview) {
    return {
      worker: {
        ...sharedWorkerConfig,
        name: "ariakit-preview",
        // The custom domain is managed in the dashboard, because listing it in
        // `domains` would make `cf deploy` replace the domain list and local
        // previews infer their origin from it. preview.ariakit.com also serves
        // Workers Previews on pr-<number>.preview.ariakit.com, and Cloudflare
        // Access protects every host of this Worker.
        workersDev: false,
        previewUrls: false,
        env: {
          SESSION: bindings.kv({ id: "77a040b4f42e4f2f984fb81b9d7866af" }),
          // Staging and all pull request previews share this database, so it
          // holds test data only. deploy-preview.yml refuses any other one.
          DB: bindings.d1({ id: "68c6e93b-a6ea-4331-ab1d-d7fbaa5b6c84" }),
          // Staging and all previews share this bucket too, and
          // deploy-preview.yml refuses any other one.
          COMPONENT_FILES: bindings.r2({
            name: "ariakit-component-files-preview",
          }),
          // The test keys of the Stripe account of Ariakit FZ-LLC. Code from a
          // pull request never gets the live keys.
          ...getStripeBindings(),
          ...getEmailBindings("no-reply-preview@ariakit.com"),
          BETTER_AUTH_SECRET: bindings.secret(),
          TURNSTILE_SECRET_KEY: bindings.secret(),
          GITHUB_CLIENT_ID: bindings.text("Ov23lipLV3XQJC61H5Nl"),
          GITHUB_CLIENT_SECRET: bindings.secret(),
          GOOGLE_CLIENT_ID: bindings.text(
            "1028628405019-shru5j22aj7e124cqamogo1r8sj5gq0r.apps.googleusercontent.com",
          ),
          GOOGLE_CLIENT_SECRET: bindings.secret(),
          ASSETS: bindings.assets(),
        },
      },
    };
  }
  return {
    worker: {
      ...sharedWorkerConfig,
      name: "ariakit",
      // The custom domains are managed in the dashboard, so without this, each
      // deploy turns ariakit.ariakit.workers.dev back on.
      workersDev: false,
      previewUrls: false,
      env: {
        SESSION: bindings.kv({ id: "0f9b6f7e893f4404919acd893a220ac4" }),
        DB: bindings.d1({ id: "da88ee9e-44fc-47dc-9c66-b98473a619c1" }),
        // GitHub holds the values of each environment, and the deploy workflows
        // list each secret by name. A local server reads the same names from
        // its environment.
        ...getStripeBindings(),
        ...getEmailBindings("no-reply@ariakit.com"),
        BETTER_AUTH_SECRET: bindings.secret(),
        TURNSTILE_SECRET_KEY: bindings.secret(),
        GITHUB_CLIENT_ID: bindings.text("Ov23liZYEjWi8duaW2HH"),
        GITHUB_CLIENT_SECRET: bindings.secret(),
        // TODO: When the site has a privacy policy, add its link to the Google
        // project, change the home page there to https://ariakit.com, and
        // verify the project. Google saves no change without the link, and it
        // shows the name and the logo only after the verification.
        // https://console.cloud.google.com/auth/branding?project=ariakit
        GOOGLE_CLIENT_ID: bindings.text(
          "1028628405019-ugvb7cas8m0h3dlu653nk3q6j8gjtld4.apps.googleusercontent.com",
        ),
        GOOGLE_CLIENT_SECRET: bindings.secret(),
        ASSETS: bindings.assets(),
        // The private store with the component files that the CLI downloads.
        // The deploy reads the name from here when it saves them. The
        // development server has a store of its own, on disk.
        COMPONENT_FILES: bindings.r2({
          name:
            mode === "development"
              ? "ariakit-component-files-local"
              : "ariakit-component-files",
        }),
      },
    },
  };
});
