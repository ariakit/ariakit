import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("sets the attributes for the tag", async () => {
  const defaultTag = page.getByText("Default tag", { exact: true });
  await expect.element(defaultTag).toHaveAttribute("tabindex", "0");

  const disabled = page.getByText("Disabled default tag", { exact: true });
  await expect.element(disabled).toHaveAttribute("aria-disabled", "true");
  await expect.element(disabled).not.toHaveAttribute("disabled");
  await expect.element(disabled).not.toHaveAttribute("tabindex");

  const link = page.getByRole("link", { name: "Disabled link" });
  await expect.element(link).toHaveAttribute("tabindex", "-1");
  await expect.element(link).not.toHaveAttribute("disabled");

  const component = page.getByText("Component", { exact: true });
  await expect.element(component).toHaveAttribute("tabindex", "0");
});

test("updates the attributes when the tag changes", async () => {
  const element = page.getByText("Changes its tag");
  const changeTag = page.getByRole("button", { name: "Change tag" });
  await expect.element(element).not.toHaveAttribute("tabindex");

  await changeTag.click();
  await expect.element(element).toHaveAttribute("tabindex", "0");

  await changeTag.click();
  await expect.element(element).not.toHaveAttribute("tabindex");
});

test("sets the attributes for the tag of an element that mounts later", async () => {
  const clear = page.getByLabelText("Clear input");
  await expect.element(clear).not.toBeInTheDocument();

  await page.getByRole("combobox", { name: "Search" }).fill("a");
  await expect.element(clear).toHaveAttribute("tabindex", "0");
});
