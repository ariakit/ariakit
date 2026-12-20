import type { Expect, Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getVerticalCenter(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("Element has no bounding box");
  }
  return box.y + box.height / 2;
}

async function expectAligned(expect: Expect, anchor: Locator, popup: Locator) {
  await expect
    .poll(async () => {
      const anchorCenter = await getVerticalCenter(anchor);
      const popupCenter = await getVerticalCenter(popup);
      return Math.abs(popupCenter - anchorCenter);
    })
    .toBeLessThanOrEqual(1);
}

withFramework(import.meta.dirname, async ({ test }) => {
  for (const label of ["Disclosure first", "Anchor first"]) {
    // https://github.com/ariakit/ariakit/issues/3729
    test(`positions the popover next to PopoverAnchor when rendered ${label.toLowerCase()}`, async ({
      q,
    }) => {
      const disclosure = q.button(`Open ${label}`);
      await disclosure.click();

      const popover = q.dialog(`${label} details`);
      await test.expect(popover).toBeVisible();
      await test
        .expect(q.status(`${label} current anchor`))
        .toHaveText("explicit");
      await expectAligned(test.expect, q.text(`${label} anchor`), popover);
    });
  }

  // https://github.com/ariakit/ariakit/issues/3729
  test("falls back to PopoverDisclosure when PopoverAnchor unmounts", async ({
    q,
  }) => {
    const label = "Disclosure first";
    const disclosure = q.button(`Open ${label}`);
    await disclosure.click();
    await q.button(`Remove ${label} anchor`).click();

    const popover = q.dialog(`${label} details`);
    await test.expect(popover).toBeVisible();
    await test.expect(q.status(`${label} current anchor`)).toHaveText("button");
    await expectAligned(test.expect, disclosure, popover);
  });

  // https://github.com/ariakit/ariakit/issues/3729
  test("preserves HovercardAnchor after keyboard activation", async ({ q }) => {
    const anchor = q.text("Hovercard anchor");
    const hovercard = q.dialog("Hovercard details");

    await anchor.hover();
    await test.expect(hovercard).toBeVisible();
    await test
      .expect(q.status("Hovercard current anchor"))
      .toHaveText("explicit");
    await expectAligned(test.expect, anchor, hovercard);

    await hovercard.press("Escape");
    const disclosure = q.button("Open Hovercard");
    await disclosure.focus();
    await disclosure.click();

    await test.expect(hovercard).toBeVisible();
    await test
      .expect(q.status("Hovercard current anchor"))
      .toHaveText("explicit");
    await expectAligned(test.expect, anchor, hovercard);
  });

  // https://github.com/ariakit/ariakit/issues/3729
  test("keeps MenuButton as the disclosure for MenuAnchor", async ({ q }) => {
    const button = q.button("Open Menu");
    await button.click();

    const menu = q.menu("Menu items");
    await test.expect(menu).toBeVisible();
    await test.expect(q.status("Menu current anchor")).toHaveText("explicit");
    await test.expect(q.status("Menu current disclosure")).toHaveText("button");
    await expectAligned(test.expect, q.text("Menu anchor"), menu);

    await menu.press("Escape");
    await test.expect(button).toBeFocused();
  });

  // https://github.com/ariakit/ariakit/issues/3729
  test("keeps a hover menu open over MenuButton", async ({ page, q }) => {
    const button = q.button("Open Hover Menu");
    const menu = q.menu("Hover Menu items");

    await button.hover();
    await test.expect(menu).toBeVisible();
    await button.hover({ position: { x: 1, y: 1 } });
    // Flush the zero-delay hide timer and resulting render before asserting.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          window.setTimeout(() =>
            window.requestAnimationFrame(() => resolve()),
          );
        }),
    );
    await test.expect(menu).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/3729
  test("positions SelectPopover next to SelectAnchor", async ({ q }) => {
    await q.combobox("Open Select").click();

    const popover = q.listbox("Select items");
    await test.expect(popover).toBeVisible();
    await test.expect(q.status("Select current anchor")).toHaveText("explicit");
    await expectAligned(test.expect, q.text("Select anchor"), popover);
  });

  for (const type of ["Explicit", "Input", "Disclosure"]) {
    // https://github.com/ariakit/ariakit/issues/3729
    test(`uses the ${type.toLowerCase()} Combobox anchor`, async ({ q }) => {
      const disclosure = q.button(`Open ${type} Combobox`);
      await disclosure.click();

      const popover = q.listbox(`${type} Combobox items`);
      await test.expect(popover).toBeVisible();
      await test
        .expect(q.status(`${type} Combobox current anchor`))
        .toHaveText(
          type === "Explicit"
            ? "explicit"
            : type === "Input"
              ? "input"
              : "button",
        );
      await test
        .expect(q.status(`${type} Combobox current disclosure`))
        .toHaveText(type === "Disclosure" ? "button" : "input");

      const anchor =
        type === "Explicit"
          ? q.text("Explicit Combobox anchor")
          : type === "Input"
            ? q.combobox("Input Combobox input")
            : disclosure;
      await expectAligned(test.expect, anchor, popover);

      if (type === "Input") {
        await q.button("Remove Input Combobox input").click();
        await test
          .expect(q.status("Input Combobox current anchor"))
          .toHaveText("button");
        await test
          .expect(q.status("Input Combobox current disclosure"))
          .toHaveText("button");
        await expectAligned(
          test.expect,
          q.button("Open Input Combobox"),
          popover,
        );
      }
    });
  }

  for (const [label, expectedAnchor] of [
    ["Non-composite input", "input"],
    ["Non-composite explicit", "explicit"],
  ] as const) {
    // https://github.com/ariakit/ariakit/issues/3729
    test(`uses the ${label.toLowerCase()} Combobox anchor`, async ({ q }) => {
      await q.button("Mount non-composite Comboboxes").click();

      const input = q.combobox(`${label} Combobox input`);
      const popover = q.listbox(`${label} Combobox items`);

      await test.expect(popover).toBeVisible();
      await test
        .expect(q.status(`${label} Combobox current anchor`))
        .toHaveText(expectedAnchor);

      const anchor =
        expectedAnchor === "explicit" ? q.text(`${label} anchor`) : input;
      await expectAligned(test.expect, anchor, popover);
    });
  }

  // https://github.com/ariakit/ariakit/issues/8906
  test("keeps the popover pinned to the previous disclosure", async ({ q }) => {
    const popover = q.dialog("Pinned popover details");
    const anchor = q.status("Pinned popover current anchor");
    const firstTrigger = q.button("First popover trigger");

    await q.button("Pin popover to first trigger").click();
    await test.expect(popover).toBeVisible();
    await expectAligned(test.expect, firstTrigger, popover);

    await q.button("Switch popover to second trigger").click();
    await test.expect(anchor).toHaveText("first");
    await expectAligned(test.expect, firstTrigger, popover);

    await q.button("Unpin popover").click();
    await test.expect(anchor).toHaveText("second");
    await expectAligned(
      test.expect,
      q.button("Second popover trigger"),
      popover,
    );
  });

  // https://github.com/ariakit/ariakit/issues/8906
  test("keeps the combobox popover pinned to the previous input", async ({
    q,
  }) => {
    const popover = q.listbox("Pinned combobox items");
    const anchor = q.status("Pinned combobox current anchor");
    const firstInput = q.textbox("First search");

    await q.button("Pin combobox to first input").click();
    await test.expect(popover).toBeVisible();
    await expectAligned(test.expect, firstInput, popover);

    await q.button("Switch combobox to second input").click();
    await test.expect(anchor).toHaveText("first");
    await expectAligned(test.expect, firstInput, popover);

    await q.button("Unpin combobox").click();
    await test.expect(anchor).toHaveText("second");
    await expectAligned(test.expect, q.textbox("Second search"), popover);
  });

  // https://github.com/ariakit/ariakit/issues/8906
  test("keeps the popover pinned when its disclosure is detached", async ({
    q,
  }) => {
    const popover = q.dialog("Pinned popover details");

    await q.button("Pin popover to first trigger").click();
    await test.expect(popover).toBeVisible();
    await q.button("Detach popover trigger").click();

    await test
      .expect(q.status("Pinned popover current anchor"))
      .toHaveText("first");
    await expectAligned(
      test.expect,
      q.button("First popover trigger"),
      popover,
    );
  });

  // https://github.com/ariakit/ariakit/issues/8906
  test("keeps the combobox popover pinned when its input is detached", async ({
    q,
  }) => {
    const popover = q.listbox("Pinned combobox items");

    await q.button("Pin combobox to first input").click();
    await test.expect(popover).toBeVisible();
    await q.button("Detach combobox input").click();

    await test
      .expect(q.status("Pinned combobox current anchor"))
      .toHaveText("first");
    await expectAligned(test.expect, q.textbox("First search"), popover);
  });

  // https://github.com/ariakit/ariakit/issues/8906
  test("preserves ComboboxAnchor when ComboboxSelect is replaced", async ({
    q,
  }) => {
    const popover = q.listbox("Replaced select items");

    await q.button("Replace select").click();
    await q.combobox("Replaced select").click();

    await test.expect(popover).toBeVisible();
    await test
      .expect(q.status("Replaced select current anchor"))
      .toHaveText("explicit");
    await expectAligned(test.expect, q.text("Replaced select anchor"), popover);
  });
});
