import { click, q } from "@ariakit/test";
import { expect, test, vi } from "vitest";

// https://github.com/ariakit/ariakit/issues/8659
test("padding fallback keeps body styles set while the dialog was open", async () => {
  const { body } = document;
  const accentPreview = q.text("Accent preview");
  // Browsers without scrollbar-gutter support (Safari < 18.2) compensate the
  // removed scrollbar with body padding. No Playwright browser takes this path,
  // so emulate the missing support. happy-dom's window.CSS getter returns a
  // fresh object on every access, so the getter itself must be mocked.
  const unsupportedCSS: Pick<typeof CSS, "supports"> = {
    supports: () => false,
  };
  using _supports = vi
    .spyOn(window, "CSS", "get")
    .mockReturnValue(unsupportedCSS as typeof CSS);
  await click(q.button("Open settings"));
  expect(q.dialog("Settings")).toBeVisible();
  // happy-dom reports a space-consuming scrollbar, so the lock compensates it
  // with body padding. The padding shows the lock state, because happy-dom
  // doesn't map the overflow shorthand to its longhands or back.
  expect(body).toHaveStyle("padding-right: 1024px");
  await click(q.button("Use red accent"));
  expect(accentPreview).toHaveStyle("color: rgb(220, 38, 38)");
  await click(q.button("Close"));
  expect(q.dialog.maybe("Settings")).not.toBeInTheDocument();
  // The restore runs in a microtask after the dialog closes.
  await expect.poll(() => body.style.paddingRight).toBe("");
  expect(accentPreview).toHaveStyle("color: rgb(220, 38, 38)");
});
