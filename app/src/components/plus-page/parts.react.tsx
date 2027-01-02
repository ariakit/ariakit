/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { AvatarProps } from "@ariakit/ui/components/avatar.ariakit.react";
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { button } from "@ariakit/ui/styles/button";
import { IconArrowRight } from "@tabler/icons-react";
import { cx } from "clava";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { CrosshairBoxProps } from "#app/components/crosshair.react.tsx";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";

const subscribe = () => () => {};

/**
 * Whether the scripts of the page run. Before that, a form could go out without
 * its bot check, and a button would do nothing.
 */
export function useIsReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

/**
 * The time zone of the person, or `null` in the first render, because the
 * server does not know it. Show only the day then, since browsers do not all
 * write a time as the server does.
 */
export function useTimeZone() {
  return useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
}

/** Writes a day in the time zone of the person. */
export function useDateFormat(options: Intl.DateTimeFormatOptions) {
  const timeZone = useTimeZone() ?? "UTC";
  return new Intl.DateTimeFormat("en-US", { timeZone, ...options });
}

interface UseFirstFocusOptions {
  /** @default true */
  enabled?: boolean;
  /**
   * The field is not the only way to go on, and a phone would open its keyboard
   * over the other ones.
   */
  skipTouch?: boolean;
}

/**
 * Returns a ref for the element that a person came for, such as a field, which
 * takes the focus when it is there. Before the scripts of the page run, the
 * element is inert and could not take it.
 */
export function useFirstFocus<T extends HTMLElement>({
  enabled = true,
  skipTouch,
}: UseFirstFocusOptions = {}) {
  const ref = useRef<T>(null);
  const isReady = useIsReady();
  useEffect(() => {
    if (!isReady) return;
    if (!enabled) return;
    if (skipTouch && !matchMedia("(pointer: fine)").matches) return;
    // The page decides itself where it scrolls.
    ref.current?.focus({ preventScroll: true });
  }, [isReady, enabled, skipTouch]);
  return ref;
}

/**
 * A link to another address of these pages. The client router would load each
 * one that the pointer is over, but the server makes them for each person, and
 * the browser must not keep them.
 */
export function PageLink(props: ComponentProps<"a">) {
  return <a data-astro-prefetch="false" {...props} />;
}

/** Whether a click on a link opens a new tab or a new window by itself. */
export function opensElsewhere({ metaKey, ctrlKey, shiftKey }: MouseEvent) {
  return metaKey || ctrlKey || shiftKey;
}

export interface PageButtonProps extends ButtonProps {
  href: string;
  /** The button leads to the next step or to another page. */
  arrow?: boolean;
  children: ReactNode;
}

/** A button that goes to another address of these pages. */
export function PageButton({
  href,
  arrow,
  children,
  ...props
}: PageButtonProps) {
  return (
    <Button<typeof button>
      // The push is for the surface of the page. It would make a color pale.
      $lightnessPush={!props.$layer}
      render={<PageLink href={href} />}
      {...props}
    >
      <ButtonLabel>{children}</ButtonLabel>
      {arrow && (
        <ButtonSlot>
          <IconArrowRight aria-hidden />
        </ButtonSlot>
      )}
    </Button>
  );
}

/** The room around the content of a box. */
export const padClass = "p-8 max-sm:p-5";

/** A part of the page. Two boxes with a gap of one line share the line. */
export function Box({ className, ...props }: CrosshairBoxProps) {
  return (
    <CrosshairBox
      {...props}
      className={cx(
        // The crosshairs of a box stay in it, so the ones of an active box are
        // above the ones of all boxes around it.
        "isolate flex flex-col",
        props.active && "z-1",
        className,
      )}
    />
  );
}

export interface TitleProps {
  children: ReactNode;
  /** The line below the title. */
  lead?: ReactNode;
  /** What is at the end of the row. */
  end?: ReactNode;
  center?: boolean;
  /** It took the place of what had the focus. */
  takesFocus?: boolean;
}

/** The title of a page. */
export function Title({ children, lead, end, center, takesFocus }: TitleProps) {
  const ref = useFirstFocus<HTMLHeadingElement>({ enabled: !!takesFocus });
  return (
    <div
      className={cx(
        "flex flex-wrap items-end gap-x-10 gap-y-5",
        center ? "justify-center text-center" : "justify-between",
      )}
    >
      <div className="grid min-w-0 gap-2">
        <Heading
          ref={ref}
          tabIndex={takesFocus ? -1 : undefined}
          render={<h1 />}
          className="text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.15]! tracking-[-0.04em]! text-balance outline-none wrap-anywhere"
        >
          {children}
        </Heading>
        {lead && (
          <Text
            $ink={70}
            render={<p />}
            className="text-lg text-pretty wrap-anywhere"
          >
            {lead}
          </Text>
        )}
      </div>
      {end}
    </div>
  );
}

export interface StepHeadingProps extends ComponentProps<"h2"> {
  /** The step has no title above it, so this is the one of the page. */
  isTitle?: boolean;
}

/** The title of a step, or of a part of the page. */
export function StepHeading({ isTitle, ...props }: StepHeadingProps) {
  const Element = isTitle ? "h1" : "h2";
  return (
    <Element className="text-xl font-medium tracking-[-0.025em]" {...props} />
  );
}

export interface StepBodyProps extends ComponentProps<"div"> {
  /**
   * Starts at the top of the box, for content that gets most of its height
   * later. In the middle, it would move up at that moment.
   */
  fromTop?: boolean;
}

/**
 * The content of a step, in the middle of its box in both directions. Content
 * that is taller than the box starts at its top.
 */
export function StepBody({ fromTop, className, ...props }: StepBodyProps) {
  return (
    <div
      className={cx(
        "@container/step grid min-w-0 flex-1 grid-cols-1 justify-items-center",
        fromTop ? "content-start" : "content-center-safe",
        padClass,
      )}
    >
      <div className={cx("grid w-full grid-cols-1", className)} {...props} />
    </div>
  );
}

// Dashes are for what is not there yet.
const personProps = {
  you: { $layer: "brand", $mix: false },
  member: {},
  invited: {
    $layer: "transparent",
    $border: true,
    $borderType: "dashed",
    $edgeWeight: 60,
  },
  expired: {
    $layer: "transparent",
    $border: true,
    $borderType: "dashed",
    $edgeWeight: 30,
  },
} as const satisfies Record<string, AvatarProps>;

export interface PersonAvatarProps extends AvatarProps {
  email: string;
  kind?: keyof typeof personProps;
}

/** The first letter of a person. An account has no name and no photo. */
export function PersonAvatar({
  email,
  kind = "you",
  ...props
}: PersonAvatarProps) {
  return (
    <Avatar {...personProps[kind]} {...props}>
      {email[0]?.toUpperCase()}
    </Avatar>
  );
}
