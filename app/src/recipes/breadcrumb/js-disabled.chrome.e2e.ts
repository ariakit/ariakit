import { withFramework } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup. A trail has no state,
// so it must work as it is.
withFramework(import.meta.dirname, async ({ test }) => {
  test.use({ javaScriptEnabled: false });

  test("shows the whole trail with no script", async ({ page }) => {
    const trail = page.getByRole("navigation", { name: "Breadcrumb" });
    await test.expect(trail.getByRole("link", { name: "Home" })).toBeVisible();
    await test
      .expect(trail.getByRole("link", { name: "Garden" }))
      .toBeVisible();
    await test.expect(trail.getByRole("link", { name: "Tools" })).toBeVisible();
    await test
      .expect(trail.getByText("Pruning shears"))
      .toHaveAttribute("aria-current", "page");
    await test.expect(trail.getByRole("listitem")).toHaveCount(4);
  });
});
