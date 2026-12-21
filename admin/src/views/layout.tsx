/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { raw } from "hono/html";
import type { PropsWithChildren } from "hono/jsx";
import type { Environment, EnvironmentId } from "../environments.ts";
import {
  environmentIds,
  environments,
  switchEnvironment,
} from "../environments.ts";
import { cx } from "./ui.tsx";
import css from "../styles.css?inline";

export type Section = "accounts" | "purchases" | "log";

export interface LayoutProps {
  title: string;
  section: Section;
  environment: Environment;
  /** The path of this page, so the switch can open the same page. */
  path: string;
  staffEmail: string;
}

const sections: Array<{ id: Section; label: string; path: string }> = [
  { id: "accounts", label: "Accounts", path: "/" },
  { id: "purchases", label: "Purchases", path: "/purchases" },
  { id: "log", label: "Log", path: "/log" },
];

// Each environment has its own color in the switch and in the line at the top,
// so a glance tells which database a page changes.
const environmentColors: Record<EnvironmentId, { dot: string; line: string }> =
  {
    production: {
      dot: "ak-layer ak-layer-danger",
      line: "ak-layer ak-layer-danger",
    },
    preview: {
      dot: "ak-layer ak-layer-warning",
      line: "ak-layer ak-layer-warning",
    },
  };

function EnvironmentSwitch({
  environment,
  path,
}: Pick<LayoutProps, "environment" | "path">) {
  return (
    <nav aria-label="Environment">
      <ul class="ak-layer ak-layer-darken-3 ak-frame ak-frame-field/1 flex gap-1 text-sm">
        {environmentIds.map((id) => {
          const target = environments[id];
          const current = id === environment.id;
          return (
            <li>
              <a
                href={switchEnvironment(path, environment, target)}
                aria-current={current ? "page" : undefined}
                class={cx(
                  "ak-frame ak-frame-field/0 flex h-7 items-center gap-2 px-2.5 font-medium",
                  current
                    ? "ak-layer ak-layer-lighten-8 ak-frame-bordering"
                    : "ak-ink-70 hover:ak-ink-100",
                  "focus-visible:ak-outline focus-visible:ak-outline-primary focus-visible:outline-2",
                )}
              >
                <span
                  aria-hidden="true"
                  class={cx("size-2 rounded-full", environmentColors[id].dot)}
                />
                {target.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Layout({
  title,
  section,
  environment,
  path,
  staffEmail,
  children,
}: PropsWithChildren<LayoutProps>) {
  const base = environment.basePath;
  return (
    <>
      {raw("<!doctype html>")}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="robots" content="noindex" />
          <title>{`${title} · ${environment.label} · Ariakit Admin`}</title>
          <style>{raw(css)}</style>
        </head>
        <body class="ak-layer ak-layer-canvas min-h-dvh font-sans antialiased">
          <div
            aria-hidden="true"
            class={cx("h-1", environmentColors[environment.id].line)}
          />
          <header class="border-b border-(--ak-edge)">
            <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-3">
              <a
                href={`${base}/`}
                class="flex items-center gap-2 font-semibold tracking-tight"
              >
                Ariakit <span class="ak-ink-50 font-normal">Admin</span>
              </a>
              <nav aria-label="Sections" class="flex gap-1 text-sm">
                {sections.map((item) => (
                  <a
                    href={`${base}${item.path}`}
                    aria-current={item.id === section ? "page" : undefined}
                    class={cx(
                      "ak-frame ak-frame-field/0 px-2.5 py-1.5 font-medium",
                      item.id === section
                        ? "ak-layer ak-layer-4"
                        : "ak-ink-70 hover:ak-ink-100",
                    )}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
              <div class="ml-auto flex items-center gap-4">
                <EnvironmentSwitch environment={environment} path={path} />
                <span class="ak-ink-60 hidden text-sm md:inline">
                  {staffEmail}
                </span>
              </div>
            </div>
          </header>
          <main class="mx-auto grid max-w-6xl gap-6 px-6 py-8">
            {environment.id === "preview" && (
              <p class="ak-layer ak-layer-warning ak-layer-mix-15 ak-frame ak-frame-field/2 px-3 text-sm">
                <span class="ak-text ak-text-warning ak-text-25 font-semibold">
                  Preview.
                </span>{" "}
                This database holds test people only. It serves
                preview.ariakit.com and the previews of pull requests.
              </p>
            )}
            {children}
          </main>
        </body>
      </html>
    </>
  );
}
