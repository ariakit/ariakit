/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Nav, NavLink } from "@ariakit/ui/components/nav.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import { IconHexagon, IconLayoutSidebar } from "@tabler/icons-react";
import { cx } from "clava";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { useState } from "react";

const guides = [
  "Installation",
  "Project structure",
  "Configuration",
  "Routing",
];

/** A paragraph drawn as thin lines, so the eye stays on the layout. */
export function TextLines({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div aria-hidden className={cx("grid gap-3.5 py-1.5", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <div
          key={index}
          className="h-2 rounded-full bg-current opacity-12"
          style={{ width: index === lines - 1 ? "62%" : undefined }}
        />
      ))}
    </div>
  );
}

export interface ScaledProps {
  ref?: RefObject<HTMLDivElement | null>;
  /** The size that the children lay out at. */
  width: number;
  height: number;
  /** The size on screen of one pixel of the children. */
  scale?: number;
  /**
   * Without a `scale`, the width of the children that fills the room for the
   * window. CSS scales them, so the window has its size before it hydrates.
   */
  fullWidth?: number;
  className?: string;
  children?: ReactNode;
}

/**
 * A window with a page of its own size, drawn at a scale. The page keeps its
 * real layout, so its container queries and its measures are the ones of a
 * window this wide.
 */
export function Scaled({
  ref,
  width,
  height,
  scale,
  fullWidth = width,
  className,
  children,
}: ScaledProps) {
  const box: CSSProperties = scale
    ? { width: width * scale, height: height * scale }
    : {
        width: `${(width / fullWidth) * 100}%`,
        aspectRatio: `${width} / ${height}`,
        containerType: "inline-size",
      };
  // A shell takes the gutter and the sticky headers of the shells around it,
  // which are the ones of the site here, not of this window.
  const style: CSSProperties & Record<`--${string}`, string> = {
    width,
    height,
    // The tangent of the angle is the width on screen divided by the one of the
    // layout, which CSS can't divide in every browser.
    transform: `scale(${scale ?? `tan(atan2(100cqw, ${width}px))`})`,
    containerType: "size",
    "--shell-gutter": "initial",
    "--shell-below-a": "0px",
    "--shell-below-b": "0px",
  };
  return (
    <div
      ref={ref}
      className={cx("relative overflow-hidden", className)}
      style={box}
    >
      <div
        className="absolute top-0 left-0 origin-top-left text-sm"
        style={style}
      >
        {children}
      </div>
    </div>
  );
}

export interface ShellSpecimenProps {
  navigation?: boolean;
  onNavigationChange: (open: boolean) => void;
  contents?: boolean;
}

/** The App Shell example, with its text drawn as lines. */
export function ShellSpecimen({
  navigation = true,
  onNavigationChange,
  contents = false,
}: ShellSpecimenProps) {
  const [current, setCurrent] = useState(guides[0]);
  return (
    <Shell className="min-h-full!" $layer="canvas">
      <ShellHeader render={<div />}>
        <ShellStart>
          <Button
            aria-label="Toggle example sidebar"
            aria-expanded={navigation}
            onClick={() => onNavigationChange(!navigation)}
          >
            <ButtonSlot>
              <IconLayoutSidebar aria-hidden />
            </ButtonSlot>
          </Button>
          <span className="flex items-center gap-2 font-semibold">
            <IconHexagon aria-hidden stroke={1.5} className="size-5" />
            Acme Docs
          </span>
        </ShellStart>
      </ShellHeader>
      <ShellSidebar open={navigation}>
        <ShellSidebarBody>
          <Nav landmark={false} $cover bar={{ $offset: "halfway" }}>
            {guides.map((guide) => (
              <NavLink
                key={guide}
                render={<button type="button" />}
                aria-current={guide === current ? "page" : undefined}
                onClick={() => setCurrent(guide)}
              >
                {guide}
              </NavLink>
            ))}
          </Nav>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellMain render={<div />}>
        {/* The box of main goes on below the end sidebar, unlike its body. */}
        <ShellMainBody data-part="main">
          <div data-part="column" className="grid gap-6 pt-6">
            <p className="text-3xl font-semibold">{current}</p>
            {Array.from({ length: 4 }, (_, index) => (
              <TextLines key={index} lines={index % 2 ? 4 : 3} />
            ))}
          </div>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar open={contents} $side="end" $layer="transparent">
        <ShellSidebarBody>
          <TextLines lines={5} className="px-2 pt-3" />
        </ShellSidebarBody>
      </ShellSidebar>
    </Shell>
  );
}

/** Finds a part of the specimen in a stage. */
export function getPart(stage: HTMLElement, name: string) {
  return stage.querySelector<HTMLElement>(`[data-part="${name}"]`);
}
