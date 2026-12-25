import { expect, test } from "vitest";
import { assertPreviewResources } from "./preview-resources.ts";

const allowed = { database: "preview-id", bucket: "made-up-preview" };

const env = {
  DB: { type: "d1", id: "preview-id" },
  FILES: { type: "r2", name: "made-up-preview" },
  SESSION: { type: "kv", id: "other-id" },
  EMAIL_SENDER: { type: "text", value: "made-up-production" },
};

test("accepts the database and the bucket of the previews", () => {
  expect(() => assertPreviewResources({ env }, allowed)).not.toThrow();
});

test("refuses another database", () => {
  const config = { env: { ...env, OLD_DB: { type: "d1", id: "live-id" } } };
  expect(() => assertPreviewResources(config, allowed)).toThrow(
    "This build cannot be a preview: OLD_DB is not the database of the previews",
  );
});

test.for([
  ["the bucket of production", { type: "r2", name: "made-up-production" }],
  ["a bucket without a name", { type: "r2" }],
] as const)("refuses %s", ([, binding]) => {
  const config = { env: { ...env, OTHER_FILES: binding } };
  expect(() => assertPreviewResources(config, allowed)).toThrow(
    "This build cannot be a preview: OTHER_FILES is not the bucket of the previews",
  );
});

test.for([undefined, ""])(
  "refuses each bucket when the previews have none (%o)",
  (bucket) => {
    const { FILES, ...others } = env;
    const resources = { ...allowed, bucket };
    expect(() =>
      assertPreviewResources({ env: others }, resources),
    ).not.toThrow();
    for (const binding of [FILES, { type: "r2" }, { type: "r2", name: "" }]) {
      const config = { env: { ...others, FILES: binding } };
      expect(() => assertPreviewResources(config, resources)).toThrow(
        "FILES is not the bucket of the previews",
      );
    }
  },
);

test("refuses a binding that it cannot read", () => {
  const config = { env: { ...env, OLD_DB: "live-id" } };
  expect(() => assertPreviewResources(config, allowed)).toThrow(
    "OLD_DB is not a binding",
  );
});

test("names all problems at once", () => {
  const config = {
    env: {
      DB: { type: "d1", id: "live-id" },
      FILES: { type: "r2", name: "made-up-production" },
    },
  };
  expect(() => assertPreviewResources(config, allowed)).toThrow(
    "DB is not the database of the previews, FILES is not the bucket of the previews",
  );
});

test.for([null, [], {}, { env: null }])(
  "refuses a config without bindings (%j)",
  (config) => {
    expect(() => assertPreviewResources(config, allowed)).toThrow(
      "The config of the build has no bindings",
    );
  },
);
