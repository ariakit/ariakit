import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows the section of the clicked tab", async ({ q }) => {
    const nav = query(q.navigation("Settings"));
    await test
      .expect(nav.link("General"))
      .toHaveAttribute("aria-current", "page");
    await test.expect(q.region("General")).toBeVisible();
    await nav.link("Billing").click();
    await test
      .expect(nav.link("Billing"))
      .toHaveAttribute("aria-current", "page");
    await test.expect(nav.link("General")).not.toHaveAttribute("aria-current");
    await test.expect(q.region("Billing")).toBeVisible();
  });
});
