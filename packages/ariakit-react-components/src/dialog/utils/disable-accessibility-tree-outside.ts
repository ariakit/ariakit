import { setAttribute } from "@ariakit/utils";

export function hideElementFromAccessibilityTree(element: Element) {
  return setAttribute(element, "aria-hidden", "true");
}
