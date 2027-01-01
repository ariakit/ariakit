import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const disclosure = page.getByRole("button", { name: "What are vegetables?" });
const content = page.getByText(/^Vegetables are parts of plants/);

test("starts closed, and opens and closes on click", async () => {
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect.element(content).not.toBeVisible();
  await disclosure.click();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.element(content).toBeVisible();
  await disclosure.click();
  await expect.element(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect.element(content).not.toBeVisible();
});

test("opens with Enter and closes with Space, and keeps the focus", async () => {
  await userEvent.tab();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(content).toBeVisible();
  await expect.element(disclosure).toHaveFocus();
  await userEvent.keyboard(" ");
  await expect.element(content).not.toBeVisible();
  await expect.element(disclosure).toHaveFocus();
});

test("keeps its width and position when it opens", async () => {
  const getBox = () => {
    const { x, width } = disclosure.element().getBoundingClientRect();
    return { x, width };
  };
  const box = getBox();
  await disclosure.click();
  await expect.element(content).toBeVisible();
  expect(getBox()).toEqual(box);
});

test("animates its height when it opens and closes", async () => {
  const animated: (string | null)[] = [];
  // The content hides at almost the same time as its transition ends, which can
  // cancel the transition before transitionend. So this reads only the start.
  content
    .element()
    .parentElement?.addEventListener("transitionrun", (event) => {
      if (event.propertyName !== "max-height") return;
      animated.push(disclosure.element().getAttribute("aria-expanded"));
    });
  await disclosure.click();
  await expect.poll(() => animated).toEqual(["true"]);
  await disclosure.click();
  await expect.poll(() => animated).toEqual(["true", "false"]);
});

test("turns the chevron when it opens", async () => {
  const chevron = disclosure.getByCss(".ui-disclosure-chevron");
  await expect.element(chevron).toHaveStyle({ rotate: "0deg" });
  await disclosure.click();
  await expect.element(chevron).toHaveStyle({ rotate: "180deg" });
});
