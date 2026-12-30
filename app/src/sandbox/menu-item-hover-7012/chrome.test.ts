import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7012
test("hovering a partially visible submenu button does not scroll", async () => {
  const actions = page.getByRole("button", { name: "Actions" });
  actions.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await actions.click();

  const menu = page.getByRole("menu", { name: "Actions" });
  const menuBox = menu.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: {
      x: menuBox.x + menuBox.width / 2,
      y: menuBox.y + menuBox.height / 2,
    },
  });
  await commands.wheel(0, 128);
  await expect.poll(() => menu.element().scrollTop).toBe(128);

  const share = page.getByRole("menuitem", { name: "Share" });
  const shareBox = share.element().getBoundingClientRect();
  const menuBottom = menuBox.y + menuBox.height;
  expect(shareBox.y).toBeLessThan(menuBottom);
  expect(shareBox.y + shareBox.height).toBeGreaterThan(menuBottom);
  await userEvent.pointer({
    coords: { x: shareBox.x + shareBox.width / 2, y: menuBottom - 8 },
  });

  await expect.element(share).toHaveFocus();
  await expect.poll(() => menu.element().scrollTop).toBe(128);
});
