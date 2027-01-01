import { beforeEach, expect } from "vitest";
import failOnConsole from "vitest-fail-on-console";
import { commands, page, userEvent } from "vitest/browser";
import { createPreviewContainer } from "./app/src/test-utils/browser/setup.ts";

failOnConsole({
  silenceMessage(message: string, method: string) {
    const { testPath: file, currentTestName } = expect.getState();
    // The virtual list measures rows and resizes its scrollport in a resize
    // callback. Vitest forwards the browser's deferred delivery notification
    // as a console error.
    const resizesScrollport = file?.includes("/combobox-select-renderer/");
    // In React 18, a resize callback can flush the effects of a new nested
    // renderer. That renderer then observes the scrollport too late for the
    // current delivery, but it ignores its first notification anyway.
    const observesScrollport =
      file?.includes("/combobox-renderer-perf/") &&
      currentTestName?.includes("grouped");
    if (method === "error" && (resizesScrollport || observesScrollport)) {
      return message.startsWith(
        "Error: ResizeObserver loop completed with undelivered notifications.",
      );
    }
    // This sandbox covers the deprecated tooltip label mode.
    return (
      method === "warn" &&
      !!file?.includes("/aria-labelledby-aria-label/") &&
      message.startsWith(
        "The `type` option on the tooltip store is deprecated.",
      )
    );
  },
});

declare const __ARIAKIT_CI_PHOTO_DIRS__: string[] | null | undefined;
declare const __ARIAKIT_CI_SERVER_PROP_DIRS__: string[] | null | undefined;

const ciPhotoDirs =
  typeof __ARIAKIT_CI_PHOTO_DIRS__ !== "undefined" && __ARIAKIT_CI_PHOTO_DIRS__
    ? new Set(__ARIAKIT_CI_PHOTO_DIRS__)
    : undefined;
const ciServerPropDirs =
  typeof __ARIAKIT_CI_SERVER_PROP_DIRS__ !== "undefined" &&
  __ARIAKIT_CI_SERVER_PROP_DIRS__
    ? new Set(__ARIAKIT_CI_SERVER_PROP_DIRS__)
    : undefined;

interface MountOptions<T> {
  Preview: T;
  root: HTMLElement;
  props: object;
  strictMode: boolean;
}

const viewport = { width: innerWidth, height: innerHeight };
const url = location.href;

// A test file gets its own document, but its tests share the same page.
async function resetPage() {
  document.documentElement.removeAttribute("dir");
  document.documentElement.removeAttribute("style");
  document.body.removeAttribute("style");
  window.scrollTo(0, 0);
  if (innerWidth !== viewport.width || innerHeight !== viewport.height) {
    await page.viewport(viewport.width, viewport.height);
  }
  await commands.resetEmulatedMedia();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
}

export function setupFrameworkTests<T>(
  framework: "react" | "solid",
  entries: Record<string, () => Promise<T>>,
  mount: (options: MountOptions<T>) => () => void,
) {
  beforeEach(async ({ task, onTestFailed, onTestFinished }) => {
    const file = task.file?.name;
    // Framework-specific .tsx tests check the module exports directly.
    if (!file?.endsWith(".ts")) return;
    const dir = `/${file.slice(0, file.lastIndexOf("/"))}`;
    const load = entries[`${dir}/index.${framework}.tsx`];
    if (!load) throw new Error(`Missing ${framework} preview in ${dir}`);

    const titles = task.meta.examples ?? [];
    const current = new URL(url);
    for (const title of titles) {
      current.searchParams.append("example", title);
    }
    // WebKit limits history writes. Set the next selection once and keep the
    // URL when consecutive tests use the same examples.
    if (location.href !== current.href) {
      history.replaceState(null, "", current);
    }
    onTestFinished(resetPage);
    // A failed assertion in a drag may leave the mouse button down.
    onTestFailed(() => userEvent.pointer("[/MouseLeft]"));

    // The photos of an example come from another server.
    if (!ciPhotoDirs || ciPhotoDirs.has(dir)) {
      await commands.routePhotos();
    }

    // A server module can use Node APIs, so only its result crosses into the
    // browser.
    const [props, { root, container }] = await Promise.all([
      !ciServerPropDirs || ciServerPropDirs.has(dir)
        ? commands.loadProps()
        : Promise.resolve({}),
      createPreviewContainer(dir),
    ]);
    const Preview = await load();
    document.body.append(container);
    onTestFinished(() => container.remove());
    const unmount = mount({
      Preview,
      root,
      props,
      strictMode: task.meta.strictMode ?? true,
    });
    onTestFinished(unmount);

    await document.fonts.ready;
    for (const name of titles) {
      await expect.element(page.getByRole("article", { name })).toHaveLength(1);
    }
  });
}
