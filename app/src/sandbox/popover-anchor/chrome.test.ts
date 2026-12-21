import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

function getVerticalCenter(locator: Locator) {
  const box = locator.element().getBoundingClientRect();
  return box.y + box.height / 2;
}

async function expectAligned(anchor: Locator, popup: Locator) {
  await expect
    .poll(() => {
      const anchorCenter = getVerticalCenter(anchor);
      const popupCenter = getVerticalCenter(popup);
      return Math.abs(popupCenter - anchorCenter);
    })
    .toBeLessThanOrEqual(1);
}

for (const label of ["Disclosure first", "Anchor first"]) {
  // https://github.com/ariakit/ariakit/issues/3729
  test(`positions the popover next to PopoverAnchor when rendered ${label.toLowerCase()}`, async () => {
    const disclosure = page.getByRole("button", { name: `Open ${label}` });
    const currentAnchor = page.getByRole("status", {
      name: `${label} current anchor`,
    });
    await expect.element(currentAnchor).toHaveTextContent("explicit");
    await disclosure.click();

    const popover = page.getByRole("dialog", { name: `${label} details` });
    await expect.element(popover).toBeVisible();
    await expect.element(currentAnchor).toHaveTextContent("explicit");
    await expectAligned(page.getByText(`${label} anchor`), popover);
  });
}

// https://github.com/ariakit/ariakit/issues/3729
test("falls back to PopoverDisclosure when PopoverAnchor unmounts", async () => {
  const label = "Disclosure first";
  const disclosure = page.getByRole("button", { name: `Open ${label}` });
  await disclosure.click();
  await page.getByRole("button", { name: `Remove ${label} anchor` }).click();

  const popover = page.getByRole("dialog", { name: `${label} details` });
  await expect.element(popover).toBeVisible();
  await expect
    .element(page.getByRole("status", { name: `${label} current anchor` }))
    .toHaveTextContent("button");
  await expectAligned(disclosure, popover);
});

// https://github.com/ariakit/ariakit/issues/3729
test("preserves HovercardAnchor after keyboard activation", async () => {
  const hovercardCurrentAnchorStatus = page.getByRole("status", {
    name: "Hovercard current anchor",
  });

  const anchor = page.getByText("Hovercard anchor");
  const hovercard = page.getByRole("dialog", { name: "Hovercard details" });

  await anchor.hover();
  await expect.element(hovercard).toBeVisible();
  await expect
    .element(hovercardCurrentAnchorStatus)
    .toHaveTextContent("explicit");
  await expectAligned(anchor, hovercard);

  hovercard.element().focus();
  await userEvent.keyboard("{Escape}");
  const disclosure = page.getByRole("button", { name: "Open Hovercard" });
  disclosure.element().focus();
  await disclosure.click();

  await expect.element(hovercard).toBeVisible();
  await expect
    .element(hovercardCurrentAnchorStatus)
    .toHaveTextContent("explicit");
  await expectAligned(anchor, hovercard);
});

