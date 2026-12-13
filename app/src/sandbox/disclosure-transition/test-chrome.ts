import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  test("expands and collapses through the grid transition", async ({
    page,
    q,
  }) => {
    const disclosure = q.button("What are vegetables?");
    const content = q.text(
      "Vegetables are parts of plants that are consumed as food.",
    );
    const wrapper = page.locator(".content-wrapper");

    await test.expect(wrapper).not.toBeVisible();
    await disclosure.click();
    await test.expect(wrapper).toBeVisible();

    const height = await content.evaluate((element) => element.clientHeight);
    const expandedRows = `${height}px`;
    await test
      .expect(wrapper)
      .not.toHaveCSS("grid-template-rows", expandedRows);
    await test.expect(wrapper).toHaveCSS("grid-template-rows", expandedRows);

    await disclosure.click();
    await test.expect(wrapper).toBeVisible();
    await test
      .expect(wrapper)
      .not.toHaveCSS("grid-template-rows", expandedRows);
    await test.expect(wrapper).toHaveCSS("grid-template-rows", "0fr");
    await test.expect(wrapper).not.toBeVisible();

    await disclosure.press("Enter");
    await test.expect(wrapper).toBeVisible();
    await test
      .expect(wrapper)
      .not.toHaveCSS("grid-template-rows", expandedRows);
    await test.expect(wrapper).toHaveCSS("grid-template-rows", expandedRows);

    await disclosure.press("Enter");
    await test.expect(wrapper).toBeVisible();
    await test.expect(wrapper).not.toHaveCSS("grid-template-rows", "0fr");
    await test.expect(wrapper).toHaveCSS("grid-template-rows", "0fr");
    await test.expect(wrapper).not.toBeVisible();
  });

  test("makes the content inert only while it collapses", async ({
    page,
    q,
  }) => {
    const disclosure = q.button("What are vegetables?");
    const wrapper = page.locator(".content-wrapper");
    // The content has no controls, so being inert has no other effect that the
    // page shows. Read it in the same round trip as the visibility, so both
    // values come from the same moment of the 200ms transition.
    const getState = () =>
      wrapper.evaluate((element) => ({
        visible: element.checkVisibility(),
        inert: !!element.closest("[inert]"),
      }));
    // The default poll intervals (100ms, then 250ms) can skip the 200ms
    // transition, so sample about once per frame instead.
    const intervals = [16];

    await disclosure.click();
    await test.expect.poll(getState).toEqual({ visible: true, inert: false });

    await disclosure.click();
    await test.expect
      .poll(getState, { intervals })
      .toEqual({ visible: true, inert: true });
    await test.expect.poll(getState).toEqual({ visible: false, inert: false });

    await disclosure.click();
    await test.expect.poll(getState).toEqual({ visible: true, inert: false });
  });

  test("makes the closing content inert at a key press, or a pointer press on it, before it leaves", async ({
    page,
    q,
  }) => {
    const disclosure = q.button("What are vegetables?");
    const wrapper = page.locator(".content-wrapper");
    // A key press anywhere can move focus into the content, but a pointer press
    // elsewhere on the page can't reach it, so only a press on the content
    // makes it inert.
    const expected = {
      keydown: { beforePress: false, pressOutside: true, pressInside: true },
      pointerdown: {
        beforePress: false,
        pressOutside: false,
        pressInside: true,
      },
    };
    for (const type of ["keydown", "pointerdown"] as const) {
      await disclosure.click();
      await test.expect(wrapper).toHaveAttribute("data-enter");
      // The content becomes inert with its leave state, after the first paint
      // of the close. The presses must come before that, so the close and the
      // presses run in the same task. A dispatched press reaches the same
      // capture listeners as a real one.
      const inert = await wrapper.evaluate(async (element, type) => {
        const button = document.querySelector("button[aria-expanded]");
        if (!(button instanceof HTMLElement)) return null;
        // React commits the close in a microtask after the click. The observer
        // runs after that commit and its layout effects, before any frame.
        const closed = new Promise<void>((resolve) => {
          const observer = new MutationObserver(() => {
            observer.disconnect();
            resolve();
          });
          observer.observe(element, { attributeFilter: ["data-open"] });
        });
        button.click();
        await closed;
        const isInert = () => element.hasAttribute("inert");
        const press = (target: Element) => {
          const init = { bubbles: true, composed: true };
          const event =
            type === "keydown"
              ? new KeyboardEvent(type, { ...init, key: "Tab" })
              : new PointerEvent(type, init);
          target.dispatchEvent(event);
        };
        const beforePress = isInert();
        press(document.body);
        const pressOutside = isInert();
        press(element.querySelector(".content") ?? element);
        return { beforePress, pressOutside, pressInside: isInert() };
      }, type);
      test.expect(inert).toEqual(expected[type]);
      await test.expect(wrapper).not.toBeVisible();
    }
  });
});
