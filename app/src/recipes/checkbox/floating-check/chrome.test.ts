import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("names each photo with its alternative text and counts the picks", async () => {
  const group = page.getByRole("group", { name: "Photos to share" });
  const dunes = group.getByRole("checkbox", { name: "Dunes at noon" });
  await expect
    .element(group.getByRole("checkbox", { name: "River around a canyon" }))
    .toBeChecked();
  await expect.element(dunes).not.toBeChecked();
  await group.getByAltText("Dunes at noon").click();
  await expect.element(dunes).toBeChecked();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("3 of 6 selected");
  await expect
    .element(page.getByRole("button", { name: "Share 3 photos" }))
    .toBeVisible();
});

test("disables the button without a photo", async () => {
  const group = page.getByRole("group", { name: "Photos to share" });
  await group.getByAltText("River around a canyon").click();
  await expect
    .element(page.getByRole("button", { name: "Share 1 photo" }))
    .not.toHaveAttribute("aria-disabled");
  await group.getByAltText("Jetty on a still lake").click();
  await expect
    .element(page.getByRole("button", { name: "Share 0 photos" }))
    .toHaveAttribute("aria-disabled", "true");
});
