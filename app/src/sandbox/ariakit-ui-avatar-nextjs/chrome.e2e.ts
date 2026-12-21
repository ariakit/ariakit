import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("hides the fallback once the image component of Next.js loads", async ({
    q,
  }) => {
    const avatar = q.img("Maya Rivera");
    // The photo is decorative, so it has no role to query.
    await test.expect(avatar.locator("img")).toHaveAttribute("data-loaded");
    await test.expect(query(avatar).text("MR")).toBeHidden();
  });

  test("keeps the fallback when the image component of Next.js fails", async ({
    q,
  }) => {
    const avatar = q.img("Noah Patel");
    // The photo is decorative, so it has no role to query.
    await test.expect(avatar.locator("img")).toHaveCount(0);
    await test.expect(query(avatar).text("NP")).toBeVisible();
  });
});
