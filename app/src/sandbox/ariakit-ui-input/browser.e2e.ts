import type { Locator } from "@playwright/test";
import {
  captureInView,
  capturePage,
  expectFocusVisible,
  forEachColorScheme,
  forEachColorSchemeOf,
  getCapture,
  hoverOver,
  tabInto,
  tabTo,
  withCaptures,
} from "#app/test-utils/ariakit-ui.ts";

withCaptures(import.meta.dirname, async ({ test }) => {
  // Flips the disabled state the way application code does after render, which
  // is why the recipe draws the disabled look from CSS state instead of a prop.
  const setDisabled = (element: Locator, attribute = "disabled") =>
    element.evaluate((node, name) => {
      node.setAttribute(name, name === "disabled" ? "" : "true");
    }, attribute);

  test("page @visual", async ({ page, visual }) => {
    await forEachColorScheme(page, (colorScheme) =>
      capturePage({ page, visual, colorScheme, item: "ariakit-ui-input/page" }),
    );
  });

  // https://github.com/ariakit/ariakit/pull/7491#discussion_r4001152364
  // https://github.com/ariakit/ariakit/pull/7491#discussion_r4001360186
  test("rings grouped fields and their leading actions on keyboard focus @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorScheme(page, async (colorScheme) => {
      const box = page.getByRole("article", {
        name: "Field with leading reset button",
        exact: true,
      });
      await tabInto(page, box);
      await expectFocusVisible(
        page.getByRole("button", { name: "Clear", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-input/grouped-focus/action",
      });
      await page.keyboard.press("Tab");
      await expectFocusVisible(
        page.getByRole("textbox", { name: "Draft message", exact: true }),
      );
      await captureInView({
        visual,
        box,
        colorScheme,
        item: "ariakit-ui-input/grouped-focus/field",
      });
      for (const [fieldName, field] of [
        [
          "delivery-notes",
          page.getByRole("textbox", { name: "Delivery notes", exact: true }),
        ],
        [
          "delivery-speed",
          page.getByRole("combobox", { name: "Delivery speed", exact: true }),
        ],
        ["handle", page.getByRole("textbox", { name: "Handle", exact: true })],
      ] as const) {
        await tabTo(page, field);
        await expectFocusVisible(field);
        await captureInView({
          visual,
          box: field.locator(".."),
          colorScheme,
          item: `ariakit-ui-input/grouped-focus/${fieldName}`,
        });
      }
    });
  });

  test("rings the wrapper when the input inside takes focus @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Field with leading icon"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Field with leading icon",
          exact: true,
        });
        const input = box.getByRole("textbox", {
          name: "Filter components",
          exact: true,
        });
        await input.click();
        await test.expect(input).toBeFocused();
        // The click leaves the pointer over the input, and this capture shows
        // focus alone.
        await page.mouse.move(0, 0);
        await captureInView({
          visual,
          box,
          colorScheme,
          item: "ariakit-ui-input/wrapper-focus",
        });
      },
    );
  });

  // A disabled field used to compute the same styles as an enabled one, and the
  // label around the input still takes the pointer, so its hover tint has to be
  // turned off by the same disabled state.
  test("dims the wrapper of a disabled input and keeps it unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Field with leading icon"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Field with leading icon",
          exact: true,
        });
        const input = box.getByRole("textbox", {
          name: "Filter components",
          exact: true,
        });
        await setDisabled(input);
        await test.expect(input).toBeDisabled();
        await hoverOver(input.locator("xpath=.."), { x: 4, y: 4 });
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-input/disabled-input-hover",
          }),
        );
      },
    );
  });

  // The wrapper read only a natively disabled input, so an input that stays
  // focusable with aria-disabled left the wrapper enabled and hoverable.
  test("dims the wrapper of an aria-disabled input and keeps it unlit on hover @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Field with leading icon"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Field with leading icon",
          exact: true,
        });
        const input = box.getByRole("textbox", {
          name: "Filter components",
          exact: true,
        });
        await setDisabled(input, "aria-disabled");
        await test.expect(input).toHaveAttribute("aria-disabled", "true");
        await hoverOver(input.locator("xpath=.."), { x: 4, y: 4 });
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-input/aria-disabled-input-hover",
          }),
        );
      },
    );
  });

  // A disabled button inside a wrapper, such as a send button that waits for
  // text, must not make the editable field look or behave disabled.
  test("keeps a wrapper enabled and lit on hover when only its button is disabled @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Share link with copy button"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Share link with copy button",
          exact: true,
        });
        const button = box.getByRole("button", { name: "Copy", exact: true });
        await setDisabled(button);
        await test.expect(button).toBeDisabled();
        await hoverOver(box.getByText("https://", { exact: true }));
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-input/disabled-button-hover",
          }),
        );
      },
    );
  });

  // A button-type input is a button too, so a disabled submit input must leave
  // the field enabled like a disabled button element does.
  test("keeps a wrapper enabled and lit on hover when only its submit input is disabled @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Share link with copy button"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Share link with copy button",
          exact: true,
        });
        await box
          .getByRole("button", { name: "Copy", exact: true })
          .evaluate((node) => {
            const submit = document.createElement("input");
            submit.type = "submit";
            submit.value = "Send";
            submit.disabled = true;
            node.after(submit);
          });
        await test
          .expect(box.getByRole("button", { name: "Send", exact: true }))
          .toBeDisabled();
        await hoverOver(box.getByText("https://", { exact: true }));
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-input/disabled-submit-hover",
          }),
        );
      },
    );
  });

  // The field stays enabled while any control in it still takes entry, such as
  // a link beside a locked choice of expiry.
  test("keeps a wrapper enabled and lit on hover when only its select is disabled @visual", async ({
    page,
    visual,
  }) => {
    await forEachColorSchemeOf(
      page,
      ["Share link with copy button"],
      async (colorScheme) => {
        const box = page.getByRole("article", {
          name: "Share link with copy button",
          exact: true,
        });
        await box
          .getByRole("button", { name: "Copy", exact: true })
          .evaluate((node) => {
            const select = document.createElement("select");
            select.setAttribute("aria-label", "Expiry");
            select.disabled = true;
            select.append(new Option("7 days"));
            node.before(select);
          });
        await test
          .expect(box.getByRole("combobox", { name: "Expiry", exact: true }))
          .toBeDisabled();
        await hoverOver(box.getByText("https://", { exact: true }));
        await visual(
          getCapture(box, colorScheme, {
            item: "ariakit-ui-input/disabled-select-hover",
          }),
        );
      },
    );
  });
});
