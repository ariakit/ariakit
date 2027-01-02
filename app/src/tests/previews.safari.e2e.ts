import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import {
  capturePreviews,
  getPreviewPaths,
  parsePreviewPath,
} from "./previews.e2e-helper.ts";

// The Chrome file captures every preview. Add a preview here when Safari can
// draw it in a different way.
const PREVIEW_IDS = [
  // Safari can show a missing-glyph box for each dot of a password.
  // https://github.com/ariakit/ariakit/issues/8745
  "text-field/password-visibility-toggle",
];

test.describe.configure({ retries: 0 });

test.beforeEach(() => {
  test.skip(!process.env.VISUAL_TEST);
});

test("previews @visual @visual-safari", async ({ page, baseURL, visual }) => {
  if (!baseURL) {
    throw new Error("Missing baseURL");
  }
  const allPaths = await getPreviewPaths(baseURL);
  const paths = allPaths.filter((path) =>
    PREVIEW_IDS.includes(parsePreviewPath(path).previewId),
  );
  // A renamed preview would otherwise lose its captures with no sign of it.
  const ids = new Set(paths.map((path) => parsePreviewPath(path).previewId));
  expect([...ids].sort()).toEqual(PREVIEW_IDS.toSorted());
  await capturePreviews({ page, paths, visual });
});
