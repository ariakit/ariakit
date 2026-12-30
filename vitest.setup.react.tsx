import { Fragment, StrictMode, Suspense } from "react";
import type { ComponentType } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { setupFrameworkTests } from "./vitest.setup.framework.ts";

const entries = import.meta.glob<ComponentType>("/app/src/**/index.react.tsx", {
  import: "default",
});

setupFrameworkTests(
  "react",
  entries,
  ({ Preview, root, props, strictMode }) => {
    const Wrapper = strictMode ? StrictMode : Fragment;
    const app = createRoot(root);
    flushSync(() => {
      app.render(
        <Wrapper>
          <Suspense fallback={null}>
            <Preview {...props} />
          </Suspense>
        </Wrapper>,
      );
    });
    return () => app.unmount();
  },
);
