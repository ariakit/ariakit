/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  afterEach,
  beforeEach,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import { hasPlusExamples } from "./plus-folder.ts";
import { previewConfig } from "./preview-config.ts";
import {
  discoverPreviews,
  isPlusPreview,
  resolvePreviewRoots,
} from "./preview-discovery.ts";

beforeEach(() => {
  // CI sets it for all tests.
  vi.stubEnv("ARIAKIT_PLUS", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Creates the `src` folder of an app. */
function createSrcDir(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "ariakit-plus-folder-"));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
  return dir;
}

const metadata = JSON.stringify({ title: "Steps", description: "Steps." });

const publicFiles = {
  "recipes/steps/preview.json": metadata,
  "recipes/steps/index.react.tsx": "",
};

const plusFiles = {
  "plus/license.md": "",
  "plus/recipes/steps/saved/preview.json": metadata,
  "plus/recipes/steps/saved/index.react.tsx": "",
};

test("finds the examples of both folders, and marks the Plus ones", async () => {
  const srcDir = createSrcDir({ ...publicFiles, ...plusFiles });
  expect(hasPlusExamples(srcDir)).toBe(true);
  const options = { ...previewConfig, srcDir };
  const previews = await discoverPreviews(options);
  // The folder is not in the id, so an example keeps its address when it moves.
  expect(
    previews.map(({ id, source, metadata }) => [id, source, metadata.plus]),
  ).toEqual([
    ["steps", "recipes", undefined],
    ["steps/saved", "recipes", true],
  ]);
  const roots = resolvePreviewRoots(options);
  expect(await isPlusPreview(roots, "steps")).toBe(false);
  expect(await isPlusPreview(roots, "steps/saved")).toBe(true);
});

test("a public folder with only texts makes no Plus example free", async () => {
  const srcDir = createSrcDir({
    ...plusFiles,
    // The texts of the component `ui/badge` are always here.
    "recipes/badge/preview.json": `{ "title": "Badge", "componentDescription": "A badge. Use it for a label." }`,
    "plus/recipes/badge/preview.json": metadata,
    "plus/recipes/badge/index.react.tsx": "",
  });
  const roots = resolvePreviewRoots({ ...previewConfig, srcDir });
  expect(await isPlusPreview(roots, "badge")).toBe(true);
});

test("works without the private files", async () => {
  // Git creates the folder of a submodule, and leaves it empty.
  const srcDir = createSrcDir(publicFiles);
  mkdirSync(join(srcDir, "plus"));
  expect(hasPlusExamples(srcDir)).toBe(false);
  const previews = await discoverPreviews({ ...previewConfig, srcDir });
  expect(previews.map(({ id }) => id)).toEqual(["steps"]);
});

test("fails without the private files where they are required", () => {
  vi.stubEnv("ARIAKIT_PLUS", "required");
  expect(() => hasPlusExamples(createSrcDir(publicFiles))).toThrow(
    "app/src/plus is empty",
  );
  const srcDir = createSrcDir({ ...publicFiles, ...plusFiles });
  expect(hasPlusExamples(srcDir)).toBe(true);
});

test("refuses an example that is in both folders", async () => {
  const srcDir = createSrcDir({
    ...publicFiles,
    ...plusFiles,
    "recipes/steps/saved/preview.json": metadata,
    "recipes/steps/saved/index.react.tsx": "",
  });
  await expect(discoverPreviews({ ...previewConfig, srcDir })).rejects.toThrow(
    "Duplicate preview id: steps/saved",
  );
});
