import { DEV } from "solid-js";
import { test } from "vitest";
import type { Bench } from "vitest";
import { reactRole } from "./role.react.tsx";
import { chained, getters, mergeOmit, solidRole } from "./role.solid.tsx";

if (process.env.NODE_ENV !== "production" || DEV) {
  throw new Error("Run the Role benchmarks with NODE_ENV=production");
}

const rows = Array.from({ length: 512 }, (_, index) => index);
const options = {
  time: 0,
  iterations: 200,
  warmupTime: 0,
  warmupIterations: 50,
};

type Mount = ReturnType<typeof reactRole>;
type Phase = "mount" | "update" | "cleanup";

function check(
  host: HTMLElement,
  version: number,
  wrapped: boolean,
  previous?: NodeListOf<HTMLButtonElement>,
) {
  const buttons = host.querySelectorAll("button");
  if (
    buttons.length !== rows.length ||
    host.childElementCount !== rows.length
  ) {
    throw new Error(`Incomplete commit at version ${version}`);
  }

  buttons.forEach((button, index) => {
    if (
      (previous && previous[index] !== button) ||
      button.type !== "button" ||
      button.dataset.index !== String(index) ||
      button.getAttribute("aria-pressed") !== String(version % 2 === 1) ||
      button.title !== (version % 2 ? "Selected" : "Select") ||
      button.textContent !== `Button ${index}.${version}` ||
      button.hasAttribute("pressed") ||
      button.hasAttribute("data-render") !== wrapped ||
      button.parentElement?.localName !== (wrapped ? "span" : "div")
    ) {
      throw new Error(
        `Unexpected button ${index} at version ${version}: ${button.outerHTML}`,
      );
    }
  });

  return buttons;
}

function measure(
  bench: Bench,
  name: string,
  mount: Mount,
  phase: Phase,
  wrapped: boolean,
) {
  let host: HTMLElement;
  let tree: ReturnType<Mount>;
  let version = 0;
  let buttons: NodeListOf<HTMLButtonElement> | undefined;

  const setup = () => {
    host = document.body.appendChild(document.createElement("div"));
    version = 0;
    buttons = undefined;
  };

  const render = () => {
    tree = mount(host, rows);
  };

  const cleanup = () => {
    tree.dispose();
  };

  const remove = () => {
    if (host.hasChildNodes()) {
      throw new Error("Unmount left nodes behind");
    }
    host.remove();
  };

  const verify = () => {
    buttons = check(host, version, wrapped, buttons);
  };

  const mountAndVerify = () => {
    setup();
    render();
    verify();
  };

  const dispose = () => {
    cleanup();
    remove();
  };

  // Only the last argument to bench() is timed. Reuse one tree for all updates.
  if (phase === "update") {
    const hooks = {
      async: false,
      beforeAll: mountAndVerify,
      afterEach: verify,
      afterAll: dispose,
    };

    return bench(name, hooks, () => tree.update(++version));
  }

  if (phase === "cleanup") {
    const hooks = {
      async: false,
      beforeEach: mountAndVerify,
      afterEach: remove,
    };

    return bench(name, hooks, cleanup);
  }

  const hooks = {
    async: false,
    beforeEach: setup,
    afterEach() {
      verify();
      dispose();
    },
  };

  return bench(name, hooks, render);
}

for (const phase of ["mount", "update", "cleanup"] as const) {
  for (const wrapped of [false, true]) {
    const label = wrapped ? "Role.button + render + wrapper" : "Role.button";
    test(`${label} / ${phase}`, async ({ bench }) => {
      await bench.compare(
        measure(bench, "React", reactRole(wrapped), phase, wrapped),
        measure(bench, "Solid", solidRole(wrapped), phase, wrapped),
        options,
      );
    });
  }
  test(`Solid props / ${phase}`, async ({ bench }) => {
    await bench.compare(
      measure(bench, "merge + omit", mergeOmit, phase, false),
      measure(bench, "chained", chained, phase, false),
      measure(bench, "getters", getters, phase, false),
      options,
    );
  });
}
