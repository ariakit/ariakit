/** @jsxImportSource @solidjs/web */
import { render } from "@solidjs/web";
import { Loading } from "solid-js";
import type { Component } from "solid-js";
import { setupFrameworkTests } from "./vitest.setup.framework.ts";

const entries = import.meta.glob<Component>("/app/src/**/index.solid.tsx", {
  import: "default",
});

setupFrameworkTests("solid", entries, ({ Preview, root, props }) => {
  return render(
    () => (
      <Loading>
        <Preview {...props} />
      </Loading>
    ),
    root,
  );
});
