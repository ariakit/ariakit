/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";

export const integrations = [
  { name: "Calendar", text: "Show due dates next to your meetings." },
  { name: "Chat", text: "Post a message when a task changes." },
  { name: "Storage", text: "Attach files without leaving the board." },
  { name: "Email", text: "Turn a message into a task." },
  { name: "Analytics", text: "Count tasks closed each week." },
  { name: "Billing", text: "Link invoices to the work they pay for." },
];

export const chips = [
  "Design",
  "Engineering",
  "Marketing",
  "Sales",
  "Support",
  "Finance",
  "Legal",
  "People",
];

export interface IntegrationCardProps {
  name: string;
  text: string;
}

/** A card of the Scrolling Card Row example. */
export function IntegrationCard({ name, text }: IntegrationCardProps) {
  return (
    <Frame
      $layer
      $border
      $rounded="xl"
      $p={4}
      className="grid h-full w-52 content-between gap-3"
    >
      <div className="grid gap-1">
        <p className="font-medium">{name}</p>
        <p className="ak-ink-80 text-sm">{text}</p>
      </div>
      <Button $layer $border className="justify-self-start">
        Connect
      </Button>
    </Frame>
  );
}

/** Finds the part of a carousel that scrolls, in a stage. */
export function getScroller(stage: HTMLElement) {
  return stage.querySelector<HTMLElement>(".ui-carousel-scroller");
}

/** The space at each end that the fade and the button can cover. */
export function getCover(scroller: HTMLElement) {
  const style = getComputedStyle(scroller);
  return {
    start: Number.parseFloat(style.scrollPaddingInlineStart) || 0,
    end: Number.parseFloat(style.scrollPaddingInlineEnd) || 0,
  };
}

/**
 * Whether a row can show its buttons. A touch screen, or a browser without
 * scroll-driven animations, leaves them out, and then they take no space.
 */
export function hasButtons(scroller: HTMLElement) {
  const style = getComputedStyle(scroller);
  const space = style.getPropertyValue("--carousel-button-space");
  return Number.parseFloat(space) > 0;
}

export type Step = "item" | "view";

/**
 * Finds how far the next press of the end button scrolls a row. It follows
 * getRowTarget in the Carousel component, which doesn't export it.
 */
export function getNextTravel(scroller: HTMLElement, step: Step) {
  const cover = getCover(scroller);
  const offset = scroller.scrollLeft;
  const max = scroller.scrollWidth - scroller.clientWidth;
  const origin = scroller.getBoundingClientRect().left;
  const starts = Array.from(scroller.children, (child) => {
    return child.getBoundingClientRect().left - origin + offset - cover.start;
  });
  const visible = scroller.clientWidth - cover.start - cover.end;
  const target =
    step === "item"
      ? (starts.find((start) => start >= offset + Math.max(1, cover.start)) ??
        max)
      : offset + Math.max(visible, scroller.clientWidth / 2);
  const end = max - target < cover.end ? max : target;
  const travel = end - offset;
  // The carousel counts the last 2px of the scroll as its end.
  return travel > 2 ? travel : 0;
}
