import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("hides the fallback once the image component of Next.js loads", async ({
    page,
  }) => {
    const avatar = page.getByRole("img", { name: "Maya Rivera", exact: true });
    // The photo is decorative, so it has no role to query.
    await test.expect(avatar.locator("img")).toHaveAttribute("data-loaded");
    await test.expect(avatar.getByText("MR", { exact: true })).toBeHidden();
  });

  test("keeps the fallback when the image component of Next.js fails", async ({
    page,
  }) => {
    const avatar = page.getByRole("img", { name: "Noah Patel", exact: true });
    // The photo is decorative, so it has no role to query.
    await test.expect(avatar.locator("img")).toHaveCount(0);
    await test.expect(avatar.getByText("NP", { exact: true })).toBeVisible();
  });
});
