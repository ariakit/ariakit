import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

const errors = page.getByRole("alert").filter({ hasText: /\S/ });
function spyOnAlert() {
  return vi.spyOn(window, "alert").mockImplementation(() => {});
}

test("click on label", async () => {
  await page.getByText("Favorite fruit").click();
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await expect
    .element(page.getByRole("combobox"))
    .toHaveAttribute("data-focus-visible");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("show error on tabbing through select button", async () => {
  page.getByRole("button", { name: "Submit" }).element().focus();
  await userEvent.tab({ shift: true });
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await expect.element(errors).toHaveLength(0);
  await userEvent.tab();
  await expect.element(errors).toHaveLength(1);
});

test("show error only on blur both the select button and the popover", async () => {
  await page.getByRole("combobox").click();
  await expect.element(errors).toHaveLength(0);
  await userEvent.keyboard("{Escape}");
  await expect.element(errors).toHaveLength(0);
  await userEvent.keyboard("{Space}");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Enter}");
  await expect.element(errors).toHaveLength(0);
  await userEvent.keyboard("{Enter}");
  await page.getByRole("option", { name: "Select an item" }).click();
  await expect.element(errors).toHaveLength(0);
  await userEvent.tab();
  await expect.element(errors).toHaveLength(1);
});

test("submit failed", async () => {
  await expect.element(errors).toHaveLength(0);
  await userEvent.tab();
  await userEvent.keyboard("John");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect.element(errors).toHaveLength(1);
  await expect.element(page.getByRole("combobox")).toHaveFocus();
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});

test("submit succeed", async () => {
  using alert = spyOnAlert();
  await userEvent.tab();
  await userEvent.keyboard("John");
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Banana" }).click();
  expect(alert).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("listbox")).toBeVisible();
  expect(alert).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  expect(alert).toHaveBeenCalledWith(
    JSON.stringify({
      name: "John",
      fruit: "Banana",
    }),
  );
  await expect
    .element(page.getByRole("combobox"))
    .toHaveTextContent("Select an item");
});
