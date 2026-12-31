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
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { FrameProps } from "@ariakit/ui/components/frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import {
  Shell,
  ShellCenter,
  ShellContent,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import { cx } from "clava";
import { ArrowLeft } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ACCOUNT_PATH } from "#app/lib/paths.ts";
import { getSitePath } from "#app/lib/plus-place.ts";
import {
  Pattern,
  PatternCell,
  PatternCells,
} from "#app/plus/ui/components/pattern.ariakit.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { PlusLogo } from "./logo.react.tsx";
import type { UseStickOptions } from "./stick.react.tsx";
import { mix, MOVE, moveEase, useStick } from "./stick.react.tsx";

/**
 * The page is a grid of modules with a dot in the middle of each one. A box
 * takes whole modules, so its edges run between the dots.
 */
const MODULE = 20;

/** The pixels of a number of modules, without the gutter after them. */
export function span(modules: number) {
  return modules * MODULE - 1;
}

function toModules(pixels: number, step = 1) {
  const size = MODULE * step;
  return Math.ceil((pixels + 1) / size) * size - 1;
}

export const HEADER = span(3);
/** The height of a box in the header. */
export const SMALL = span(2);
const SMALL_TOP = (HEADER - SMALL) / 2;
/** A box in the header is a pill, and all the other ones have its corners. */
const RADIUS = (SMALL + 1) / 2;

/** The whole modules of a small screen, two by two, as the pattern has them. */
const ROOM = `round(down, 100vw - 1rem + 1px, ${2 * MODULE}px) - 1px`;

/** The lines between the steps, and between the parts of a box. */
export const edgeProps = {
  $edgeWeight: "medium",
} as const satisfies FrameProps;

/** Only the step that the person does now has the brand color. */
const currentEdgeProps = {
  $edge: "brand",
  $edgeRaw: true,
  $edgeWeight: 100,
} as const satisfies FrameProps;

/** The current step, after it ended well. */
const successEdgeProps = {
  ...currentEdgeProps,
  $edge: "success",
} as const satisfies FrameProps;

/** The surface of each box. */
export const boxProps = {
  $layer: true,
  $lighten: true,
  $border: true,
  $borderType: "border",
} as const satisfies FrameProps;

/**
 * The size of the text on the thread and in the header. The padding makes one
 * line as tall as a box in the header, without the lines of the box.
 */
export const pillProps = {
  $size: "sm",
  $p: `calc((${SMALL - 2}px - 1lh) / 2)`,
  // The extra room of a round end would also push an icon away from its text.
  $balanceRoundEnds: false,
} as const satisfies ButtonProps;

/** A button that fills a box, which cuts off what is outside of it. */
export const fillProps = {
  $rounded: "none",
  $forceRounded: true,
  $focusOffset: "unset",
  className: "w-full -outline-offset-2",
} as const satisfies ButtonProps;

const move = (...properties: string[]) =>
  properties.map((name) => `${name} ${MOVE}ms ${moveEase}`).join(", ");

export interface PageShellProps {
  /** The page shows only after its script scrolled to the open step. */
  late?: boolean;
  /** A short text below the name. The page closes its place without it. */
  description?: ReactNode;
  /** The license in the middle of the header. */
  center?: ReactNode;
  /** The account at the end of the header. */
  end?: ReactNode;
  children: ReactNode;
}

