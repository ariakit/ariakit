import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { Portal } from "./portal.tsx";

test("mounts in the live document when the placeholder belongs to a template", () => {
  const template = document.createElement("template");
  const node = { current: null as HTMLElement | null };
  const dispose = render(
    () => <Portal portalRef={node}>Content</Portal>,
    template.content,
  );
  onTestFinished(dispose);
  flush();
  expect(node.current?.parentElement).toBe(document.body);
  expect(node.current?.textContent).toBe("Content");
});

test("a second exit before the next frame advances focus only once", async () => {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(() => <Portal preserveTabOrder />, root);
  flush();
  const next = document.body.appendChild(document.createElement("button"));
  onTestFinished(() => {
    dispose();
    root.remove();
    next.remove();
  });

  // The portal has no tab stops between its traps, and the portal node
  // immediately follows the outer traps in the document.
  const inner = document.querySelector<HTMLElement>(
    ".__focus-trap-inner-before",
  )!;
  const outer = root.querySelector<HTMLElement>(".__focus-trap-outer-after")!;
  const exit = () =>
    new Promise<void>((resolve) => {
      outer.addEventListener("focusin", () => resolve(), { once: true });
      inner.focus();
    });
  await exit();
  await exit();
  await new Promise(requestAnimationFrame);
  expect(document.activeElement).toBe(next);
});
