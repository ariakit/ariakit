import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { waitPastSlide } from "#app/test-utils/browser/popover.ts";

test("doesn't slide without $slide", async () => {
  const section = page.getByRole("region", { name: "No slide" });
  await hoverOver(section.getByRole("button", { name: "One" }));
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toBeVisible();
  await section.getByRole("button", { name: "Two" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Two tooltip" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});

test("doesn't slide with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const section = page.getByRole("region", { name: "Slide" });
  await hoverOver(section.getByRole("button", { name: "One" }));
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toBeVisible();
  await section.getByRole("button", { name: "Two" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Two tooltip" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});

test("moves the shared tooltip with Tab and hides it on Escape", async () => {
  const section = page.getByRole("region", { name: "Slide" });
  section.getByRole("button", { name: "One" }).element().focus();
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toBeVisible();
  await userEvent.tab();
  await expect
    .element(section.getByRole("button", { name: "Two" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: "Two tooltip" }))
    .toBeVisible();
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("tooltip", { name: "Two tooltip" }))
    .not.toBeInTheDocument();
  await expect
    .element(section.getByRole("button", { name: "Two" }))
    .toHaveFocus();
});
