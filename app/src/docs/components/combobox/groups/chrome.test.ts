import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

test("names the groups, and the arrow keys go through all of them", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  const citrus = page.getByRole("group", { name: "Citrus" });
  const berries = page.getByRole("group", { name: "Berries" });
  await expect.element(citrus.getByRole("option")).toHaveLength(2);
  await expect.element(berries.getByRole("option")).toHaveLength(2);
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  await expectActiveDescendant(citrus.getByRole("option", { name: "Orange" }));
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(
    berries.getByRole("option", { name: "Blueberry" }),
  );
});
