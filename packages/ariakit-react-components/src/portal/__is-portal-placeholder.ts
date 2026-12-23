/**
 * Returns whether the element is the placeholder that a portal renders in place
 * while its portal node doesn't exist. The placeholder gets the ref and the id
 * of the element that the portal renders later.
 */
export function isPortalPlaceholder(element?: Element | null) {
  if (!element) return false;
  return element.hasAttribute("data-portal-placeholder");
}
