import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("a canceled close request runs once and Escape follows the draft", async () => {
  const open = page.getByRole("button", { name: "Write note" });
  const field = page.getByRole("textbox", { name: "Message" });
  await open.click();
  await expect.element(field).toHaveFocus();
  await userEvent.keyboard("Remember milk{Escape}");
  await expect.element(field).toHaveValue("Remember milk");
  const close = page.getByRole("button", { name: "Close note" });
  await close.click();
  const alert = page.getByRole("alert");
  await expect
    .element(alert)
    .toHaveTextContent("Clear your draft before closing. Attempts: 1");
  await close.click();
  await expect
    .element(alert)
    .toHaveTextContent("Clear your draft before closing. Attempts: 2");
  await field.clear();
  await userEvent.keyboard("{Escape}");
  await expect.element(open).toHaveFocus();
  await expect.element(field).not.toBeInTheDocument();
  await open.click();
  await field.fill("Next note");
  await expect.element(alert).not.toBeInTheDocument();
});
