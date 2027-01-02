/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Callout } from "@ariakit/ui/components/callout.ariakit.react";
import {
  Nav,
  NavLink,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellMainIntro,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarHeader,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconClipboardList,
  IconClipboardListFilled,
  IconReceipt,
  IconReceiptFilled,
  IconRosetteDiscount,
  IconRosetteDiscountFilled,
  IconTag,
  IconTagFilled,
  IconUserSquareRounded,
  IconUserSquareRoundedFilled,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { EnvironmentId } from "../environments.ts";
import {
  environmentIds,
  environments,
  switchEnvironment,
} from "../environments.ts";

export type Section =
  | "accounts"
  | "purchases"
  | "prices"
  | "promotions"
  | "log";

/** What the middleware tells each page about the request. */
export type PageLocals = Pick<
  App.Locals,
  "staffEmail" | "environment" | "path"
>;

/**
 * The part of the locals that a page view reads. A view hydrates in the browser
 * with its props in the page, so it gets these fields and nothing else of the
 * request.
 */
export function getPageLocals({
  staffEmail,
  environment,
  path,
}: PageLocals): PageLocals {
  return { staffEmail, environment, path };
}

const sections = [
  {
    id: "accounts",
    label: "Accounts",
    path: "/",
    Icon: IconUserSquareRounded,
    CurrentIcon: IconUserSquareRoundedFilled,
  },
  {
    id: "purchases",
    label: "Purchases",
    path: "/purchases",
    Icon: IconReceipt,
    CurrentIcon: IconReceiptFilled,
  },
  {
    id: "prices",
    label: "Prices",
    path: "/prices",
    Icon: IconTag,
    CurrentIcon: IconTagFilled,
  },
  {
    id: "promotions",
    label: "Promotions",
    path: "/promotions",
    Icon: IconRosetteDiscount,
    CurrentIcon: IconRosetteDiscountFilled,
  },
  {
    id: "log",
    label: "Log",
    path: "/log",
    Icon: IconClipboardList,
    CurrentIcon: IconClipboardListFilled,
  },
] satisfies Array<{
  id: Section;
  label: string;
  path: string;
  Icon: TablerIcon;
  /** Marks the current section. */
  CurrentIcon: TablerIcon;
}>;

// Each environment has its own color in the switch and in the line at the top,
// so a glance tells which database a page changes.
const environmentClasses = {
  production: "ak-layer ak-layer-danger",
  preview: "ak-layer ak-layer-warning",
} satisfies Record<EnvironmentId, string>;

export interface AdminShellProps {
  locals: PageLocals;
  section: Section;
  /** The heading of the page, with its description and badges. */
  intro: ReactNode;
  children: ReactNode;
}

/** The frame of each page: the sections, the environments, and the page. */
export function AdminShell({
  locals,
  section,
  intro,
  children,
}: AdminShellProps) {
  const { environment, path, staffEmail } = locals;
  const base = environment.basePath;
  return (
    <>
      <div
        aria-hidden
        className={`h-1 ${environmentClasses[environment.id]}`}
      />
      <Shell>
        <ShellSidebar open $width="sm" landmark="nav" aria-label="Sections">
          <ShellSidebarHeader>
            <a href={`${base}/`} className="px-2 py-1 font-semibold">
              Ariakit <span className="ak-ink-60 font-normal">Admin</span>
            </a>
          </ShellSidebarHeader>
          <ShellSidebarBody>
            <Nav $cover>
              {sections.map((item) => (
                <NavLink
                  key={item.id}
                  href={`${base}${item.path}`}
                  // The current section, which can be another page of it, such
                  // as an account.
                  aria-current={item.id === section ? "true" : undefined}
                >
                  <NavSlot>
                    {item.id === section ? (
                      <item.CurrentIcon aria-hidden />
                    ) : (
                      <item.Icon aria-hidden stroke={1.5} />
                    )}
                  </NavSlot>
                  {item.label}
                </NavLink>
              ))}
            </Nav>
          </ShellSidebarBody>
        </ShellSidebar>
        <Shell>
          <ShellHeader>
            <ShellStart>
              <nav aria-label="Environment">
                <ButtonGroup $kind="segmented">
                  {environmentIds.map((id) => {
                    const target = environments[id];
                    return (
                      <Button
                        key={id}
                        $kind="segmented"
                        // The current environment, which links to the start of
                        // its section, not to this page.
                        aria-current={
                          id === environment.id ? "true" : undefined
                        }
                        render={
                          <a
                            href={switchEnvironment(path, environment, target)}
                          />
                        }
                      >
                        <span className="flex items-center gap-2">
                          <span
                            aria-hidden
                            className={`size-2 rounded-full ${environmentClasses[id]}`}
                          />
                          {target.label}
                        </span>
                      </Button>
                    );
                  })}
                </ButtonGroup>
              </nav>
            </ShellStart>
            <ShellEnd>
              <span className="ak-ink-70 hidden text-sm md:inline">
                {staffEmail}
              </span>
            </ShellEnd>
          </ShellHeader>
          <ShellMain $maxWidth="72rem">
            <ShellMainIntro>
              {/* Below 48rem the sidebar folds and this row takes its links.
                  The query reads the outer shell like the sidebar; a main
                  header would read main, which the sidebar narrows. */}
              <Nav
                aria-label="Sections"
                $layout="horizontal"
                className="@3xl/shell:hidden"
              >
                {sections.map((item) => (
                  <NavLink
                    key={item.id}
                    href={`${base}${item.path}`}
                    aria-current={item.id === section ? "true" : undefined}
                    text={item.label}
                  />
                ))}
              </Nav>
              {intro}
            </ShellMainIntro>
            <ShellMainBody>
              {environment.id === "preview" && (
                <Callout $layer="warning">
                  <p>
                    <strong>Preview.</strong> This database holds test data
                    only. preview.ariakit.com and the previews of pull requests
                    use it, and they can change it, the log included. So a
                    change here saves the label “Staff” in place of your
                    address.
                  </p>
                </Callout>
              )}
              {children}
            </ShellMainBody>
          </ShellMain>
        </Shell>
      </Shell>
    </>
  );
}
