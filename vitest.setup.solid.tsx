/** @jsxImportSource solid-js */
import { Suspense } from "solid-js";
import type { Component } from "solid-js";
import { render } from "solid-js/web";
import { setupFrameworkTests } from "./vitest.setup.framework.ts";

const entries = import.meta.glob<Component>("/app/src/**/index.solid.tsx", {
  import: "default",
});

setupFrameworkTests("solid", entries, ({ Preview, root, props }) => {
  return render(
    () => (
      <Suspense>
        <Preview {...props} />
      </Suspense>
    ),
    root,
  );
});
