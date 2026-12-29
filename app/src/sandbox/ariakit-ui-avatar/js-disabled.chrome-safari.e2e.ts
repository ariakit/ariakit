import { withFramework } from "#app/test-utils/preview.ts";
import { expectNoBrokenImage } from "./failed-photo.e2e-helper.ts";

// Without JavaScript, the page keeps the server markup, as before hydration.
// Firefox draws no icon, but it outlines a failed photo until it supports
// calc-size(), so this test does not run there.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  // https://github.com/ariakit/ariakit/issues/8729
  test("shows only the fallback of a failed photo", async ({ page }) => {
    const box = page.getByRole("article", { name: "Failed photo" });
    for (const name of ["Noah Patel", "Acme"]) {
      await expectNoBrokenImage(box.getByRole("img", { name }));
    }
  });
});
