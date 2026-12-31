/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

// The site has no control for the theme now. A theme that a person saved before
// stays in the storage and still applies. See theme-script.astro.
const STORAGE_PREFIX = "app-theme:";

function readValue(key: string) {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${key}`);
  } catch {
    // Storage throws when the user blocks site data.
    return null;
  }
}

/**
 * Returns the stored values that the theme script applies to the root element.
 * Preview cards send them to previews from other origins, which cannot read the
 * site storage.
 */
export function getAppThemeRootValues() {
  return {
    mode: readValue("mode"),
    brand: readValue("brand"),
    radius: readValue("radius"),
    canvas: readValue("canvas"),
  };
}

/**
 * Calls the callback when a saved theme changes in another document of the
 * site.
 */
export function subscribeAppTheme(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (!event.key?.startsWith(STORAGE_PREFIX)) return;
    callback();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
