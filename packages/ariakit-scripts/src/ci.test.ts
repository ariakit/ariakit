import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import {
  assertCIGate,
  ciTestGroups,
  ciWorkflowNames,
  createCIPlan,
  fetchCILabels,
  needsAllSystems,
  parseLockfileImporterChanges,
  parseChangedFiles,
  runCIGate,
  serializeCIGatePlan,
} from "./ci.ts";
import type { CIGateResult, CIWorkflowName, PackageJSONChange } from "./ci.ts";

function getResults(
  plan: ReturnType<typeof createCIPlan>,
  overrides: Record<string, CIGateResult> = {},
) {
  const results: Record<string, CIGateResult> = {
    plan: { result: "success" },
    plus_examples: { result: "success" },
  };
  for (const workflow of ciWorkflowNames) {
    results[workflow] = {
      result: plan.workflows[workflow] ? "success" : "skipped",
    };
  }
  return { ...results, ...overrides };
}

function getWorkflowRun(id: number, headRepository = "ariakit/ariakit") {
  return {
    id,
    html_url: `https://github.com/ariakit/ariakit/actions/runs/${id}`,
    workflow_id: 1,
    head_branch: "feature",
    event: "pull_request",
    head_repository: { full_name: headRepository },
  };
}

interface StubGitHubOptions {
  runs?: unknown[];
  cancelStatus?: number;
}

