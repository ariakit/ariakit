import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

test("explains why Publish is disabled on hover", async () => {
  const publish = page.getByRole("button", { name: "Publish" });
  await expect.element(publish).toHaveAttribute("aria-disabled", "true");
  await expect
    .element(publish)
    .toHaveAccessibleDescription("Add a title to publish.");
  await hoverOver(publish);
  await expect
    .element(page.getByRole("tooltip", { name: "Add a title to publish." }))
    .toBeVisible();
});

test("keeps focus on the disabled button and shows the reason", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Title" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Publish" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: "Add a title to publish." }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("tooltip", { name: "Add a title to publish." }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Publish" }))
    .toHaveFocus();
});

test("turns the tooltip off and publishes once there is a title", async () => {
  await page.getByRole("textbox", { name: "Title" }).fill("Launch notes");
  const publish = page.getByRole("button", { name: "Publish" });
  await expect.element(publish).not.toHaveAttribute("aria-disabled");
  await expect.element(publish).toHaveAccessibleDescription("");
  await hoverPastShowTimeout(publish);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await publish.click();
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Published “Launch notes”.");
});
