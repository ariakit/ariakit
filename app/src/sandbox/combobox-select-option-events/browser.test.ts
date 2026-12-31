import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { expectActiveDescendant } from "#app/test-utils/browser.ts";

const select = page.getByRole("combobox", { name: "Fruit" });
const status = page.getByRole("status");

test("only an open option can intercept Shift+Tab", async () => {
  await page.getByRole("textbox").click();
  await userEvent.tab();
  await expect.element(select).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await expect.element(status).toHaveTextContent("");
  await select.click();
  await expectActiveDescendant(page.getByRole("option", { name: "Apple" }));
  await userEvent.tab({ shift: true });
  await expect.element(status).toHaveTextContent("Press Enter to choose Apple");
  await expect.element(select).toHaveFocus();
});

test("moving virtual focus blurs the old option toward the new one", async () => {
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expectActiveDescendant(page.getByRole("option", { name: "Banana" }));
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(status).toHaveTextContent("Moved from Banana to Pear");
  await expect.element(select).toHaveFocus();
});
