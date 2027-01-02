import { test } from "#app/test-utils/fixtures.ts";
import { capturePreviews, getPreviewPaths } from "./previews.e2e-helper.ts";

// Keep discovery independent of the server and worker count. Twelve batches
// divide evenly across the four Linux workers in CI.
const BATCH_COUNT = 12;

test.describe.configure({ retries: 0 });

test.beforeEach(() => {
  test.skip(!process.env.VISUAL_TEST);
});

for (let batch = 0; batch < BATCH_COUNT; batch++) {
  test(`previews @visual batch ${batch + 1}`, async ({
    page,
    baseURL,
    visual,
  }) => {
    if (!baseURL) {
      throw new Error("Missing baseURL");
    }
    const paths = await getPreviewPaths(baseURL);
    await capturePreviews({
      page,
      paths: paths.filter((_, index) => index % BATCH_COUNT === batch),
      visual,
    });
  });
}
