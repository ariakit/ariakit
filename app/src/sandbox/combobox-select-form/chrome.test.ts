import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";

const spyOnAlert = () => vi.spyOn(window, "alert").mockImplementation(() => {});

test("default value", async () => {
  await expect.element(page.getByRole("combobox")).toMatchTextContent("Apple");
});

test("submit form", async () => {
  using alert = spyOnAlert();
  expect(alert).not.toHaveBeenCalled();
  await page.getByRole("button", { name: "Submit" }).click();
  expect(alert).toHaveBeenCalledWith("Apple");
});

test("select another value", async () => {
  using alert = spyOnAlert();
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Orange" }).click();
  await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
  await expect.element(page.getByRole("combobox")).toMatchTextContent("Orange");
  await page.getByRole("button", { name: "Submit" }).click();
  expect(alert).toHaveBeenCalledWith("Orange");
});
