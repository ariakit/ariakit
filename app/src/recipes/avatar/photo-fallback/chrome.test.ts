import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("shows the photo, or the initials when it fails or is missing", async () => {
  const hana = page.getByRole("img", { name: "Hana Kobayashi" });
  // Each photo is decorative, so it has no role to query.
  const photo = hana.getByCss("img");
  await expect.element(photo).toHaveProperty("complete", true);
  await expect.element(photo).not.toHaveProperty("naturalWidth", 0);
  await expect.element(hana.getByText("HK")).not.toBeVisible();
  for (const [name, initials] of [
    ["Tom Becker", "TB"],
    ["Rosa Delgado", "RD"],
  ] as const) {
    const avatar = page.getByRole("img", { name });
    await expect.element(avatar.getByText(initials)).toBeVisible();
    await expect.element(avatar.getByCss("img")).toHaveLength(0);
  }
});
