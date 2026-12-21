import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("registers uncontrolled items", async () => {
  await expect
    .element(page.getByRole("status", { name: "Uncontrolled items" }))
    .toHaveTextContent("3");
});

test("reports controlled store items", async () => {
  await expect
    .element(page.getByRole("status", { name: "Controlled items" }))
    .toHaveTextContent("3");
});

test("reports controlled provider items", async () => {
  await expect
    .element(page.getByRole("status", { name: "Provider items" }))
    .toHaveTextContent("3");
});

test("customizes a registered item with getItem", async () => {
  await expect
    .element(page.getByRole("status", { name: "Custom items" }))
    .toHaveTextContent("1");
});

test("excludes an item when registration is disabled", async () => {
  await expect
    .element(page.getByRole("status", { name: "Registered items" }))
    .toHaveTextContent("2");
});