// https://github.com/ariakit/ariakit/issues/3729
test("keeps MenuButton as the disclosure for MenuAnchor", async () => {
  const button = page.getByRole("button", { name: "Open Menu" });
  await button.click();

  const menu = page.getByRole("menu", { name: "Menu items" });
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("status", { name: "Menu current anchor" }))
    .toHaveTextContent("explicit");
  await expect
    .element(page.getByRole("status", { name: "Menu current disclosure" }))
    .toHaveTextContent("button");
  await expectAligned(page.getByText("Menu anchor"), menu);

  menu.element().focus();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/3729
test("keeps a hover menu open over MenuButton", async () => {
  const button = page.getByRole("button", { name: "Open Hover Menu" });
  const menu = page.getByRole("menu", { name: "Hover Menu items" });

  await button.hover();
  await expect.element(menu).toBeVisible();
  await button.hover({ position: { x: 1, y: 1 } });
  // Flush the zero-delay hide timer and resulting render before asserting.
  await new Promise<void>((resolve) => {
    window.setTimeout(() => window.requestAnimationFrame(() => resolve()));
  });
  await expect.element(menu).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("positions SelectPopover next to SelectAnchor", async () => {
  await page.getByRole("combobox", { name: "Open Select" }).click();

  const popover = page.getByRole("listbox", { name: "Select items" });
  await expect.element(popover).toBeVisible();
  await expect
    .element(page.getByRole("status", { name: "Select current anchor" }))
    .toHaveTextContent("explicit");
  await expectAligned(page.getByText("Select anchor"), popover);
});

for (const type of ["Explicit", "Input", "Disclosure"]) {
  // https://github.com/ariakit/ariakit/issues/3729
  test(`uses the ${type.toLowerCase()} Combobox anchor`, async () => {
    const disclosure = page.getByRole("button", {
      name: `Open ${type} Combobox`,
    });
    await disclosure.click();

    const popover = page.getByRole("listbox", {
      name: `${type} Combobox items`,
    });
    await expect.element(popover).toBeVisible();
    await expect
      .element(
        page.getByRole("status", { name: `${type} Combobox current anchor` }),
      )
      .toHaveTextContent(
        type === "Explicit"
          ? "explicit"
          : type === "Input"
            ? "input"
            : "button",
      );
    await expect
      .element(
        page.getByRole("status", {
          name: `${type} Combobox current disclosure`,
        }),
      )
      .toHaveTextContent(type === "Disclosure" ? "button" : "input");

    const anchor =
      type === "Explicit"
        ? page.getByText("Explicit Combobox anchor")
        : type === "Input"
          ? page.getByRole("combobox", { name: "Input Combobox input" })
          : disclosure;
    await expectAligned(anchor, popover);

    await userEvent.keyboard("{Escape}");
    await expect.element(popover).not.toBeInTheDocument();
  });
}

for (const [label, expectedAnchor] of [
  ["Non-composite input", "input"],
  ["Non-composite explicit", "explicit"],
] as const) {
  // https://github.com/ariakit/ariakit/issues/3729
  test(`uses the ${label.toLowerCase()} Combobox anchor`, async () => {
    await page
      .getByRole("button", { name: "Mount non-composite Comboboxes" })
      .click();

    const input = page.getByRole("combobox", {
      name: `${label} Combobox input`,
    });
    const popover = page.getByRole("listbox", {
      name: `${label} Combobox items`,
    });

    await expect.element(popover).toBeVisible();
    await expect
      .element(
        page.getByRole("status", { name: `${label} Combobox current anchor` }),
      )
      .toHaveTextContent(expectedAnchor);

    const anchor =
      expectedAnchor === "explicit" ? page.getByText(`${label} anchor`) : input;
    await expectAligned(anchor, popover);
  });
}

// https://github.com/ariakit/ariakit/issues/3729
test("clears the disclosure fallback when it unmounts", async () => {
  const label = "Disclosure first";

  await page.getByRole("button", { name: `Open ${label}` }).click();
  await page.getByRole("button", { name: `Remove ${label} anchor` }).click();
  await page
    .getByRole("button", { name: `Remove ${label} disclosure` })
    .click();

  await expect
    .element(page.getByRole("status", { name: `${label} current anchor` }))
    .toHaveTextContent("none");
  await expect
    .element(page.getByRole("status", { name: `${label} current disclosure` }))
    .toHaveTextContent("none");
  await expect
    .element(page.getByRole("dialog", { name: `${label} details` }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("restores the disclosure when a callback ref changes", async () => {
  await page
    .getByRole("button", { name: "Mount changing disclosure ref" })
    .click();
  await page.getByRole("button", { name: "Change disclosure ref" }).click();

  await expect
    .element(
      page.getByRole("status", { name: "Changing ref current disclosure" }),
    )
    .toHaveTextContent("button");

  await page.getByRole("button", { name: "Open changing ref" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Changing ref details" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("uses ComboboxDisclosure when the combobox input unmounts", async () => {
  const openInputComboboxButton = page.getByRole("button", {
    name: "Open Input Combobox",
  });

  await openInputComboboxButton.click();
  await page
    .getByRole("button", { name: "Remove Input Combobox input" })
    .click();

  await expect
    .element(
      page.getByRole("status", { name: "Input Combobox current anchor" }),
    )
    .toHaveTextContent("button");
  await expect
    .element(
      page.getByRole("status", { name: "Input Combobox current disclosure" }),
    )
    .toHaveTextContent("button");
  const popover = page.getByRole("listbox", { name: "Input Combobox items" });
  await expect.element(popover).toBeVisible();
  await expectAligned(openInputComboboxButton, popover);
});

// https://github.com/ariakit/ariakit/issues/3729
test("provides the Combobox store to disclosure descendants", async () => {
  await expect
    .element(page.getByRole("status", { name: "Scoped Combobox context" }))
    .toHaveTextContent("right");
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the popover pinned to the previous disclosure", async () => {
  const popover = page.getByRole("dialog", { name: "Pinned popover details" });
  const anchor = page.getByRole("status", {
    name: "Pinned popover current anchor",
  });
  const firstTrigger = page.getByRole("button", {
    name: "First popover trigger",
  });

  await page
    .getByRole("button", { name: "Pin popover to first trigger" })
    .click();
  await expect.element(popover).toBeVisible();
  await expect.element(anchor).toHaveTextContent("first");
  await expectAligned(firstTrigger, popover);

  await page
    .getByRole("button", { name: "Switch popover to second trigger" })
    .click();
  await expect.element(anchor).toHaveTextContent("first");
  await expectAligned(firstTrigger, popover);

  await page.getByRole("button", { name: "Unpin popover" }).click();
  await expect.element(anchor).toHaveTextContent("second");
  await expectAligned(
    page.getByRole("button", { name: "Second popover trigger" }),
    popover,
  );
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the combobox popover pinned to the previous input", async () => {
  const popover = page.getByRole("listbox", { name: "Pinned combobox items" });
  const anchor = page.getByRole("status", {
    name: "Pinned combobox current anchor",
  });
  const firstInput = page.getByRole("textbox", { name: "First search" });

  await page
    .getByRole("button", { name: "Pin combobox to first input" })
    .click();
  await expect.element(popover).toBeVisible();
  await expect.element(anchor).toHaveTextContent("first");
  await expectAligned(firstInput, popover);

  await page
    .getByRole("button", { name: "Switch combobox to second input" })
    .click();
  await expect.element(anchor).toHaveTextContent("first");
  await expectAligned(firstInput, popover);

  await page.getByRole("button", { name: "Unpin combobox" }).click();
  await expect.element(anchor).toHaveTextContent("second");
  await expectAligned(
    page.getByRole("textbox", { name: "Second search" }),
    popover,
  );
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the popover pinned when its disclosure is detached", async () => {
  const popover = page.getByRole("dialog", { name: "Pinned popover details" });

  await page
    .getByRole("button", { name: "Pin popover to first trigger" })
    .click();
  await expect.element(popover).toBeVisible();
  await page.getByRole("button", { name: "Detach popover trigger" }).click();
  await expect.element(popover).toBeVisible();
  await expect
    .element(
      page.getByRole("status", { name: "Pinned popover current anchor" }),
    )
    .toHaveTextContent("first");
  await expectAligned(
    page.getByRole("button", { name: "First popover trigger" }),
    popover,
  );
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the combobox popover pinned when its input is detached", async () => {
  const popover = page.getByRole("listbox", { name: "Pinned combobox items" });

  await page
    .getByRole("button", { name: "Pin combobox to first input" })
    .click();
  await expect.element(popover).toBeVisible();
  await page.getByRole("button", { name: "Detach combobox input" }).click();
  await expect.element(popover).toBeVisible();
  await expect
    .element(
      page.getByRole("status", { name: "Pinned combobox current anchor" }),
    )
    .toHaveTextContent("first");
  await expectAligned(
    page.getByRole("textbox", { name: "First search" }),
    popover,
  );
});

// https://github.com/ariakit/ariakit/issues/8906
test("preserves ComboboxAnchor when ComboboxSelect is replaced", async () => {
  const anchor = page.getByRole("status", {
    name: "Replaced select current anchor",
  });
  await expect.element(anchor).toHaveTextContent("explicit");

  await page.getByRole("button", { name: "Replace select" }).click();
  await page.getByRole("combobox", { name: "Replaced select" }).click();

  const popover = page.getByRole("listbox", { name: "Replaced select items" });
  await expect.element(popover).toBeVisible();
  await expect.element(anchor).toHaveTextContent("explicit");
  await expectAligned(page.getByText("Replaced select anchor"), popover);
});
