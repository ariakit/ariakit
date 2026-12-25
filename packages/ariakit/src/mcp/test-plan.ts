import type { Project } from "../project.ts";
import type { Plan } from "../protocol.ts";

/** A made-up project with Vite, without `ariakit.json`. */
export function getTestProject(path: string): Project {
  return {
    path,
    framework: "vite",
    dependencies: {},
    devPackages: [],
    packageManager: "pnpm",
    hasYarn1: false,
    config: null,
    configText: null,
  };
}

/** A made-up plan of the first `add` in a project. */
export function getTestPlan(changes: Partial<Plan> = {}): Plan {
  return {
    project: "/projects/shop",
    items: [{ name: "ui/button", license: "MIT" }],
    from: null,
    to: "2026-12-15",
    latest: "2026-12-15",
    css: "src/index.css",
    folders: {
      components: "src/components/ui",
      styles: "src/components/ui",
      utils: "src/components/ui/utils",
      examples: "src/components",
    },
    write: [
      { path: "src/components/ui/button.tsx", text: "", before: null },
      { path: "src/components/ui/index.css", text: "", before: null },
      { path: "src/index.css", text: "", before: "" },
      { path: "ariakit.json", text: "", before: null },
    ],
    remove: [],
    kept: [],
    conflicts: [],
    needs: {
      react: ">=19",
      tailwindcss: ">=4.3.3",
      "@ariakit/react": "^0.4.45",
      clava: "^0.7.5",
    },
    packages: { missing: {}, tooOld: {} },
    install: null,
    notes: [],
    ...changes,
  };
}
