import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { buildProgram } from "./build.ts";
import { createFolder } from "./test-utils/project.ts";

test("licenses.txt has the license of each package in the program", async () => {
  using folder = createFolder();
  await buildProgram(folder.path);
  const text = readFileSync(join(folder.path, "licenses.txt"), "utf8");
  const licenses = text.split(`\n${"-".repeat(80)}\n\n`);
  const names = licenses.map((license) =>
    license.split("\n")[0]?.replace(/ \d[\w.+-]*/g, ""),
  );
  expect(names).toEqual([
    "@clack/core",
    "@clack/prompts",
    "@modelcontextprotocol/core",
    "@modelcontextprotocol/server",
    // These are built into the files of the package above.
    "ajv, in @modelcontextprotocol/server",
    "ajv-formats, in @modelcontextprotocol/server",
    "content-type, in @modelcontextprotocol/server",
    "fast-deep-equal, in @modelcontextprotocol/server",
    "fast-uri, in @modelcontextprotocol/server",
    "json-schema-traverse, in @modelcontextprotocol/server",
    "@opentelemetry/api",
    "commander",
    "fast-string-truncated-width",
    "fast-string-width",
    "fast-wrap-ansi",
    "nanoid",
    "node-diff3",
    "picocolors",
    "postcss",
    "prettier",
    "semver",
    "sisteransi",
    "source-map-js",
    "zod",
  ]);
  const count = (author: string) =>
    licenses.filter((license) => license.includes(author)).length;
  expect(count("Evgeny Poberezkin")).toBe(4);
  expect(count("Douglas Christopher Wilson")).toBe(1);
});