/** The page of the checkout and of the account. */
export function PageShell({
  late,
  description,
  center,
  end,
  children,
}: PageShellProps) {
  const { mode, buying, result, membership } = useFlow();
  // The color of the page follows the license, also after the payment for it.
  // See license.css.
  const license = buying ?? (result ? membership?.license : null);
  // The text stays while its place closes.
  const [lastDescription, setLastDescription] = useState(description);
  if (description && description !== lastDescription) {
    setLastDescription(description);
  }
  return (
    <Pattern
      data-license={license}
      $layer="canvas"
      $kind="dots"
      $size={`${MODULE}px`}
      // The dots belong to the steps of a task, and the home has none.
      $opacity={mode === "home" ? 0 : 26}
      $fade="radial"
      $fadeAt="50% 24rem"
      $fadeSize="52rem 34rem"
      // The modules are in the main part of the shell. Around the shell, they
      // would keep the header from the edges of the screen.
      cells={<PatternCells className="contents!" />}
      // The boxes above the visible part change their size. The browser must
      // not scroll to make up for that, because the page scrolls by itself.
      className="w-full px-2 [overflow-anchor:none]"
    >
      <Shell $size="md" className="w-full">
        <Header center={center} end={end} />
        <ShellMain
          render={
            <PatternCells
              data-page
              data-late={late || undefined}
              render={<main />}
            />
          }
          // One gutter after the header, which takes whole modules too.
          className="relative mt-px flex! flex-col items-center pb-10"
        >
          <div
            className="flex w-full flex-none flex-col items-center overflow-clip motion-safe:transition-[height]"
            style={{
              height: span(description ? 9 : 7),
              transitionDuration: `${MOVE}ms`,
              transitionTimingFunction: moveEase,
            }}
          >
            <PatternCell $space={2}>
              <Heading className="py-2 text-[1.75rem]">
                <PlusLogo />
              </Heading>
            </PatternCell>
            <div
              inert={!description}
              className={cx(
                "mt-auto flex-none transition-opacity duration-300",
                !description && "opacity-0",
              )}
            >
              {lastDescription}
            </div>
          </div>
          {children}
        </ShellMain>
      </Shell>
    </Pattern>
  );
}

const BACK_KEY = "plus-page:back";

function readBackPath(signedIn: boolean) {
  const { origin } = window.location;
  const path = getSitePath(document.referrer, origin, signedIn);
  try {
    if (path) {
      sessionStorage.setItem(BACK_KEY, path);
    }
    return path ?? sessionStorage.getItem(BACK_KEY) ?? "/";
  } catch {
    // The browser blocks the storage.
    return path ?? "/";
  }
}

let backPath: string | null = null;

/**
 * The page of the site that a person came from, or the home page. The pages of
 * this shell are not places to go back to, so a reload of one of them must not
 * forget the page before them.
 */
function getBackPath(signedIn: boolean) {
  backPath ??= readBackPath(signedIn);
  // The visitor came from the page about Ariakit Plus, and signed in since. Its
  // address shows the account now.
  if (signedIn && backPath.split("?")[0] === ACCOUNT_PATH) return "/";
  return backPath;
}

/** The page before this one never changes. */
const subscribe = () => () => {};

/**
 * Whether the scripts of the page run. Before that, a form could go out without
 * its bot check, and a button would do nothing.
 */
function useIsReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

interface HeaderBoxProps {
  /** The browser moves it from the box of the same name. */
  name: "license" | "account";
  /** Its content does nothing before the scripts of the page. */
  inert?: boolean;
  className?: string;
  children: ReactNode;
}

/** A box that is in the header from the start. */
function HeaderBox({ name, inert, className, children }: HeaderBoxProps) {
  return (
    <Frame
      {...boxProps}
      $rounded={`${RADIUS}px`}
      $forceRounded
      $p="none"
      inert={inert}
      className={cx("min-w-0 overflow-clip", className)}
      style={{ height: SMALL, viewTransitionName: name }}
    >
      {children}
    </Frame>
  );
}

