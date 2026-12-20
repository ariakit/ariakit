import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders role and orientation attributes for composite menubars", async () => {
  const defaultMenubar = page.getByRole("menubar", { name: "Default menubar" });
  await expect.element(defaultMenubar).toHaveAttribute("role", "menubar");
  await expect
    .element(defaultMenubar)
    .toHaveAttribute("aria-orientation", "horizontal");

  const verticalMenubar = page.getByRole("menubar", {
    name: "Vertical menubar",
  });
  await expect.element(verticalMenubar).toHaveAttribute("role", "menubar");
  await expect
    .element(verticalMenubar)
    .toHaveAttribute("aria-orientation", "vertical");

  const bothMenubar = page.getByRole("menubar", { name: "Both menubar" });
  await expect.element(bothMenubar).toHaveAttribute("role", "menubar");
  await expect.element(bothMenubar).not.toHaveAttribute("aria-orientation");
});

test("omits menubar role and orientation when composite is false", async () => {
  const menubar = page.getByLabelText("Composite false menubar", {});
  await expect.element(menubar).toBeInTheDocument();
  await expect.element(menubar).not.toHaveAttribute("role");
  await expect.element(menubar).not.toHaveAttribute("aria-orientation");
  await expect
    .element(page.getByRole("menubar", { name: "Composite false menubar" }))
    .toHaveLength(0);
});
