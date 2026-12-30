import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps the active result highlighted after the pointer leaves", async () => {
  const input = page.getByRole("combobox", { name: "Find records" });
  await input.fill("m");
  const other = page.getByRole("option", { name: "John Smith" });
  await hoverOver(other);
  await input.hover();
  const target = page.getByRole("option", { name: "Sarah Davis" });
  target.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(target).not.toHaveAttribute("data-active-item");
  const restingBackground = getComputedStyle(target.element()).backgroundColor;
  await target.hover();
  await input.hover();
  await expect.element(target).toHaveAttribute("data-active-item");
  await expect
    .poll(() =>
      getComputedStyle(target.element()).getPropertyValue("background-color"),
    )
    .not.toBe(restingBackground);
  input.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(input).toHaveValue("Sarah Davis");
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
});