function Header({ center, end }: Pick<PageShellProps, "center" | "end">) {
  const seatRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const { page, user, previousUser, mode } = useFlow();
  // A person who wants to use another account is still signed in with this one.
  const signedIn = !!(user || previousUser);
  const path = useSyncExternalStore(
    subscribe,
    () => getBackPath(signedIn),
    () => page.sitePath ?? "/",
  );
  useStick(seatRef, ref, { distance: 24 });
  const isReady = useIsReady();
  return (
    <>
      {/* It scrolls with the page, and the header does not. */}
      <div ref={seatRef} aria-hidden className="absolute top-0" />
      <ShellHeader
        ref={ref}
        $layer="canvas"
        $border={false}
        $p={2}
        // The boxes that go to the header have the same width.
        $maxWidth="64rem"
        $gutter={2}
        // It goes to the edges of the screen.
        className="-mx-2"
        style={{ height: HEADER }}
      >
        <ShellContent>
          <ShellStart className="ps-2">
            <Button
              {...pillProps}
              $rounded="full"
              $forceRounded
              // The scripts of the site start again with a new document.
              render={<a href={path} data-astro-reload="" />}
            >
              <ButtonSlot>
                <ArrowLeft />
              </ButtonSlot>
              <ButtonLabel className="max-md:sr-only">Back to site</ButtonLabel>
            </Button>
          </ShellStart>
          {center && (
            <ShellCenter>
              <HeaderBox name="license" inert={!isReady}>
                {center}
              </HeaderBox>
            </ShellCenter>
          )}
          {end && (
            // A long address gives its room to the license.
            <ShellEnd $shrink>
              {/* On a small screen, there is room only for the avatar. */}
              <HeaderBox
                name="account"
                // Only in the home, it is a button and no link.
                inert={!isReady && mode === "home"}
                className="max-lg:w-9.75"
              >
                {end}
              </HeaderBox>
            </ShellEnd>
          )}
        </ShellContent>
        <Separator
          $line="solid"
          $my={0}
          $edgeWeight={12}
          className="absolute inset-x-0 bottom-0"
          style={{ opacity: "var(--scroll)" }}
        />
      </ShellHeader>
    </>
  );
}

export interface ThreadProps {
  /** The step above it is done, so its line is whole. */
  done: boolean;
  /** The step below it waits for something, such as a bank. */
  waiting?: boolean;
}

const lineProps = {
  $layer: "transparent",
  $border: true,
  ...edgeProps,
  $rounded: "none",
} as const satisfies FrameProps;

const lineClass = "absolute inset-y-0 left-0 w-0 border-y-0 border-e-0";

/** A whole line through a place without a box. */
function Line({ className }: { className?: string }) {
  return (
    // The lines above and below it cover the gutters.
    <div
      aria-hidden
      className={cx("absolute inset-y-0 left-[calc(50%-0.5px)]", className)}
    >
      <Frame {...lineProps} $borderType="border" className={lineClass} />
    </div>
  );
}

/** The line between two boxes. It has dashes until the step above is done. */
export function Thread({ done, waiting }: ThreadProps) {
  const whole = done && !waiting;
  return (
    // It also covers the gutters above and below it, so it meets the boxes.
    <div
      aria-hidden
      data-thread={whole ? "done" : "later"}
      className="relative w-px flex-none"
      style={{ height: span(4) }}
    >
      <div
        data-part="line"
        className="absolute -inset-y-px w-px overflow-clip transition-[clip-path] duration-200 [clip-path:inset(0)]"
      >
        {/* The dashes end where the whole line starts, because the page shines
            through both. */}
        <div
          className={cx(
            "absolute inset-0 transition-[clip-path] duration-500 ease-out",
            whole ? "[clip-path:inset(100%_0_0)]" : "[clip-path:inset(0)]",
          )}
        >
          <Frame
            {...lineProps}
            $borderType="dashed"
            className={cx(
              lineClass,
              waiting &&
                "-top-5 motion-safe:animate-[plus-page-flow_600ms_linear_infinite]",
            )}
          />
        </div>
        <Frame
          {...lineProps}
          $borderType="border"
          className={cx(
            lineClass,
            "origin-top transition-[scale] duration-500 ease-out",
            !whole && "scale-y-0",
          )}
        />
      </div>
    </div>
  );
}

export interface KnotProps {
  /** Fills the pill, for the step that the person does now. */
  current?: boolean;
  /** The current step ended well, such as a payment. */
  success?: boolean;
  /** The step comes later, so its pill has dashes like the line to it. */
  later?: boolean;
  /** Animates a new icon. */
  id?: string;
  /** The name of the step. */
  label: string;
  children: ReactNode;
}

