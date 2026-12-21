import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function events() {
  return page
    .getByRole("list", { name: "Event log" })
    .getByRole("listitem")
    .elements()
    .map((item) => item.textContent);
}

test("dispatches hover and virtual focus events in order", async () => {
  // Let the first ten events fill the viewport so the centered preview stops
  // moving the toolbar away from the pointer as the log grows.
  await page.viewport(480, 300);
  await userEvent.tab();
  await userEvent.tab();
  await expect.poll(events).toHaveLength(10);

  await page.getByRole("button", { name: "item-3" }).hover();
  await expect
    .poll(() => events().slice(10))
    .toEqual([
      "event: mouseenter | currentTarget: toolbar | target: item-3",
      "event: mouseenter | currentTarget: item-3 | target: item-3",
      "event: focus | currentTarget: toolbar | target: toolbar",
      "event: focus | currentTarget: item-3 | target: item-3 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-3 | relatedTarget: toolbar",
    ]);
  await expect
    .element(page.getByRole("toolbar"))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-3" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-3" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .poll(() => events().slice(15))
    .toEqual([
      "event: keydown | currentTarget: item-3 | target: item-3",
      "event: keydown | currentTarget: toolbar | target: item-3",
      "event: blur | currentTarget: item-3 | target: item-3 | relatedTarget: item-2",
      "event: blur | currentTarget: toolbar | target: item-3 | relatedTarget: item-2",
      "event: focus | currentTarget: item-2 | target: item-2 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-2 | relatedTarget: toolbar",
      "event: keyup | currentTarget: item-2 | target: item-2",
      "event: keyup | currentTarget: toolbar | target: item-2",
    ]);
  await expect
    .element(page.getByRole("button", { name: "item-3" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-3" }))
    .not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .toHaveAttribute("data-active-item");

  await page.getByRole("button", { name: "item-1" }).hover();
  await expect
    .poll(() => events().slice(23))
    .toEqual([
      "event: mouseenter | currentTarget: item-1 | target: item-1 | relatedTarget: item-3",
      "event: blur | currentTarget: item-2 | target: item-2 | relatedTarget: item-1",
      "event: blur | currentTarget: toolbar | target: item-2 | relatedTarget: item-1",
    ]);
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("button", { name: "item-1" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-1" }))
    .toHaveAttribute("data-active-item");

  await userEvent.keyboard("{ArrowRight}");
  await expect
    .poll(() => events().slice(26))
    .toEqual([
      "event: focus | currentTarget: item-1 | target: item-1 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-1 | relatedTarget: toolbar",
      "event: keydown | currentTarget: item-1 | target: item-1",
      "event: keydown | currentTarget: toolbar | target: item-1",
      "event: blur | currentTarget: item-1 | target: item-1 | relatedTarget: item-2",
      "event: blur | currentTarget: toolbar | target: item-1 | relatedTarget: item-2",
      "event: focus | currentTarget: item-2 | target: item-2 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-2 | relatedTarget: toolbar",
      "event: keyup | currentTarget: item-2 | target: item-2",
      "event: keyup | currentTarget: toolbar | target: item-2",
    ]);
  await expect
    .element(page.getByRole("button", { name: "item-1" }))
    .not.toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .toHaveAttribute("data-active-item");

  await page.getByRole("button", { name: "item-1" }).click();
  await expect
    .poll(() => events().slice(36))
    .toEqual([
      "event: blur | currentTarget: item-2 | target: item-2 | relatedTarget: item-1",
      "event: blur | currentTarget: toolbar | target: item-2 | relatedTarget: item-1",
      "event: focus | currentTarget: item-1 | target: item-1 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-1 | relatedTarget: toolbar",
    ]);
  await expect
    .element(page.getByRole("toolbar"))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-1" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-1" }))
    .toHaveAttribute("data-active-item");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .not.toHaveAttribute("data-focus-visible");
  await expect
    .element(page.getByRole("button", { name: "item-2" }))
    .not.toHaveAttribute("data-active-item");
});
