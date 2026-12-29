import { expectNoBrokenImage } from "#app/sandbox/ariakit-ui-avatar/failed-photo.e2e-helper.ts";
import { withFramework } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup, as before hydration.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  // The image component of Next.js sets the width and height attributes, which
  // can give a failed photo a size.
  // https://github.com/ariakit/ariakit/issues/8729
  test("shows only the fallback of a failed photo", async ({ page }) => {
    await expectNoBrokenImage(page.getByRole("img", { name: "Noah Patel" }));
  });
});