function stubGitHub({ runs = [], cancelStatus = 202 }: StubGitHubOptions) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.endsWith("/force-cancel")) {
      return new Response(null, { status: cancelStatus });
    }
    if (url.includes("/workflows/")) {
      return Response.json({ workflow_runs: runs });
    }
    return Response.json(getWorkflowRun(10));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function getGateOptions(results: Record<string, CIGateResult>, plan?: string) {
  return {
    plan,
    results: JSON.stringify(results),
    repository: "ariakit/ariakit",
    runId: "10",
    token: "token",
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function getPackageJSONChange(
  file: string,
  base: Record<string, unknown>,
  head: Record<string, unknown>,
): PackageJSONChange {
  return { file, base, head };
}

function expectSelectedWorkflows(
  plan: ReturnType<typeof createCIPlan>,
  workflows: readonly CIWorkflowName[],
) {
  expect(
    ciWorkflowNames.filter((workflow) => plan.workflows[workflow]),
  ).toEqual(workflows);
}

test("keeps core checks on every pull request", () => {
  const plan = createCIPlan(["readme.md"]);

  expect(plan.workflows).toEqual({
    main: true,
    app: false,
    perf: false,
    plus: false,
    release_preview: false,
    docs: false,
    og_images: false,
    cli: false,
  });
});

test("fails closed without dependency details and for CI infrastructure", () => {
  for (const file of [
    "pnpm-lock.yaml",
    "app/package.json",
    "app/astro.config.mjs",
    "app/cloudflare.config.ts",
    "nextjs/wrangler.jsonc",
    ".changeset/config.json",
    "website/build-pages/config.js",
    "packages/ariakit-components/package.json",
    "packages/ariakit-components/tsconfig.json",
    ".github/workflows/ci.yml",
    "packages/ariakit-scripts/src/ci.ts",
  ]) {
    const plan = createCIPlan([file]);
    expect(Object.values(plan.workflows).every(Boolean), file).toBe(true);
  }
});

test("selects CI from reviewed root dependency updates", () => {
  const plan = createCIPlan(["package.json", "pnpm-lock.yaml"], {
    changedLockfileImporters: ["."],
    packageJSONChanges: [
      getPackageJSONChange(
        "package.json",
        {
          devDependencies: {
            lefthook: "2.1.9",
            oxfmt: "0.59.0",
            vitest: "4.1.9",
          },
        },
        {
          devDependencies: {
            lefthook: "2.1.10",
            oxfmt: "0.60.0",
            vitest: "4.1.10",
          },
        },
      ),
    ],
  });

  expectSelectedWorkflows(plan, ["main", "app", "perf", "docs"]);
  expect(plan.perf).toEqual({ chrome: false, node: true });
});

test("scopes reviewed root build, release, and lint dependency updates", () => {
  const cases = [
    {
      dependencies: {
        "oxlint-tailwindcss": "1.19.0",
        "oxlint-plugin-comment-reflow": "0.3.0",
      },
      workflows: ["main"] as CIWorkflowName[],
    },
    {
      dependencies: { rimraf: "6.1.8" },
      workflows: ["main", "release_preview", "docs"] as CIWorkflowName[],
    },
    {
      dependencies: { glob: "15.0.19" },
      workflows: ["main", "app", "release_preview", "docs"] as CIWorkflowName[],
    },
    {
      dependencies: { visonaut: "0.6.12" },
      workflows: ["main", "app"] as CIWorkflowName[],
    },
    {
      dependencies: { "@changesets/cli": "3.2.1" },
      workflows: ["main", "release_preview"] as CIWorkflowName[],
    },
  ];
  for (const { dependencies, workflows } of cases) {
    const base = Object.fromEntries(
      Object.keys(dependencies).map((name) => [name, "0.0.1"]),
    );
    const plan = createCIPlan(["package.json", "pnpm-lock.yaml"], {
      changedLockfileImporters: ["."],
      packageJSONChanges: [
        getPackageJSONChange(
          "package.json",
          { devDependencies: base },
          { devDependencies: dependencies },
        ),
      ],
    });
    expectSelectedWorkflows(plan, workflows);
    expect(plan.perf).toEqual({ chrome: false, node: false });
  }
});

test("keeps browser previews for updates to their console assertions", () => {
  const plan = createCIPlan(["package.json", "pnpm-lock.yaml"], {
    changedLockfileImporters: ["."],
    packageJSONChanges: [
      getPackageJSONChange(
        "package.json",
        { devDependencies: { "vitest-fail-on-console": "0.10.0" } },
        { devDependencies: { "vitest-fail-on-console": "0.10.1" } },
      ),
    ],
  });

  expectSelectedWorkflows(plan, ["main", "app"]);
});

test("runs Docs for reviewed root type dependencies", () => {
  const plan = createCIPlan(["package.json", "pnpm-lock.yaml"], {
    changedLockfileImporters: ["."],
    packageJSONChanges: [
      getPackageJSONChange(
        "package.json",
        { devDependencies: { "@types/react": "19.2.16" } },
        { devDependencies: { "@types/react": "19.2.17" } },
      ),
    ],
  });

  expectSelectedWorkflows(plan, ["main", "docs"]);
});

test("keeps unreviewed root dependency updates on full CI", () => {
  const plan = createCIPlan(["package.json", "pnpm-lock.yaml"], {
    changedLockfileImporters: ["."],
    packageJSONChanges: [
      getPackageJSONChange(
        "package.json",
        { devDependencies: { vite: "8.1.4" } },
        { devDependencies: { vite: "8.1.5" } },
      ),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test.each([
  { file: "admin/package.json", workflows: ["main"] },
  {
    file: "app/package.json",
    workflows: ["main", "app", "perf", "og_images", "cli"],
  },
  { file: "examples/package.json", workflows: ["main"] },
  { file: "guide/package.json", workflows: ["main", "plus"] },
  {
    file: "nextjs/package.json",
    workflows: ["main", "app", "perf"],
  },
  {
    file: "packages/ariakit-ui/package.json",
    workflows: ["main", "app", "perf", "og_images", "cli"],
  },
  {
    file: "templates/react/package.json",
    workflows: ["main", "release_preview"],
  },
  { file: "website/package.json", workflows: ["main", "plus"] },
] satisfies Array<{ file: string; workflows: CIWorkflowName[] }>)(
  "selects CI from $file dependency updates",
  ({ file, workflows }) => {
    const importer = file.replace(/\/package\.json$/, "");
    const plan = createCIPlan([file, "pnpm-lock.yaml"], {
      changedLockfileImporters: [importer],
      packageJSONChanges: [
        getPackageJSONChange(
          file,
          { dependencies: { dependency: "1.0.0" } },
          { dependencies: { dependency: "1.0.1" } },
        ),
      ],
    });

    expectSelectedWorkflows(plan, workflows);
  },
);

test("keeps unknown workspace dependency updates on full CI", () => {
  const file = "foo/package.json";
  const plan = createCIPlan([file, "pnpm-lock.yaml"], {
    changedLockfileImporters: ["foo"],
    packageJSONChanges: [
      getPackageJSONChange(
        file,
        { dependencies: { dependency: "1.0.0" } },
        { dependencies: { dependency: "1.0.1" } },
      ),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("selects consumer CI for public package runtime dependencies", () => {
  const plan = createCIPlan(
    ["packages/ariakit-react/package.json", "pnpm-lock.yaml"],
    {
      changedLockfileImporters: ["packages/ariakit-react"],
      packageJSONChanges: [
        getPackageJSONChange(
          "packages/ariakit-react/package.json",
          { peerDependencies: { react: ">=18" } },
          { peerDependencies: { react: ">=19" } },
        ),
      ],
    },
  );

  expectSelectedWorkflows(plan, [
    "main",
    "app",
    "perf",
    "plus",
    "release_preview",
    "docs",
    "cli",
  ]);
  expect(plan.perf).toEqual({ chrome: true, node: false });
});

test("keeps public peer dependency metadata changes on full CI", () => {
  const file = "packages/ariakit-react-utils/package.json";
  const plan = createCIPlan([file], {
    packageJSONChanges: [
      getPackageJSONChange(
        file,
        {
          peerDependencies: { react: ">=18" },
          peerDependenciesMeta: { react: { optional: true } },
        },
        {
          peerDependencies: { react: ">=18" },
          peerDependenciesMeta: { react: { optional: false } },
        },
      ),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("keeps metadata for undeclared peers on full CI", () => {
  const file = "packages/ariakit-react-utils/package.json";
  const plan = createCIPlan([file], {
    packageJSONChanges: [
      getPackageJSONChange(
        file,
        { peerDependencies: {} },
        {
          peerDependencies: {},
          peerDependenciesMeta: { ghost: { optional: true } },
        },
      ),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("keeps other public package development dependencies on Main CI", () => {
  const plan = createCIPlan(
    ["packages/ariakit-react-utils/package.json", "pnpm-lock.yaml"],
    {
      changedLockfileImporters: ["packages/ariakit-react-utils"],
      packageJSONChanges: [
        getPackageJSONChange(
          "packages/ariakit-react-utils/package.json",
          { devDependencies: { react: "19.2.7" } },
          { devDependencies: { react: "19.2.8" } },
        ),
      ],
    },
  );

  expectSelectedWorkflows(plan, ["main"]);
});

test("runs Docs for public package type dependencies", () => {
  const file = "packages/ariakit-react-store/package.json";
  const plan = createCIPlan([file, "pnpm-lock.yaml"], {
    changedLockfileImporters: ["packages/ariakit-react-store"],
    packageJSONChanges: [
      getPackageJSONChange(
        file,
        { devDependencies: { "@types/use-sync-external-store": "1.4.0" } },
        { devDependencies: { "@types/use-sync-external-store": "1.5.0" } },
      ),
    ],
  });

  expectSelectedWorkflows(plan, ["main", "docs"]);
});

test("keeps private package development dependency updates on full CI", () => {
  const plan = createCIPlan(
    ["packages/ariakit-scripts/package.json", "pnpm-lock.yaml"],
    {
      changedLockfileImporters: ["packages/ariakit-scripts"],
      packageJSONChanges: [
        getPackageJSONChange(
          "packages/ariakit-scripts/package.json",
          { private: true, devDependencies: { react: "19.2.7" } },
          { private: true, devDependencies: { react: "19.2.8" } },
        ),
      ],
    },
  );

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("unions dependency CI with ordinary file heuristics", () => {
  const plan = createCIPlan(
    ["app/package.json", "pnpm-lock.yaml", "website/src/pages/index.tsx"],
    {
      changedLockfileImporters: ["app"],
      packageJSONChanges: [
        getPackageJSONChange(
          "app/package.json",
          { dependencies: { "@clerk/astro": "4.0.0" } },
          { dependencies: { "@clerk/astro": "4.0.1" } },
        ),
      ],
    },
  );

  expectSelectedWorkflows(plan, [
    "main",
    "app",
    "perf",
    "plus",
    "og_images",
    "cli",
  ]);
});

test("fails closed when the lockfile changes an unrelated importer", () => {
  const options = {
    packageJSONChanges: [
      getPackageJSONChange(
        "app/package.json",
        { dependencies: { "@clerk/astro": "4.0.0" } },
        { dependencies: { "@clerk/astro": "4.0.1" } },
      ),
    ],
    changedLockfileImporters: ["app", "website"],
  };
  const plan = createCIPlan(["app/package.json", "pnpm-lock.yaml"], options);

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("falls back to full CI for package metadata changes", () => {
  const plan = createCIPlan(["app/package.json"], {
    packageJSONChanges: [
      getPackageJSONChange(
        "app/package.json",
        { scripts: { build: "astro build" } },
        { scripts: { build: "astro check && astro build" } },
      ),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("does not scope lockfile changes without a dependency update", () => {
  const plan = createCIPlan(["app/package.json", "pnpm-lock.yaml"], {
    changedLockfileImporters: ["app"],
    packageJSONChanges: [
      getPackageJSONChange("app/package.json", {}, { devDependencies: {} }),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("keeps empty peer dependency metadata on full CI", () => {
  const file = "packages/ariakit-react-utils/package.json";
  const plan = createCIPlan([file], {
    packageJSONChanges: [
      getPackageJSONChange(file, {}, { peerDependenciesMeta: {} }),
    ],
  });

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("does not use package versions to scope lockfile changes", () => {
  const plan = createCIPlan(
    ["packages/ariakit-react/package.json", "pnpm-lock.yaml"],
    {
      changedLockfileImporters: ["packages/ariakit-react"],
      packageJSONChanges: [
        getPackageJSONChange(
          "packages/ariakit-react/package.json",
          { version: "0.4.35" },
          { version: "0.4.36" },
        ),
      ],
    },
  );

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("requires every changed manifest to scope the lockfile", () => {
  const plan = createCIPlan(
    [
      "app/package.json",
      "packages/ariakit-react/package.json",
      "pnpm-lock.yaml",
    ],
    {
      changedLockfileImporters: ["app", "packages/ariakit-react"],
      packageJSONChanges: [
        getPackageJSONChange(
          "app/package.json",
          { dependencies: { "@clerk/astro": "4.0.0" } },
          { dependencies: { "@clerk/astro": "4.0.1" } },
        ),
        getPackageJSONChange(
          "packages/ariakit-react/package.json",
          { version: "0.4.35" },
          { version: "0.4.36" },
        ),
      ],
    },
  );

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("rejects empty dependency metadata in grouped lockfile updates", () => {
  const plan = createCIPlan(
    ["app/package.json", "examples/package.json", "pnpm-lock.yaml"],
    {
      changedLockfileImporters: ["app", "examples"],
      packageJSONChanges: [
        getPackageJSONChange(
          "app/package.json",
          { dependencies: { "@clerk/astro": "4.0.0" } },
          { dependencies: { "@clerk/astro": "4.0.1" } },
        ),
        getPackageJSONChange(
          "examples/package.json",
          {},
          { devDependencies: {} },
        ),
      ],
    },
  );

  expect(Object.values(plan.workflows).every(Boolean)).toBe(true);
});

test("avoids full CI for generated publish metadata", () => {
  const plan = createCIPlan(
    [
      ".changeset/example.md",
      "packages/ariakit-react/CHANGELOG.md",
      "packages/ariakit-react/package.json",
    ],
    {
      baseRef: "main",
      packageJSONChanges: [
        getPackageJSONChange(
          "packages/ariakit-react/package.json",
          { version: "0.4.35" },
          { version: "0.4.36" },
        ),
      ],
    },
  );

  expectSelectedWorkflows(plan, ["main", "release_preview"]);
});

test("runs app, performance, docs, release, and website checks for package code", () => {
  const plan = createCIPlan([
    "packages/ariakit-components/src/dialog/dialog.ts",
  ]);

  expect(plan.workflows).toMatchObject({
    main: true,
    app: true,
    perf: true,
    plus: true,
    release_preview: true,
    docs: true,
    og_images: false,
  });
  expect(plan.perf).toEqual({ chrome: true, node: true });
});

test("splits Chrome and Node performance checks by affected surface", () => {
  const reactPlan = createCIPlan(["packages/ariakit-react/src/index.ts"]);
  expect(reactPlan.perf).toEqual({ chrome: true, node: false });

  const uiPlan = createCIPlan(["packages/ariakit-ui/src/styles/control.css"]);
  expect(uiPlan.perf).toEqual({ chrome: true, node: false });

  const benchmarkPlan = createCIPlan([
    "packages/ariakit-components/benchmark/tab-store.bench.ts",
  ]);
  expectSelectedWorkflows(benchmarkPlan, ["main", "perf"]);
  expect(benchmarkPlan.perf).toEqual({ chrome: false, node: true });

  const benchConfigPlan = createCIPlan(["vitest.bench.config.ts"]);
  expectSelectedWorkflows(benchConfigPlan, ["main", "perf"]);
  expect(benchConfigPlan.perf).toEqual({ chrome: false, node: true });

  const chromePerfPlan = createCIPlan([
    "app/src/sandbox/dialog-perf/chrome.perf.ts",
  ]);
  expectSelectedWorkflows(chromePerfPlan, ["main", "app", "perf"]);
  expect(chromePerfPlan.perf).toEqual({ chrome: true, node: false });
});

test("skips performance checks for non-perf app files and e2e tests", () => {
  for (const file of [
    "app/src/tests/app-shell.chrome.e2e.ts",
    "app/src/tests/account.e2e-helper.ts",
    "app/src/sandbox/dialog-nested/index.react.tsx",
    "app/src/pages/api/plus/billing.ts",
    "app/src/pages/og-image/api.ts",
    "app/public/og-image/default.png",
    "app/migrations/0009_device_code.sql",
    "app/src/docs/styles/index.mdx",
    "app/src/guides/ariakit-react/getting-started.mdx",
    "app/src/components/plus-landing/tracker.react.tsx",
    "app/src/lib/cli-version-gone.ts",
  ]) {
    const plan = createCIPlan([file]);
    expect(plan.workflows.perf, file).toBe(false);
    expect(plan.perf, file).toEqual({ chrome: false, node: false });
  }
});

test("runs Chrome performance checks for benchmarked app runtime files", () => {
  for (const file of [
    "app/src/sandbox/dialog-perf/index.react.tsx",
    "app/src/sandbox/ariakit-tailwind/index.react.tsx",
    "app/src/recipes/checkbox/index.mdx",
    "app/src/components/site-navigation.react.tsx",
    "app/src/styles/global.css",
    "app/src/content.config.ts",
    "app/src/lib/cli.ts",
    "app/src/lib/cli-version-notes.ts",
    "app/src/lib/install.ts",
    "app/src/lib/og-image.ts",
    "nextjs/app/tabs/nextjs/page.tsx",
  ]) {
    const plan = createCIPlan([file]);
    expect(plan.workflows.perf, file).toBe(true);
    expect(plan.perf, file).toEqual({ chrome: true, node: false });
  }
});

test("does not run performance checks for package tests", () => {
  const plan = createCIPlan([
    "packages/ariakit-components/src/dialog/dialog.test.ts",
  ]);

  expect(plan.workflows.main).toBe(true);
  expect(plan.workflows.perf).toBe(false);
});

test("runs the consumers of private UI source", () => {
  const plan = createCIPlan([
    "packages/ariakit-ui/src/styles/control.css",
    "packages/ariakit-ui/src/components/button.ariakit.react.tsx",
  ]);

  expectSelectedWorkflows(plan, ["main", "app", "perf", "og_images", "cli"]);
});

test("runs only core and CLI checks for the CLI package", () => {
  for (const file of [
    "packages/ariakit/src/index.ts",
    "packages/ariakit/src/index.test.ts",
    "packages/ariakit/readme.md",
    "packages/ariakit/package.json",
    "packages/ariakit/tsconfig.json",
    "packages/ariakit/fixtures/projects/vite/package.json",
    "packages/ariakit/fixtures/projects/vite/vite.config.ts",
  ]) {
    expectSelectedWorkflows(createCIPlan([file]), ["main", "cli"]);
  }
});

test("runs app checks for the CLI files that the app imports", () => {
  for (const file of [
    "packages/ariakit/fixtures/versions/2026-12-15/files.json",
    "packages/ariakit/src/api-examples.ts",
    "packages/ariakit/src/place-files.ts",
    "packages/ariakit/src/protocol.ts",
  ]) {
    expectSelectedWorkflows(createCIPlan([file]), ["main", "app", "cli"]);
  }
});

test("runs CLI checks for the server and the files of the CLI", () => {
  for (const file of [
    "app/migrations/0009_device_code.sql",
    "app/src/docs/components/button/index.react.tsx",
    "app/src/components/auth-emails.react.tsx",
    "app/src/components/bot-check.react.tsx",
    "app/src/components/plus-page/sign-in.react.tsx",
    "app/src/pages/_plus-layout.astro",
    "app/src/pages/device/[...path].astro",
    "app/src/pages/plus/index.astro",
    "app/src/pages/sign-in/[...path].astro",
    "app/src/pages/api/auth/[...all].ts",
    "app/src/pages/api/cli/v1/list.ts",
    "app/src/pages/api/plus/access.ts",
    "app/src/pages/api/plus/account.ts",
    "app/src/pages/api/plus/logins.ts",
    "app/src/worker.ts",
    "app/src/lib/auth.ts",
    "app/src/lib/auth-client.ts",
    "app/src/lib/bot-check.ts",
    "app/src/lib/checkout.ts",
    "app/src/lib/cli.ts",
    "app/src/lib/cli-version.ts",
    "app/src/lib/db-schema.ts",
    "app/src/lib/email.ts",
    "app/src/lib/flash.ts",
    "app/src/lib/framework.ts",
    "app/src/lib/fulfillment.ts",
    "app/src/lib/install.ts",
    "app/src/lib/license.ts",
    "app/src/lib/log-error.ts",
    "app/src/lib/logins.ts",
    "app/src/lib/membership.ts",
    "app/src/lib/nextjs.ts",
    "app/src/lib/offer.ts",
    "app/src/lib/path.ts",
    "app/src/lib/plus-client.react.ts",
    "app/src/lib/plus.server.ts",
    "app/src/lib/plus.ts",
    "app/src/lib/preview-config.ts",
    "app/src/lib/preview-discovery.ts",
    "app/src/lib/private-route.ts",
    "app/src/lib/sign-in-form.server.ts",
    "app/src/lib/source.ts",
    "app/src/lib/stripe.ts",
    "app/src/lib/teams.ts",
    "app/src/lib/versions.ts",
    "app/src/recipes/callout/preview.json",
    "app/src/styles/base.css",
    "nextjs/app/tabs/nextjs/page.tsx",
    "packages/ariakit-react-components/src/tab/tab.tsx",
    "packages/ariakit-tailwind/src/output.css",
    "packages/ariakit-ui/src/styles/badge.ts",
    "packages/ariakit-utils/src/dom.ts",
  ]) {
    expect(createCIPlan([file]).workflows.cli, file).toBe(true);
  }
  for (const file of [
    "app/src/docs/styles/index.mdx",
    "app/src/lib/auth.test.ts",
    "app/src/lib/schemas.ts",
    "app/src/pages/api/plus/billing.ts",
    "app/src/pages/index.astro",
    "app/src/recipes/callout/browser.test.ts",
    "app/src/recipes/callout/index.mdx",
    "app/src/styles/global.css",
    "nextjs/app/dialog-nextjs-app-router/page.tsx",
    "packages/ariakit-solid-components/src/tab/tab.tsx",
    "packages/ariakit-tailwind/src/output.test.ts",
    "packages/ariakit-ui/src/readme.md",
  ]) {
    expect(createCIPlan([file]).workflows.cli, file).toBe(false);
  }
});

test("runs app, OG image, and CLI checks for the Plus examples", () => {
  for (const file of [
    // A submodule is one path.
    "app/src/plus",
    "app/src/plus/recipes/dialog/steps/index.react.tsx",
  ]) {
    expectSelectedWorkflows(createCIPlan([file]), [
      "main",
      "app",
      "og_images",
      "cli",
    ]);
  }
});

test("runs app and CLI checks for the scripts of the CLI", () => {
  for (const file of [
    "packages/ariakit-scripts/src/cli-files-local.ts",
    "packages/ariakit-scripts/src/cli-files/index.ts",
    "packages/ariakit-scripts/src/cli-version.ts",
    "packages/ariakit-scripts/src/cli-version-test/index.ts",
  ]) {
    expectSelectedWorkflows(createCIPlan([file]), ["main", "app", "cli"]);
  }
  expectSelectedWorkflows(
    createCIPlan(["packages/ariakit-scripts/src/cli-files/save.test.ts"]),
    ["main", "app"],
  );
  // The command line of all scripts.
  expectSelectedWorkflows(
    createCIPlan(["packages/ariakit-scripts/src/index.ts"]),
    ciWorkflowNames,
  );
});

test("keeps checks required by other files alongside the CLI package", () => {
  const source = "packages/ariakit/src/index.ts";

  expectSelectedWorkflows(createCIPlan([source, ".changeset/example.md"]), [
    "main",
    "release_preview",
    "cli",
  ]);
  expectSelectedWorkflows(
    createCIPlan([source, "packages/ariakit-react/src/index.ts"]),
    ["main", "app", "perf", "plus", "release_preview", "docs", "cli"],
  );
  expectSelectedWorkflows(
    createCIPlan([source, "packages/ariakit-utils/src/misc.ts"]),
    ciWorkflowNames,
  );
});

test("scopes dependency updates of the CLI package", () => {
  const file = "packages/ariakit/package.json";
  const files = [file, "pnpm-lock.yaml"];
  for (const isPrivate of [true, undefined]) {
    const packageJSONChanges = [
      getPackageJSONChange(
        file,
        { private: isPrivate, dependencies: { zod: "4.0.0" } },
        { private: isPrivate, dependencies: { zod: "4.1.0" } },
      ),
    ];
    expectSelectedWorkflows(
      createCIPlan(files, {
        changedLockfileImporters: ["packages/ariakit"],
        packageJSONChanges,
      }),
      ["main", "cli"],
    );
    expectSelectedWorkflows(
      createCIPlan(files, {
        changedLockfileImporters: ["app", "packages/ariakit"],
        packageJSONChanges,
      }),
      ciWorkflowNames,
    );
  }
});

test("keeps checks required by other files alongside private UI source", () => {
  const source = "packages/ariakit-ui/src/styles/control.ts";
  const plan = createCIPlan([source, ".changeset/example.md"]);

  expectSelectedWorkflows(plan, [
    "main",
    "app",
    "perf",
    "release_preview",
    "og_images",
    "cli",
  ]);
  expectSelectedWorkflows(
    createCIPlan([source, "packages/ariakit-react/src/index.ts"]),
    ciWorkflowNames,
  );
  expectSelectedWorkflows(
    createCIPlan([source, "packages/ariakit-ui/package.json"]),
    ciWorkflowNames,
  );
});

test("runs only core checks for the unit tests of the app", () => {
  for (const file of [
    "app/src/lib/cli-version.test.ts",
    "app/src/test-utils/test-files.test.ts",
  ]) {
    expectSelectedWorkflows(createCIPlan([file]), ["main"]);
  }
});

test("runs app checks for browser tests and the code of unit tests", () => {
  for (const file of [
    "app/src/docs/styles/utilities/ak-ink/contrast/browser.test.ts",
    "app/src/lib/cli-version.ts",
    "app/src/recipes/tooltip/avatars/chrome.test.ts",
    "app/src/sandbox/dialog-scrollable-backdrop/chrome.e2e.ts",
    "app/src/test-utils/browser/setup.ts",
    "app/src/tests/app-shell.chrome.e2e.ts",
  ]) {
    const plan = createCIPlan(["app/src/lib/cli-version.test.ts", file]);
    expect(plan.workflows.app, file).toBe(true);
  }
});

test("runs only core checks for the dashboard", () => {
  const plan = createCIPlan([
    "admin/src/index.tsx",
    "admin/tests/routes.test.ts",
    "admin/astro.config.ts",
    "admin/vitest.config.ts",
  ]);

  expectSelectedWorkflows(plan, ["main"]);
});

test("scopes app content collection config to app consumers", () => {
  const plan = createCIPlan(["app/src/content.config.ts"]);

  expectSelectedWorkflows(plan, ["main", "app", "perf", "og_images", "cli"]);
  expect(plan.perf).toEqual({ chrome: true, node: false });
});

test("falls back to full CI for unknown non-documentation paths", () => {
  for (const file of [
    "tooling/new-config.json",
    "tooling/new-config.test.ts",
  ]) {
    const plan = createCIPlan([file]);
    expect(Object.values(plan.workflows).every(Boolean), file).toBe(true);
  }
});

test("runs generated asset workflows only for their inputs", () => {
  const stylesPlan = createCIPlan(["app/src/styles/button.css"]);
  expect(stylesPlan.workflows.og_images).toBe(true);

  const ogPlan = createCIPlan(["app/src/pages/og-image/api.ts"]);
  expect(ogPlan.workflows.og_images).toBe(true);
});

test("runs OG generation for the examples and text that the images show", () => {
  for (const file of [
    "app/src/recipes/tabs/gallery.mdx",
    "app/src/recipes/tabs/segmented/index.react.tsx",
    "app/src/docs/components/dialog/index.react.tsx",
    "app/src/components/crosshair.react.tsx",
    "app/src/lib/site-pages.ts",
    "packages/ariakit-ui/src/components/dialog.ariakit.react.tsx",
  ]) {
    expect(createCIPlan([file]).workflows.og_images, file).toBe(true);
  }
});

test("skips OG generation for pull requests from forks", () => {
  for (const file of [
    "app/src/pages/og-image/api.ts",
    // Runs all the other workflows.
    ".github/workflows/ci.yml",
  ]) {
    const plan = createCIPlan([file], { isFork: true });
    expect(plan.workflows.og_images, file).toBe(false);
    expect(plan.reasons.og_images, file).toEqual([]);
    expect(plan.workflows.app, file).toBe(true);
  }
});

test("runs OG generation for package runtime imported by the renderer", () => {
  for (const file of [
    "packages/ariakit-tailwind/src/output.css",
    "packages/ariakit-ui/src/styles/ui.css",
    "packages/ariakit-utils/src/misc.ts",
  ]) {
    expect(createCIPlan([file]).workflows.og_images, file).toBe(true);
  }
});

test("skips OG generation for unrelated app and package files", () => {
  for (const file of [
    "packages/ariakit-react-components/src/popover/popover-arrow-path.ts",
    "packages/ariakit-react-components/src/popover/popover.test.ts",
    "packages/ariakit-react-components/readme.md",
    "app/src/sandbox/dialog-nested/index.react.tsx",
    "app/src/tests/app-shell.chrome.e2e.ts",
    "app/src/recipes/tabs/chrome.test.ts",
    "app/src/components/site-navigation.react.tsx",
    "app/src/pages/api/plus/billing.ts",
  ]) {
    expect(createCIPlan([file]).workflows.og_images, file).toBe(false);
  }
});

test("runs release previews for changesets only on main pull requests", () => {
  expect(
    createCIPlan([".changeset/example.md"], { baseRef: "main" }).workflows
      .release_preview,
  ).toBe(true);
  expect(
    createCIPlan([".changeset/example.md"], { baseRef: "next" }).workflows
      .release_preview,
  ).toBe(false);
});

test("runs all tests of the plan without CI labels", () => {
  const file = "packages/ariakit-react-components/src/dialog/dialog.tsx";
  const plan = createCIPlan([file]);
  expect(plan.workflows.perf).toBe(true);
  for (const labels of [[], ["bug", "perf", "ci:chrome", "ci: full"]]) {
    expect(createCIPlan([file], { labels })).toEqual(plan);
  }
  expect(plan.skippedTests).toEqual([]);
});

test("runs only the tests that the CI labels select", () => {
  const file = "packages/ariakit-react-components/src/dialog/dialog.tsx";
  const { workflows, perf } = createCIPlan([file]);

  const chromePlan = createCIPlan([file], { labels: ["bug", "ci: chrome"] });
  expect(chromePlan.skippedTests).toEqual([
    "firefox",
    "safari",
    "react-18",
    "perf",
  ]);
  expect(chromePlan.workflows).toEqual({ ...workflows, perf: false });
  expect(chromePlan.perf).toEqual({ chrome: false, node: false });

  const perfPlan = createCIPlan([file], { labels: ["ci: perf", "ci: safari"] });
  expect(perfPlan.skippedTests).toEqual(["chrome", "firefox", "react-18"]);
  expect(perfPlan.workflows).toEqual(workflows);
  expect(perfPlan.perf).toEqual(perf);
});

test("does not add tests to the plan with CI labels", () => {
  const plan = createCIPlan(["readme.md"]);
  const labels = ["ci: chrome", "ci: perf"];
  expect(createCIPlan(["readme.md"], { labels }).workflows).toEqual(
    plan.workflows,
  );
});

test("reads the labels when it plans, not when the event starts", async () => {
  const fetchMock = vi.fn(async (_url: string) => {
    return Response.json([{ name: "ci: chrome" }, { name: "bug" }]);
  });
  vi.stubGlobal("fetch", fetchMock);
  const options = { repository: "ariakit/ariakit", token: "token" };
  expect(await fetchCILabels({ ...options, pullRequest: "10" })).toEqual([
    "ci: chrome",
    "bug",
  ]);
  expect(fetchMock.mock.calls[0]?.[0]).toContain("/issues/10/labels?");
});

test("runs all tests when GitHub does not return the labels", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 502 })),
  );
  const options = { repository: "ariakit/ariakit", token: "token" };
  expect(await fetchCILabels({ ...options, pullRequest: "10" })).toEqual([]);
});

test("lets the workflows skip each group of browser tests", () => {
  const readWorkflow = (name: string) => {
    return readFileSync(
      join(import.meta.dirname, "../../../.github/workflows", name),
      "utf8",
    );
  };
  const getSkippableTests = (workflow: string) => {
    const matches = workflow.matchAll(
      /!contains\(inputs\.skip-tests, '(.+?)'\)/g,
    );
    return [...matches].map((match) => match[1]);
  };
  const browserTests = ciTestGroups.filter((group) => group !== "perf");
  expect(getSkippableTests(readWorkflow("main.yml"))).toEqual(browserTests);
  // React 18 has no Playwright tests.
  expect(getSkippableTests(readWorkflow("app.yml"))).toEqual(
    browserTests.filter((group) => group !== "react-18"),
  );
});

test("keeps both paths when git reports a rename", () => {
  expect(
    parseChangedFiles(
      [
        "M",
        "readme.md",
        "R100",
        "packages/old/src/index.ts",
        "packages/new/src/index.ts",
        "",
      ].join("\0"),
    ),
  ).toEqual([
    "readme.md",
    "packages/old/src/index.ts",
    "packages/new/src/index.ts",
  ]);
});

test("compares exact lockfile importer blocks", () => {
  const base = `lockfileVersion: '9.0'

importers:

  app:
    dependencies:
      astro:
        specifier: 7.0.0
        version: 7.0.0

  website: {}

packages:
  astro@7.0.0: {}
`;
  const head = `lockfileVersion: '9.0'

importers:

  app:
    dependencies:
      astro:
        specifier: 7.0.1
        version: 7.0.1

  website:
    dependencies: {}

packages:
  astro@7.0.1: {}
`;

  expect(parseLockfileImporterChanges(base, head)).toEqual(["app", "website"]);
  expect(parseLockfileImporterChanges("invalid", head)).toBeUndefined();
});

test("finds the root workspace in the repository lockfile", () => {
  const lockfile = readFileSync(
    join(import.meta.dirname, "../../../pnpm-lock.yaml"),
    "utf-8",
  );

  expect(parseLockfileImporterChanges(lockfile, lockfile)).toEqual([]);
  const updated = lockfile.replace(
    /\n  \.:\r?\n    devDependencies:/,
    "$&\n      another-tool:\n        specifier: 1.0.0\n        version: 1.0.0",
  );
  expect(parseLockfileImporterChanges(lockfile, updated)).toEqual(["."]);
});

test("scopes dependency updates to the workspace document", () => {
  const manager = `---
lockfileVersion: '9.0'
importers:
  .:
    packageManagerDependencies:
      pnpm:
        version: 12.30.0
packages: {}
`;
  const workspace = `---
lockfileVersion: '9.0'
settings:
  autoInstallPeers: true
importers:
  .: {}
  app:
    dependencies:
      astro:
        version: 7.0.0
packages: {}
`;
  const base = manager + workspace;
  const head = base.replace("7.0.0", "7.0.1");

  expect(parseLockfileImporterChanges(base, head)).toEqual(["app"]);
  for (const ambiguous of [
    head.replace("12.30.0", "12.30.1"),
    head.replace("autoInstallPeers: true", "autoInstallPeers: false"),
    head.replace(manager, ""),
    head + workspace,
    head + "importers:\n  app: {}\n",
  ]) {
    expect(parseLockfileImporterChanges(base, ambiguous)).toBeUndefined();
  }
});

test("rejects importer membership changes", () => {
  const base = `lockfileVersion: '9.0'

importers:

  app: {}

packages: {}
`;
  const added = base.replace("  app: {}", "  app: {}\n\n  website: {}");

  expect(parseLockfileImporterChanges(base, added)).toBeUndefined();
  expect(parseLockfileImporterChanges(added, base)).toBeUndefined();
});

test("rejects malformed importer blocks", () => {
  const base = `lockfileVersion: '9.0'

importers:

  app: {}

packages: {}
`;
  const malformedInline = base.replace("  app: {}", "  app: []");
  const malformedIndentation = base.replace("  app: {}", "   app: {}");
  const malformedBlockSequence = base.replace("  app: {}", "  app:\n    []");
  const malformedBlockScalar = base.replace("  app: {}", "  app:\n    value");
  const commentsOnlyBlock = base.replace(
    "  app: {}",
    "  app:\n    # no importer data",
  );

  expect(parseLockfileImporterChanges(base, malformedInline)).toBeUndefined();
  expect(
    parseLockfileImporterChanges(base, malformedIndentation),
  ).toBeUndefined();
  expect(
    parseLockfileImporterChanges(base, malformedBlockSequence),
  ).toBeUndefined();
  expect(
    parseLockfileImporterChanges(base, malformedBlockScalar),
  ).toBeUndefined();
  expect(parseLockfileImporterChanges(base, commentsOnlyBlock)).toBeUndefined();
});

test("serializes a compact gate plan for large changes", () => {
  const files = Array.from({ length: 200 }, (_, index) => {
    return `packages/ariakit-components/src/long-component-name-${index}/long-source-file-name-${index}.ts`;
  });
  const plan = createCIPlan(files, { baseRef: "main" });
  const gatePlan = serializeCIGatePlan(plan);

  expect(new TextEncoder().encode(gatePlan).byteLength).toBeLessThan(1024);
  expect(JSON.parse(gatePlan)).toEqual({
    version: 1,
    workflows: plan.workflows,
  });
});

test("accepts successful selected workflows and skipped unselected workflows", () => {
  const plan = createCIPlan(["readme.md"]);

  expect(() => assertCIGate(plan, getResults(plan))).not.toThrow();
});

test("rejects failed selected workflows", () => {
  const plan = createCIPlan(["readme.md"]);

  expect(() =>
    assertCIGate(plan, getResults(plan, { main: { result: "failure" } })),
  ).toThrow("main: expected success, received failure");
});

test("rejects a failed or missing check of the Plus examples", () => {
  const plan = createCIPlan(["readme.md"]);

  for (const result of ["failure", "skipped", undefined]) {
    expect(() =>
      assertCIGate(plan, getResults(plan, { plus_examples: { result } })),
    ).toThrow(`plus_examples: expected success, received ${result}`);
  }
});

test("rejects workflows that run outside the plan", () => {
  const plan = createCIPlan(["readme.md"]);

  expect(() =>
    assertCIGate(plan, getResults(plan, { perf: { result: "success" } })),
  ).toThrow("perf: expected skipped, received success");
});

test("cancels the gate when a newer run replaced a cancelled run", async () => {
  vi.useFakeTimers();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const fetchMock = stubGitHub({
    runs: [getWorkflowRun(11), getWorkflowRun(10), getWorkflowRun(9)],
  });
  const plan = createCIPlan(["readme.md"]);
  const results = getResults(plan, { main: { result: "cancelled" } });
  const options = getGateOptions(results, serializeCIGatePlan(plan));

  const gate = runCIGate(options);
  const assertion = expect(gate).rejects.toThrow(
    "This CI run was replaced, but the gate is still running",
  );
  await vi.runAllTimersAsync();
  await assertion;
  expect(
    fetchMock.mock.calls.map(([url, init]) => [url, init?.method]),
  ).toEqual([
    ["https://api.github.com/repos/ariakit/ariakit/actions/runs/10", undefined],
    [
      "https://api.github.com/repos/ariakit/ariakit/actions/workflows/1/runs?branch=feature&event=pull_request",
      undefined,
    ],
    [
      "https://api.github.com/repos/ariakit/ariakit/actions/runs/10/force-cancel",
      "POST",
    ],
  ]);
  expect(log).toHaveBeenCalledWith(
    "This CI run was replaced by https://github.com/ariakit/ariakit/actions/runs/11. Cancelling the gate.",
  );
});

test("cancels the gate when a newer run replaced a run with a cancelled plan", async () => {
  vi.useFakeTimers();
  vi.spyOn(console, "log").mockImplementation(() => {});
  const fetchMock = stubGitHub({ runs: [getWorkflowRun(11)] });
  const options = getGateOptions({ plan: { result: "cancelled" } });

  const gate = runCIGate(options);
  const assertion = expect(gate).rejects.toThrow("the gate is still running");
  await vi.runAllTimersAsync();
  await assertion;
  expect(fetchMock).toHaveBeenLastCalledWith(
    "https://api.github.com/repos/ariakit/ariakit/actions/runs/10/force-cancel",
    expect.objectContaining({ method: "POST" }),
  );
});

test("fails the gate when no newer run replaced a cancelled run", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const fetchMock = stubGitHub({
    runs: [
      getWorkflowRun(11, "fork/ariakit"),
      getWorkflowRun(10),
      getWorkflowRun(9),
    ],
  });
  const plan = createCIPlan(["readme.md"]);
  const results = getResults(plan, { main: { result: "cancelled" } });
  const options = getGateOptions(results, serializeCIGatePlan(plan));

  await expect(runCIGate(options)).rejects.toThrow(
    "main: expected success, received cancelled",
  );
  expect(error).toHaveBeenCalledWith(
    "This CI run was cancelled, and no newer run replaced it.",
  );
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("fails the gate when a replaced run cannot cancel it", async () => {
  stubGitHub({ runs: [getWorkflowRun(11)], cancelStatus: 403 });
  const options = getGateOptions({ plan: { result: "cancelled" } });

  await expect(runCIGate(options)).rejects.toThrow(
    "This CI run was replaced by https://github.com/ariakit/ariakit/actions/runs/11, but the gate could not cancel itself (403)",
  );
});

test("fails the gate when a cancelled run has a failed job", async () => {
  const fetchMock = stubGitHub({ runs: [getWorkflowRun(11)] });
  const plan = createCIPlan(["readme.md"]);
  const results = getResults(plan, {
    main: { result: "failure" },
    perf: { result: "cancelled" },
  });
  const options = getGateOptions(results, serializeCIGatePlan(plan));

  await expect(runCIGate(options)).rejects.toThrow(
    "main: expected success, received failure",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

test("fails the gate when the plan fails", async () => {
  const fetchMock = stubGitHub({ runs: [getWorkflowRun(11)] });
  const options = getGateOptions({ plan: { result: "failure" } });

  await expect(runCIGate(options)).rejects.toThrow(
    "plan: expected success, received failure",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

test("passes the gate when planned workflows succeed", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const fetchMock = stubGitHub({});
  // One plan with only the core checks, and one with every workflow.
  for (const file of ["readme.md", "pnpm-lock.yaml"]) {
    const plan = createCIPlan([file]);
    const options = getGateOptions(getResults(plan), serializeCIGatePlan(plan));

    await expect(runCIGate(options)).resolves.toBeUndefined();
  }
  expect(fetchMock).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledWith(
    "All planned CI workflows completed with the expected result.",
  );
});

test("runs the CLI on all systems before a release", () => {
  const file = "packages/ariakit/package.json";
  const base = { version: "3.0.0-beta.1", dependencies: {} };
  const release = { ...base, version: "3.0.0-beta.2" };
  const other = { ...base, dependencies: { zod: "4.0.0" } };
  const unpublished = { ...base, private: true };
  expect(needsAllSystems([file], [{ file, base, head: release }])).toBe(true);
  expect(
    needsAllSystems([file], [{ file, base: unpublished, head: base }]),
  ).toBe(true);
  expect(needsAllSystems([file], [{ file, base, head: other }])).toBe(false);
  // The package is new or gone.
  expect(needsAllSystems([file], [])).toBe(false);
  const otherFile = "packages/ariakit-react/package.json";
  expect(
    needsAllSystems([otherFile], [{ file: otherFile, base, head: release }]),
  ).toBe(false);
});

test("runs the CLI on all systems when their test changes", () => {
  expect(needsAllSystems(["packages/ariakit/src/test-package.ts"], [])).toBe(
    true,
  );
  expect(needsAllSystems(["packages/ariakit/src/index.ts"], [])).toBe(false);
});

test("passes the gate when the base branch does not plan the CLI", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  const plan = createCIPlan(["readme.md"]);
  const { cli: _cli, ...workflows } = plan.workflows;
  const gatePlan = JSON.stringify({ version: 1, workflows });

  await expect(
    runCIGate(getGateOptions(getResults(plan), gatePlan)),
  ).resolves.toBeUndefined();
  await expect(
    runCIGate(
      getGateOptions(
        getResults(plan, { cli: { result: "success" } }),
        gatePlan,
      ),
    ),
  ).rejects.toThrow("cli: expected skipped, received success");
});

test("fails the gate when the plan has an invalid workflow", async () => {
  const plan = createCIPlan(["readme.md"]);
  const { app: _app, ...workflows } = plan.workflows;
  const results = getResults(plan);

  await expect(
    runCIGate(
      getGateOptions(results, JSON.stringify({ version: 1, workflows })),
    ),
  ).rejects.toThrow("CI plan is missing workflow: app");
  await expect(
    runCIGate(
      getGateOptions(
        results,
        JSON.stringify({
          version: 1,
          workflows: { ...plan.workflows, cli: "false" },
        }),
      ),
    ),
  ).rejects.toThrow("CI plan is missing workflow: cli");
});