/** The icon and the name of a step, where the thread meets its box. */
export function Knot({
  current,
  success,
  later,
  id,
  label,
  children,
}: KnotProps) {
  const surface = current
    ? ({ $layer: success ? "success" : "brand", $mix: false } as const)
    : ({
        ...boxProps,
        // The gaps make dashes look lighter than the line of the box.
        ...(later &&
          ({ $borderType: "dashed", $edgeWeight: "medium" } as const)),
        $lightnessOffset: false,
      } as const);
  return (
    <Badge
      $kind="solid"
      {...pillProps}
      {...surface}
      className="transition-colors duration-500"
    >
      <BadgeSlot
        key={id}
        aria-hidden
        className="motion-safe:animate-[plus-page-pop_320ms_var(--ease-overshoot)]"
      >
        {children}
      </BadgeSlot>
      <BadgeLabel>{label}</BadgeLabel>
    </Badge>
  );
}

/** Keeps a value true for the time of a move after it became false. */
function useLinger(value: boolean) {
  const [lingers, setLingers] = useState(value);
  if (value && !lingers) {
    setLingers(true);
  }
  useEffect(() => {
    if (value) return;
    const timer = setTimeout(() => setLingers(false), MOVE + 100);
    return () => clearTimeout(timer);
  }, [value]);
  return value || lingers;
}

interface BoxContentProps {
  id: string;
  hug: boolean;
  padded?: boolean;
  /** Leaves room for the icon on the line of the box. */
  room?: boolean;
  children: ReactNode;
}

/** The content of a box, and for a moment also the content before it. */
function useContents({ id, children, ...props }: BoxContentProps) {
  const latest = useRef({ id, children, ...props });
  const [leaving, setLeaving] = useState<BoxContentProps | null>(null);
  const [shownId, setShownId] = useState(id);
  // The first content comes with the box, so only the next ones fade in.
  const [changed, setChanged] = useState(false);
  if (shownId !== id) {
    setShownId(id);
    setChanged(true);
    // The content before this render, which the parent does not have anymore.
    // oxlint-disable-next-line react/refs
    setLeaving(latest.current);
  }
  useLayoutEffect(() => {
    latest.current = { id, children, ...props };
  });
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), 200);
    return () => clearTimeout(timer);
  }, [leaving]);
  return { leaving: leaving?.id === id ? null : leaving, changed };
}

export interface CardProps {
  /** The name of the box, for the scroll. */
  step: string;
  label?: string;
  /** Something that waits for the person. */
  current?: boolean;
  /** It has less room around its content, for what people need less often. */
  small?: boolean;
  children: ReactNode;
}

/**
 * A box of the home. It has no line, no icon, and no place in the header, so it
 * takes the size of its content.
 */
export function Card({ step, label, current, small, children }: CardProps) {
  const isReady = useIsReady();
  return (
    <PatternCell
      $px={0}
      $justify="stretch"
      $align="start"
      data-seat={step}
      data-step={step}
      className="w-full flex-none scroll-mt-20"
    >
      <Frame
        {...boxProps}
        {...(current && currentEdgeProps)}
        render={<section aria-label={label} />}
        inert={!isReady}
        $rounded={`${RADIUS}px`}
        // A disclosure around it has no corners of its own.
        $forceRounded
        $p="var(--box-p)"
        className={
          small ? "[--box-p:1.25rem]" : "[--box-p:1.5rem] sm:[--box-p:2rem]"
        }
      >
        {children}
      </Frame>
    </PatternCell>
  );
}

/**
 * The size of the content of a box, in modules, for the page that the server
 * sends. A wrong one only moves the boxes below it when the script starts.
 */
export interface BoxEstimate {
  /** The height on a phone, and on a wider screen. */
  heights: readonly [number, number];
}

export interface BoxDock extends UseStickOptions {
  /** The column of the header that it goes to. */
  align: "center" | "end";
  /** The width in the header. */
  width: string;
}

