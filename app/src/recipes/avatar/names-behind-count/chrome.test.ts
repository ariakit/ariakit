import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("opens the names of the people behind the count", async () => {
  const group = page.getByRole("group", { name: "Project members" });
  await expect.element(group.getByRole("img")).toHaveLength(3);
  const button = group.getByRole("button", { name: "Show 3 more members" });
  await button.click();
  const popover = page.getByRole("dialog", { name: "More members" });
  const texts = ["Hana Kobayashi", "Tom Becker", "Rosa Delgado"];
  await expect
    .element(popover.getByRole("listitem"))
    .toHaveLength(texts.length);
  for (const text of texts) {
    await expect.element(popover.getByText(text)).toBeVisible();
  }
  await userEvent.keyboard("{Escape}");
  await expect.element(popover).toHaveLength(0);
  await expect.element(button).toHaveFocus();
});
