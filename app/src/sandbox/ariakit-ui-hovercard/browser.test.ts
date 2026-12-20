import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectPopupCentered,
  waitPastSlide,
} from "#app/test-utils/browser/popover.ts";

test("slides the shared hovercard to the next anchor", async () => {
  const section = page.getByRole("region", { name: "Shared" });
  await hoverOver(section.getByRole("link", { name: "Kai Tanaka" }));
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .toBeVisible();
  await waitPastSlide();
  // The hovercard opens in place.
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
  const noor = section.getByRole("link", { name: "Noor Haddad" });
  await noor.hover();
  // The anchors share one hovercard, which stays open and changes its content.
  const dialog = page.getByRole("dialog", { name: "Noor Haddad" });
  await expect.element(dialog).toBeVisible();
  await expect.element(page.getByRole("dialog")).toHaveLength(1);
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 1");
  await expectPopupCentered(dialog, noor, "y");
});

test("opens in place again at another anchor", async () => {
  const section = page.getByRole("region", { name: "Shared" });
  await hoverOver(section.getByRole("link", { name: "Kai Tanaka" }));
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .toBeVisible();
  // A corner of the page is clear of the hovercard, so the move doesn't scroll
  // the page under it.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .not.toBeInTheDocument();
  await hoverOver(section.getByRole("link", { name: "Lena Fischer" }));
  await expect
    .element(page.getByRole("dialog", { name: "Lena Fischer" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});
