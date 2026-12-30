import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

function events() {
  return page
    .getByRole("list", { name: "Event log" })
    .getByRole("listitem")
    .elements()
    .map((item) => item.textContent);
}

test("dispatches virtual focus events in order", async () => {
  await userEvent.tab();
  await userEvent.tab();
  await expect
    .poll(events)
    .toEqual([
      "event: focus | currentTarget: toolbar | target: toolbar",
      "event: focus | currentTarget: item-1 | target: item-1 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-1 | relatedTarget: toolbar",
      "event: keyup | currentTarget: item-1 | target: item-1",
      "event: keyup | currentTarget: toolbar | target: item-1",
      "event: keydown | currentTarget: item-1 | target: item-1",
      "event: keydown | currentTarget: toolbar | target: item-1",
      "event: blur | currentTarget: item-1 | target: item-1",
      "event: blur | currentTarget: toolbar | target: item-1",
      "event: blur | currentTarget: toolbar | target: toolbar",
    ]);

  await page.getByRole("button", { name: "item-3" }).click();
  await expect
    .poll(() => events().slice(10))
    .toEqual([
      "event: focus | currentTarget: item-3 | target: item-3",
      "event: focus | currentTarget: toolbar | target: toolbar | relatedTarget: item-3",
      "event: focus | currentTarget: toolbar | target: item-3",
    ]);

  await page.getByRole("button", { name: "item-2" }).click();
  await expect
    .poll(() => events().slice(13))
    .toEqual([
      "event: blur | currentTarget: item-3 | target: item-3 | relatedTarget: item-2",
      "event: blur | currentTarget: toolbar | target: item-3 | relatedTarget: item-2",
      "event: focus | currentTarget: item-2 | target: item-2 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-2 | relatedTarget: toolbar",
    ]);

  // The item already received focus from the click, so the key press must not
  // send it another focus event.
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .poll(() => events().slice(17))
    .toEqual([
      "event: keydown | currentTarget: item-2 | target: item-2",
      "event: keydown | currentTarget: toolbar | target: item-2",
      "event: blur | currentTarget: item-2 | target: item-2 | relatedTarget: item-3",
      "event: blur | currentTarget: toolbar | target: item-2 | relatedTarget: item-3",
      "event: focus | currentTarget: item-3 | target: item-3 | relatedTarget: toolbar",
      "event: focus | currentTarget: toolbar | target: item-3 | relatedTarget: toolbar",
      "event: keyup | currentTarget: item-3 | target: item-3",
      "event: keyup | currentTarget: toolbar | target: item-3",
    ]);
});
