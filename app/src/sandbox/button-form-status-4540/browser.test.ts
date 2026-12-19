import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("button shows pending state when submitted with Enter", async () => {
  const form = page.getByRole("form", { name: "AriakitButton" });
  const button = form.getByRole("button");

  button.element().focus();
  await userEvent.keyboard("{Enter}");

  await expect.element(button).toHaveTextContent("Pending");
});

test("rendered submit button shows pending state", async () => {
  const form = page.getByRole("form", {
    name: "AriakitButton rendered submit",
  });
  const button = form.getByRole("button");

  button.element().focus();
  await userEvent.keyboard("{Enter}");

  await expect.element(button).toHaveTextContent("Pending");
});

test("focusable button keeps pending state after losing focus", async () => {
  const form = page.getByRole("form", { name: "AriakitButton focusable" });
  const button = form.getByRole("button");

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(button).toHaveTextContent("Pending");

  await userEvent.tab();

  await expect.element(button).toHaveTextContent("Pending");
});

test("focusable button prevents activation while pending", async () => {
  const form = page.getByRole("form", { name: "AriakitButton focusable" });
  const button = form.getByRole("button");

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(button).toHaveTextContent("Pending");
  await expect.element(button).toHaveAttribute("data-click-count", "1");

  await userEvent.keyboard("{Enter}");

  await expect.element(button).toHaveAttribute("data-click-count", "1");
});

test("focusable native button prevents activation while pending", async () => {
  const form = page.getByRole("form", { name: "NativeButton focusable" });
  const button = form.getByRole("button");

  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(button).toHaveTextContent("Pending");
  await expect.element(button).toHaveAttribute("data-click-count", "1");

  await userEvent.keyboard("{Enter}");

  await expect.element(button).toHaveAttribute("data-click-count", "1");
});
