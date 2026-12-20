import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names the group, its avatars, and the count", async () => {
  const group = page.getByRole("group", { name: "Project members" });
  await expect.element(group.getByRole("img")).toHaveLength(5);
  await expect
    .element(group.getByRole("img", { name: "Hana Kobayashi" }))
    .toHaveTextContent("HK");
  await expect
    .element(group.getByRole("img", { name: "3 more members" }))
    .toHaveTextContent("+3");
});
