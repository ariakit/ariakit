/// <reference types="vite/client" />
/// <reference types="@vitest/browser-playwright" />
import "@fontsource-variable/geist";
import type { Page } from "playwright";
import { locators } from "vitest/browser";
import type { Locator } from "vitest/browser";

declare module "vitest" {
  interface TaskMeta {
    examples?: string[];
    strictMode?: boolean;
  }
}

declare module "vitest/browser" {
  interface LocatorSelectors {
    getByCss(selector: string): Locator;
  }

  interface BrowserCommands {
    loadProps(): Promise<object>;
    emulateMedia(media: Parameters<Page["emulateMedia"]>[0]): Promise<void>;
    resetEmulatedMedia(): Promise<void>;
    lowerCss(css: string): Promise<string>;
    routePhotos(): Promise<void>;
    unroutePhotos(): Promise<void>;
    wheel(deltaX: number, deltaY: number): Promise<void>;
  }
}

locators.extend({
  getByCss(selector) {
    return `css=${selector}`;
  },
});

const metadata = import.meta.glob<{ fullscreen?: boolean }>(
  "/app/src/**/preview.json",
  { import: "default" },
);

export async function createPreviewContainer(dir: string) {
  const [config] = await Promise.all([
    metadata[`${dir}/preview.json`]?.(),
    // Preload Geist as the served page does. A late font swap moves items
    // after an initially open popup has scrolled to its selection.
    document.fonts.load('16px "Geist Variable"'),
    dir.includes("/sandbox/")
      ? import("#app/styles/sandbox.css")
      : import("#app/styles/global.css"),
  ]);

  // Match preview-page.astro. Leave room below a short example for popups and
  // outside clicks. The inner div takes the place of the Astro island.
  const container = document.createElement("div");
  document.body.className = "flex";
  container.className = "@container size-full";
  if (!config?.fullscreen) {
    document.body.classList.add("flex-col", "min-h-[200vh]!");
    container.className +=
      " min-h-dvh px-8 pt-8 pb-[calc(--spacing(8)+var(--preview-scrollbar-height,0px))] flex items-center-safe justify-center-safe *:max-w-full";
  }
  const root = document.createElement("div");
  root.style.display = "inherit";
  container.append(root);
  return { container, root };
}
