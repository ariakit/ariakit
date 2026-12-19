import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6916
test("preserves a user-adjusted caret when delayed results update", async () => {
  const combobox = page.getByRole("combobox", { name: "Recipe" });
  const status = page.getByRole("status");

  await combobox.click();
  // Make the caret move before the fixture applies the delayed results. Retry
  // if a stalled runner used up the two-second delay.
  await vi.waitFor(
    async () => {
      await combobox.clear();
      await expect.element(status).toHaveTextContent("Results updated");
      await userEvent.keyboard("ap");
      await expect.element(combobox).toHaveValue("apple");
      await userEvent.keyboard("{ArrowLeft}");
      expect(status.element().textContent).toBe("Updating results…");
    },
    { timeout: 5000 },
  );
  await expect.element(status).toHaveTextContent("Results updated");
  await userEvent.keyboard("pp");
  await expect.element(combobox).toHaveValue("apppple");
});
