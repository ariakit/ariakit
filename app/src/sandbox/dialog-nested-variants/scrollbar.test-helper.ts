import { onTestFinished, vi } from "vitest";

// Headless and overlay scrollbars take no layout space. Exercise the lock for a
// 16px scrollbar, including the fallback used by Safari before 18.2.
export function setScrollbar({ gutter = true } = {}) {
  const width = vi
    .spyOn(document.documentElement, "clientWidth", "get")
    .mockReturnValue(window.innerWidth - 16);
  onTestFinished(() => width.mockRestore());
  if (gutter) return;
  const supports = CSS.supports.bind(CSS);
  const fallback = vi
    .spyOn(CSS, "supports")
    .mockImplementation((property, value?: string) => {
      if (property === "scrollbar-gutter") return false;
      return value === undefined
        ? supports(property)
        : supports(property, value);
    });
  onTestFinished(() => fallback.mockRestore());
}