export interface BoxProps {
  /** The name of the step, for the scroll. */
  step?: string;
  label?: string;
  /** The width in pixels, or the width of the content. */
  width: number | "hug";
  /** The height in pixels. Without it, the height of the content. */
  height?: number;
  /** The size until the script reads the one of the content. */
  estimate?: BoxEstimate;
  /** Sends the box to the header when the page scrolls. */
  dock?: BoxDock | null;
  /** The icon of the step. */
  knot?: ReactNode;
  /** The step that the person does now. */
  current?: boolean;
  /** The current step ended well, such as a payment. */
  success?: boolean;
  /** The step comes after the current one. */
  later?: boolean;
  /** Only the icon shows, and the box waits in it. */
  closed?: boolean;
  /** Changes when the content does, so that the two cross. */
  contentId: string;
  /** Adds room around the content. */
  padded?: boolean;
  /** Its content is only links, which work before the scripts of the page. */
  linksOnly?: boolean;
  /** Goes over the lines of the box. */
  overlay?: ReactNode;
  children?: ReactNode;
}

const noDock: UseStickOptions = {};

/**
 * A box on the thread. It sits in a cell of the page and goes from one size to
 * another one when its content changes, and the page below it moves along.
 */
export function Box({
  step,
  label,
  width,
  height,
  estimate,
  dock,
  knot,
  current,
  success,
  later,
  closed,
  contentId,
  padded,
  linksOnly,
  overlay,
  children,
}: BoxProps) {
  const isReady = useIsReady();
  const rootRef = useRef<HTMLDivElement>(null);
  const seatRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const docked = useLinger(!!dock);
  const hug = width === "hug";
  const { leaving, changed } = useContents({
    id: contentId,
    hug,
    padded,
    room: !!knot,
    children,
  });
  const { align, width: dockWidth, ...stick } = dock ?? {};
  useStick(seatRef, layerRef, dock ? stick : noDock);

  // Reads the size of the content, which has the last width from the start, so
  // its text does not wrap again on the way.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    const page = root?.closest<HTMLElement>("[data-page]");
    if (!root) return;
    if (!page) return;
    root.dataset.content = contentId;
    const update = () => {
      const room = page.clientWidth;
      const border = 2;
      let nextWidth = closed ? SMALL : 0;
      let nextHeight = closed ? SMALL : height;
      if (!closed && hug && content) {
        content.style.minWidth = "";
        content.style.maxWidth = `${room - border}px`;
        nextWidth = Math.min(toModules(content.offsetWidth + border, 2), room);
        // It takes the rest of the last module too.
        content.style.minWidth = `${nextWidth - border}px`;
      }
      if (!closed && !hug) {
        nextWidth = Math.min(width, room);
        // A fixed height means that the content follows the box.
        if (height == null) {
          content?.style.setProperty("width", `${nextWidth - border}px`);
        }
      }
      if (nextHeight == null && content) {
        nextHeight = toModules(content.offsetHeight + border);
      }
      root.style.setProperty("--box-w", `${nextWidth}px`);
      root.style.setProperty("--box-h", `${nextHeight ?? SMALL}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(page);
    if (content) observer.observe(content);
    // The first size has no move, so the browser must know it before the next
    // ones get their transition.
    seatRef.current?.getBoundingClientRect();
    const frame = requestAnimationFrame(() => {
      root.dataset.ready = "";
    });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [closed, contentId, height, hug, width]);

  const placed = align === "end";
  // The script writes the size in the same place, and React leaves it alone,
  // because these never change.
  const [firstStyle] = useState(() => {
    const [small, wide] = estimate?.heights ?? [2, 2];
    const fixed = closed ? SMALL : height;
    const firstWidth = hug ? "max-content" : `min(${width}px, ${ROOM})`;
    return {
      "--box-w": closed || hug ? `${SMALL}px` : firstWidth,
      "--first-w": firstWidth,
      "--box-h": "var(--first-h)",
      "--first-small": `${fixed ?? span(small)}px`,
      "--first-wide": `${fixed ?? span(wide)}px`,
    };
  });
  const renderContent = (props: Omit<BoxContentProps, "id">, out: boolean) => (
    <Frame
      ref={out ? undefined : contentRef}
      inert={out || !(isReady || linksOnly)}
      data-part={out ? "leaving" : "content"}
      $rounded={`${RADIUS}px`}
      $forceRounded
      $p={props.padded ? "var(--box-p)" : "none"}
      className={cx(
        "absolute top-0 [--box-p:1.5rem] sm:[--box-p:2rem]",
        // The content of a box that shrinks shrinks with it.
        height != null && !out && !hug
          ? "inset-0"
          : placed
            ? "left-0"
            : "left-1/2 -translate-x-1/2",
        // Without the lines of the box. The script then sets the width itself.
        props.hug ? "w-max" : height == null && "w-[calc(var(--first-w)-2px)]",
        props.padded && props.room && "pt-11",
        out
          ? "opacity-0 transition-opacity duration-150"
          : changed &&
              "motion-safe:animate-[plus-page-in_260ms_120ms_ease-out_backwards]",
      )}
    >
      {props.children}
    </Frame>
  );

  return (
    <div
      ref={rootRef}
      className="plus-page-box contents motion-safe:data-ready:[transition:var(--box-move)]"
      style={
        {
          ...firstStyle,
          "--in": dock ? 1 : 0,
          "--open": closed ? 0 : 1,
          "--box-move": move("--box-w", "--box-h", "--in", "--open"),
        } as CSSProperties
      }
    >
      <div
        ref={seatRef}
        data-seat={step}
        // Below the header, with a part of the thread. The boxes above it are
        // in the header by then.
        className="group/seat relative flex-none scroll-mt-30"
        style={{ width: "var(--box-w)", height: "var(--box-h)" }}
      >
        <PatternCell
          $px={0}
          className={cx(
            "absolute inset-0",
            dock && "group-data-away/seat:hidden",
          )}
        />
        {/*
         * The box covers the line until it leaves for the end of the header.
         */}
        {placed && <Line className="hidden group-data-away/seat:block" />}
      </div>
      <div
        ref={layerRef}
        data-top={SMALL_TOP}
        data-step={step}
        className={cx(
          "pointer-events-none w-full max-w-5xl flex-none",
          docked ? "sticky" : "relative",
          // The header of the shell has the level 6. These go over it, and the
          // license is in front of the account that passes it.
          docked ? (align === "center" ? "z-8" : "z-7") : "z-1",
        )}
        style={
          {
            "--scroll": 0,
            "--p": "calc(var(--scroll) * var(--in))",
            top: docked ? SMALL_TOP : undefined,
            height: "var(--box-h)",
            // It lies over its seat.
            marginTop: "calc(var(--box-h) * -1 - 1px)",
          } as CSSProperties
        }
      >
        <div
          data-box={step}
          data-current={current || undefined}
          data-later={later || undefined}
          className="pointer-events-auto absolute"
          style={{
            left: placed ? mix("50%", "100%") : "50%",
            translate: placed ? `${mix("-50%", "-100%")} 0` : "-50% 0",
            width: dockWidth ? mix("var(--box-w)", dockWidth) : "var(--box-w)",
            height: mix("var(--box-h)", `${SMALL}px`),
          }}
        >
          <Frame
            {...boxProps}
            {...(current && (success ? successEdgeProps : currentEdgeProps))}
            render={label ? <section aria-label={label} /> : undefined}
            $rounded={`${RADIUS}px`}
            // The shell around it has square corners.
            $forceRounded
            $p="none"
            className="relative size-full overflow-clip transition-[border-color] duration-500"
            // A closed box is behind its icon, which has the same line.
            style={{
              opacity: "min(1, var(--open) * 9)",
              viewTransitionName:
                step === "license" || step === "account" ? step : undefined,
            }}
          >
            {leaving && (
              <div key={leaving.id} className="contents">
                {renderContent(leaving, true)}
              </div>
            )}
            <div key={contentId} className="contents">
              {renderContent({ hug, padded, room: !!knot, children }, false)}
            </div>
          </Frame>
          {knot && (
            <div
              data-knot={step}
              className="absolute left-1/2 -translate-1/2"
              // A closed box is as large as its icon.
              style={{ top: `calc(${SMALL / 2}px * (1 - var(--open)))` }}
            >
              {knot}
            </div>
          )}
          {overlay}
        </div>
      </div>
    </div>
  );
}
