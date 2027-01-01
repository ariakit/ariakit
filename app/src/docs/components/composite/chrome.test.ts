import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const input = page.getByRole("textbox", { name: "Message" });
const symbol = (name: string) => page.getByRole("gridcell", { name });

test("adds a symbol to the text on click, Enter, and Space", async () => {
  await input.fill("Price: ");
  await symbol("Pound").click();
  await expect.element(input).toHaveValue("Price: £");
  await userEvent.keyboard("{ArrowLeft}{Enter}");
  await expect.element(input).toHaveValue("Price: £€");
  await userEvent.keyboard("{ArrowDown} ");
  await expect.element(input).toHaveValue("Price: £€©");
  await expect.element(symbol("Copyright")).toHaveFocus();
});

test("moves through rows and columns with the arrow keys", async () => {
  await userEvent.tab();
  await expect.element(input).toHaveFocus();
  await userEvent.tab();
  await expect.element(symbol("Euro")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(symbol("Pound")).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(symbol("Registered")).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(symbol("Degree")).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(symbol("Degree")).toHaveFocus();
  await userEvent.keyboard("{Control>}{Home}{/Control}");
  await expect.element(symbol("Euro")).toHaveFocus();
});

test("is one Tab stop that remembers the active item", async () => {
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}");
  await expect.element(symbol("Yen")).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(input).toHaveFocus();
  await userEvent.tab();
  await expect.element(symbol("Yen")).toHaveFocus();
});
