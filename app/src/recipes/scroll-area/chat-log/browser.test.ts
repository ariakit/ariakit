import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows a button to the latest message only after scrolling away", async () => {
  const log = page.getByRole("log", { name: "Messages" });
  const jump = page.getByRole("button", { name: "Jump to latest" });
  const latest = log.getByText(/^Perfect/);
  await expect.element(latest).toBeInViewport({ ratio: 1 });
  await expect.element(jump).not.toBeInTheDocument();

  log.element().focus();
  await userEvent.keyboard("{Home}");
  await expect.element(jump).toBeVisible();
  // The browser animates the key press.
  await expect.poll(() => log.element().scrollTop).toBe(0);
  jump.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(latest).toBeInViewport({ ratio: 1 });
  await expect.element(jump).not.toBeInTheDocument();
  await expect.element(log).toHaveFocus();
});

test("follows a sent message and its answer", async () => {
  const log = page.getByRole("log", { name: "Messages" });
  const input = page.getByRole("textbox", { name: "Message" });
  await input.fill("The page is live.");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(log.getByText("The page is live."))
    .toBeInViewport({ ratio: 1 });
  await expect
    .element(log.getByText("Thanks, I will take a look."), { timeout: 3000 })
    .toBeInViewport({ ratio: 1 });
  await expect.element(input).toHaveFocus();
});
