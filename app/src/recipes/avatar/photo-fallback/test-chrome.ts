import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows the photo, or the initials when it fails or is missing", async ({
    q,
  }) => {
    const hana = q.img("Hana Kobayashi");
    // Each photo is decorative, so it has no role to query.
    const photo = hana.locator("img");
    await test.expect(photo).toHaveJSProperty("complete", true);
    await test.expect(photo).not.toHaveJSProperty("naturalWidth", 0);
    await test.expect(query(hana).text("HK")).toBeHidden();
    for (const [name, initials] of [
      ["Tom Becker", "TB"],
      ["Rosa Delgado", "RD"],
    ] as const) {
      const avatar = q.img(name);
      await test.expect(query(avatar).text(initials)).toBeVisible();
      await test.expect(avatar.locator("img")).toHaveCount(0);
    }
  });
});
