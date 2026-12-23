import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("expands and collapses through the grid transition", async () => {
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  const content = page.getByText(
    "Vegetables are parts of plants that are consumed as food.",
  );
  const wrapper = page.getByCss(".content-wrapper");

  await expect.element(wrapper).not.toBeVisible();
  await disclosure.click();
  await expect.element(wrapper).toBeVisible();

  const height = content.element().clientHeight;
  const expandedRows = `${height}px`;
  await expect
    .poll(() =>
      getComputedStyle(wrapper.element()).getPropertyValue(
        "grid-template-rows",
      ),
    )
    .not.toBe(expandedRows);
  await expect
    .poll(() =>
      getComputedStyle(wrapper.element()).getPropertyValue(
        "grid-template-rows",
      ),
    )
    .toBe(expandedRows);

  await disclosure.click();
  await expect.element(wrapper).toBeVisible();
  await expect
    .poll(() =>
      getComputedStyle(wrapper.element()).getPropertyValue(
        "grid-template-rows",
      ),
    )
    .not.toBe(expandedRows);
  await expect.element(wrapper).toHaveStyle("grid-template-rows: 0fr");
  await expect.element(wrapper).not.toBeVisible();

  disclosure.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(wrapper).toBeVisible();
  await expect
    .poll(() =>
      getComputedStyle(wrapper.element()).getPropertyValue(
        "grid-template-rows",
      ),
    )
    .not.toBe(expandedRows);
  await expect
    .poll(() =>
      getComputedStyle(wrapper.element()).getPropertyValue(
        "grid-template-rows",
      ),
    )
    .toBe(expandedRows);

  disclosure.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(wrapper).toBeVisible();
  await expect.element(wrapper).not.toHaveStyle("grid-template-rows: 0fr");
  await expect.element(wrapper).toHaveStyle("grid-template-rows: 0fr");
  await expect.element(wrapper).not.toBeVisible();
});

test("makes the content inert only while it collapses", async () => {
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  const wrapper = page.getByCss(".content-wrapper");
  // The content has no controls, so being inert has no other effect that the
  // page shows. Read it in the same round trip as the visibility, so both
  // values come from the same moment of the 200ms transition.
  const getState = () => ({
    visible: wrapper.element().checkVisibility(),
    inert: !!wrapper.element().closest("[inert]"),
  });
  // Sample once per frame to catch the 200ms exit transition.

  await disclosure.click();
  await expect.poll(getState).toEqual({ visible: true, inert: false });

  await disclosure.click();
  await expect
    .poll(getState, { interval: 16 })
    .toEqual({ visible: true, inert: true });
  await expect.poll(getState).toEqual({ visible: false, inert: false });

  await disclosure.click();
  await expect.poll(getState).toEqual({ visible: true, inert: false });
});

test("makes the closing content inert at a key press, or a pointer press on it, before it leaves", async () => {
  const disclosure = page.getByRole("button", { name: "What are vegetables?" });
  const wrapper = page.getByCss(".content-wrapper");
  // A key press anywhere can move focus into the content, but a pointer press
  // elsewhere on the page can't reach it, so only a press on the content makes
  // it inert.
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
    await expect.element(wrapper).toHaveAttribute("data-enter");
    // The content becomes inert with its leave state, after the first paint of
    // the close. The presses must come before that, so the close and the
    // presses run in the same task. A dispatched press reaches the same capture
    // listeners as a real one.
    const element = wrapper.element();
    const button = disclosure.element();
    if (!(button instanceof HTMLButtonElement)) {
      throw new Error("Expected a disclosure button");
    }
    // React commits the close in a microtask after the click. The observer runs
    // after that commit and its layout effects, before any frame.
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
    const inert = { beforePress, pressOutside, pressInside: isInert() };
    expect(inert).toEqual(expected[type]);
    await expect.element(wrapper).not.toBeVisible();
  }
});

// Ariakit hides the content at once, so a display transition of the page must
// not keep it there. This also applies to content that was visible without ever
// being open.
test("takes closed content with a display transition off the page when it stops being always visible", async () => {
  const content = page.getByText(
    "Fruits are the parts of plants that hold the seeds.",
  );
  await expect.element(content).toBeVisible();
  // Reads the display when the hidden attribute arrives, before a display
  // transition could end.
  const element = content.element();
  const displayWhenHidden = new Promise<string>((resolve) => {
    const observer = new MutationObserver(() => {
      if (!element.hasAttribute("hidden")) return;
      observer.disconnect();
      resolve(getComputedStyle(element).display);
    });
    observer.observe(element, { attributeFilter: ["hidden"] });
  });
  await page.getByRole("button", { name: "Hide closed answers" }).click();
  expect(await displayWhenHidden).toBe("none");
});
