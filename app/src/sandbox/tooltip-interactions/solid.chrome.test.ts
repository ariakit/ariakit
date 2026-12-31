import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

test("switching to icons labels only the button without its own label", async () => {
  const copy = page.getByRole("button", { name: "Download a copy" });
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect.element(download).not.toHaveAttribute("aria-labelledby");
  await page.getByRole("checkbox", { name: "Icons only" }).click();
  await expect
    .element(page.getByRole("button", { name: "Download file 1" }))
    .toHaveAttribute("aria-labelledby", "download-1");
  await page.getByRole("button", { name: "Next file" }).click();
  await expect
    .element(page.getByRole("button", { name: "Download file 2" }))
    .toHaveAttribute("aria-labelledby", "download-2");
  await expect.element(copy).not.toHaveAttribute("aria-labelledby");
});

test("preventing hover and keyboard focus events suppresses the hint", async () => {
  const mute = page.getByRole("checkbox", { name: "Hide hints" });
  const download = page.getByRole("button", { name: "Download", exact: true });
  const hint = page.getByRole("tooltip", { name: "Download file 1" });
  await mute.click();
  await hoverOver(download);
  await expect.element(hint).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(download).toHaveFocus();
  // Preventing focus-visible leaves no marker. Its callback runs next frame.
  await flushFrames();
  await expect.element(hint).not.toBeInTheDocument();

  await mute.click();
  await userEvent.tab();
  await expect.element(hint).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(hint).not.toBeInTheDocument();
});
