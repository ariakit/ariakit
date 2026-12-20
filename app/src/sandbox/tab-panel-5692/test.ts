import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("panel without tabbable children is focusable", async () => {
  const section = page.getByRole("region", { name: "Default" });
  await expect
    .element(section.getByRole("tabpanel", { name: "Static" }))
    .toHaveAttribute("tabindex", "0");
});

test("panel with tabbable children is not focusable after selection", async () => {
  const section = page.getByRole("region", { name: "Default" });
  await section.getByRole("tab", { name: "Interactive" }).click();
  await expect
    .element(section.getByRole("tabpanel", { name: "Interactive" }))
    .not.toHaveAttribute("tabindex");
});

test("unmountOnHide panel detects tabbable children on selection", async () => {
  const section = page.getByRole("region", { name: "Unmount" });
  await section.getByRole("tab", { name: "Interactive" }).click();
  await expect
    .element(section.getByRole("tabpanel", { name: "Interactive" }))
    .not.toHaveAttribute("tabindex");
});
