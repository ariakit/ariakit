import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hoverOver, tabTo } from "#app/test-utils/browser/ariakit-ui.ts";
import { waitPastSlide } from "#app/test-utils/browser/popover.ts";

// How long Ariakit waits before a hovercard shows.
const SHOW_TIMEOUT = 500;

test("closes the hovercard on Escape", async () => {
  const section = page.getByRole("region", { name: "Single" });
  await hoverOver(section.getByRole("link", { name: "Kai Tanaka" }));
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .not.toBeInTheDocument();
});

test("closes the hovercard with the dismiss button", async () => {
  const section = page.getByRole("region", { name: "Single" });
  await hoverOver(section.getByRole("link", { name: "Kai Tanaka" }));
  const dialog = page.getByRole("dialog", { name: "Kai Tanaka" });
  await expect.element(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Dismiss popup" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

test("doesn't open the hovercard on focus", async () => {
  const section = page.getByRole("region", { name: "Shared" });
  await tabTo(section.getByRole("link", { name: "Noor Haddad" }));
  await expect
    .element(section.getByRole("link", { name: "Noor Haddad" }))
    .toHaveFocus();
  // No state tracks a hovercard that doesn't show. Cross the show timeout, then
  // the frames that would render the hovercard.
  await new Promise((resolve) => setTimeout(resolve, SHOW_TIMEOUT));
  await flushFrames();
  // Focus doesn't move the anchor of the shared hovercard, so a hovercard that
  // opened anyway would show another person.
  await expect.element(page.getByRole("dialog")).toHaveLength(0);
});

test("opens the hovercard from the keyboard with the disclosure", async () => {
  const section = page.getByRole("region", { name: "Disclosure" });
  await tabTo(section.getByRole("link", { name: "Noor Haddad" }));
  // The disclosure stays visually hidden until the anchor takes keyboard focus,
  // and it comes next in the Tab order.
  const disclosure = section.getByRole("button", {
    name: "More details about Noor Haddad",
  });
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("dialog", { name: "Noor Haddad" }))
    .toBeVisible();
});

test("names a disclosure without children", async () => {
  const section = page.getByRole("region", { name: "Single" });
  await userEvent.tab();
  await expect
    .element(section.getByRole("link", { name: "Kai Tanaka" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(section.getByRole("button", { name: "More details" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/8359#discussion_r4506959808
test("names the buttons when their optional label is empty", async () => {
  const section = page.getByRole("region", { name: "Optional label" });
  await tabTo(section.getByRole("link", { name: "Lena Fischer" }));
  await userEvent.tab();
  await expect
    .element(section.getByRole("button", { name: "More details" }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  const dialog = page.getByRole("dialog", { name: "Lena Fischer" });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog.getByRole("button", { name: "Dismiss popup" }))
    .toBeVisible();
});

test("doesn't slide with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const section = page.getByRole("region", { name: "Shared" });
  await hoverOver(section.getByRole("link", { name: "Kai Tanaka" }));
  await expect
    .element(page.getByRole("dialog", { name: "Kai Tanaka" }))
    .toBeVisible();
  await section.getByRole("link", { name: "Noor Haddad" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Noor Haddad" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});
