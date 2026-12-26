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
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { ScrollerThumb } from "@ariakit/ui/react-utils/scroller-thumb.react";
import {
  scroller,
  scrollerContent,
  scrollerFrame,
} from "@ariakit/ui/styles/scroller";
import { isObject } from "@ariakit/utils";
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import type { NamesAnswer } from "ariakit/protocol";
import { cx } from "clava";
import { CodeXmlIcon, SquareTerminalIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import type { CopyPromptFeedback } from "#app/components/copy-prompt-button.react.tsx";
import { CopyPromptButton } from "#app/components/copy-prompt-button.react.tsx";
import { playCopyPromptMotion } from "#app/components/copy-prompt-motion.ts";
import { McpArt } from "#app/components/mcp-art.react.tsx";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import { PlusOffer } from "#app/components/plus-offer.react.tsx";
import { getCliCommand } from "#app/lib/cli.ts";
import {
  CHECKOUT_PATH,
  INSTALL_PATH,
  SIGN_IN_PATH,
  withNext,
} from "#app/lib/paths.ts";
import type { PlusAccess } from "#app/lib/plus-access.ts";
import { isPlusAccessAnswer, PLUS_ACCESS_PATH } from "#app/lib/plus-access.ts";
import type { PlusCodeError } from "#app/lib/plus-code.server.ts";
import type { PreviewCode } from "#app/lib/preview-code.ts";
import {
  CodeBlock,
  CodeBlockCode,
  CodeBlockSkeleton,
} from "#app/plus/ui/components/code-block.ariakit.react.tsx";

// The cards of a page share what they loaded, and it loads once for the whole
// visit, as the client router keeps this module.
const queryClient = new QueryClient();

// What the panel loads changes only with a deploy or a release, so it never
// goes stale. A failed request doesn't try again on its own, such as when the
// window takes the focus, which would take the focus from the button that tries
// again.
const loadOnce = {
  staleTime: Infinity,
  gcTime: Infinity,
  retry: false,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
} as const;

const plusCodeTexts: Record<PlusCodeError, string> = {
  signedOut: "This code comes with Ariakit Plus.",
  plus: "This code comes with Ariakit Plus.",
  unsaved: "This code shows here after the next release.",
};

function isPlusCodeError(value: unknown): value is PlusCodeError {
  return typeof value === "string" && Object.hasOwn(plusCodeTexts, value);
}

/** The server has a reason not to send the code, so nothing failed. */
class PlusCodeRefusal extends Error {
  reason: PlusCodeError;

  constructor(reason: PlusCodeError) {
    super(plusCodeTexts[reason]);
    this.reason = reason;
  }
}

/** Reads the reason from the answer of the route for Ariakit Plus. */
async function readRefusal(response: Response) {
  try {
    const body: unknown = await response.json();
    const error = isObject(body) && body.error;
    return isPlusCodeError(error) ? new PlusCodeRefusal(error) : null;
  } catch {
    return null;
  }
}

async function fetchCode(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    const refusal = await readRefusal(response);
    if (refusal) throw refusal;
    throw new Error(`Couldn't load ${url}: ${response.status}`);
  }
  const html = await response.text();
  // The lines are text nodes and spans between line breaks, so their text is
  // the code to copy.
  const template = document.createElement("template");
  template.innerHTML = html;
  const text = template.content.textContent ?? "";
  return { html, text };
}

function codeQuery(url: string) {
  return queryOptions({
    ...loadOnce,
    queryKey: ["preview-code", url],
    queryFn: () => fetchCode(url),
  });
}

async function fetchCliNames() {
  const response = await fetch("/api/cli/v1/names");
  if (!response.ok) {
    throw new Error(`Couldn't load the names of the CLI: ${response.status}`);
  }
  const answer: NamesAnswer = await response.json();
  return answer.names;
}

// The names that the last release has. All cards share one request for them.
const cliNamesQuery = queryOptions({
  ...loadOnce,
  queryKey: ["cli-names"],
  queryFn: fetchCliNames,
});

async function fetchPlusAccess() {
  const response = await fetch(PLUS_ACCESS_PATH);
  const answer: unknown = response.ok ? await response.json() : null;
  if (!isPlusAccessAnswer(answer)) {
    throw new Error(`Couldn't load the access: ${response.status}`);
  }
  return answer.access;
}

// Unlike what the others load, it can change during a visit, such as after a
// purchase in another tab.
const plusAccessQuery = queryOptions({
  queryKey: ["plus-access"],
  queryFn: fetchPlusAccess,
  staleTime: 60 * 1000,
  gcTime: Infinity,
  retry: false,
});

// A person who comes back to the browser tab can have Ariakit Plus since the
// last answer. A closed card needs the new answer too, because its next press
// only copies the prompt for a person who can use it.
focusManager.subscribe((focused) => {
  if (!focused) return;
  if (!isLocked(queryClient.getQueryData(plusAccessQuery.queryKey))) return;
  void queryClient.prefetchQuery({ ...plusAccessQuery, staleTime: 0 });
});

/**
 * Whether a person can't use what needs Ariakit Plus. Without an answer, they
 * most likely can, because the MCP server and the code route check it again.
 */
function isLocked(access?: PlusAccess) {
  return access === "none" || access === "signedOut";
}

// How long a panel waits for its answers before it opens, in milliseconds.
const ANSWERS_WAIT = 2000;

export interface PreparePreviewCardPanelParams {
  code: PreviewCode;
  cliName?: string;
}

/**
 * Loads what a panel shows, such as when the pointer moves over a button that
 * opens it. After a failed request, it asks again. Resolves once it has the
 * answers that decide if the person can use the prompt: their access, and the
 * names of the last release. A slow answer doesn't hold the panel, which
 * changes when the answer comes.
 */
export async function preparePreviewCardPanel({
  code,
  cliName,
}: PreparePreviewCardPanelParams) {
  void queryClient.prefetchQuery(codeQuery(code.url));
  const answers = Promise.all([
    queryClient.prefetchQuery(plusAccessQuery),
    cliName && queryClient.prefetchQuery(cliNamesQuery),
  ]);
  const wait = new Promise((resolve) => setTimeout(resolve, ANSWERS_WAIT));
  await Promise.race([answers, wait]);
}

/**
 * Whether the last release has an example. Until the names load, and when they
 * don't, it most likely does. A site without a saved release, such as a
 * development server, has no names.
 */
function isReleased(names: NamesAnswer["names"] = {}, cliName: string) {
  if (!Object.keys(names).length) return true;
  return Object.hasOwn(names, cliName);
}

/**
 * Whether the agent of the person can read the example, as far as the page
 * knows.
 */
export function hasPrompt(cliName: string) {
  const access = queryClient.getQueryData(plusAccessQuery.queryKey);
  if (isLocked(access)) return false;
  return isReleased(queryClient.getQueryData(cliNamesQuery.queryKey), cliName);
}

type HeadingLevel = 3 | 4;

interface HeadingProps {
  level: HeadingLevel;
  id?: string;
  className?: string;
  children: ReactNode;
}

function Heading({ level, ...props }: HeadingProps) {
  return level === 3 ? <h3 {...props} /> : <h4 {...props} />;
}

interface DescriptionProps {
  className?: string;
  children: ReactNode;
}

function Description({ className, children }: DescriptionProps) {
  return (
    <Text
      $ink={65}
      render={<p />}
      className={cx("text-[0.8125rem]/[1.5] text-pretty", className)}
    >
      {children}
    </Text>
  );
}

// The panel has square parts from edge to edge. Each part is a frame with
// corners that don't show, which gives the blocks in it their corners.
const partProps = { $p: 4, $rounded: "xl", $forceRounded: true } as const;

// The MCP part is one surface above the other parts.
const raisedProps = { ...partProps, $layer: true, $lighten: 0.6 } as const;

// The picture shows through these buttons. An inset edge keeps them as tall as
// the button beside them.
const outlineProps = {
  $border: true,
  $borderType: "inset",
  $edgeWeight: 20,
} as const;

function getMcpDescription(released: boolean, locked: boolean) {
  if (!released) {
    return "Your agent and the command line get this example with the next release.";
  }
  if (locked) {
    return "Your agent finds the right example and adapts it to your app.";
  }
  return "Your agent reads this example and adapts it to your app.";
}

interface McpHeaderProps {
  /** Whether an agent can read the example. */
  released: boolean;
  /** Whether the person needs Ariakit Plus first. */
  locked: boolean;
  headingLevel: HeadingLevel;
}

/** What the MCP server does, above the row with its buttons. */
function McpHeader({ released, locked, headingLevel }: McpHeaderProps) {
  return (
    <div
      className={cx(
        "relative isolate @3xl/panel:static",
        !released &&
          "@max-3xl/panel:border-b @max-3xl/panel:border-(--ak-edge)",
      )}
    >
      {/* It goes on behind the row, up to the line under it, so its piece in the
          row is in the same place. */}
      <McpArt
        className={cx(
          "inset-x-0 top-0 -z-1 @3xl/panel:bottom-0",
          released ? "bottom-[calc(1px-var(--panel-row))]" : "bottom-0",
        )}
      />
      <div
        className={cx(
          "flex flex-col gap-1 px-4 pt-24 @3xl/panel:pt-8",
          released ? "pb-1" : "pb-4",
        )}
      >
        <div className="flex items-center gap-2 text-2xl">
          <Heading level={headingLevel} className="font-semibold">
            Ariakit MCP
          </Heading>
          <PlusBadge />
        </div>
        {/* It ends before the lines of the picture. */}
        <Description className="max-w-64">
          {getMcpDescription(released, locked)}
        </Description>
      </div>
    </div>
  );
}

interface PartProps {
  icon: ReactNode;
  title: string;
  titleId?: string;
  headingLevel: HeadingLevel;
  description?: string;
  className?: string;
  children: ReactNode;
}

function Part({
  icon,
  title,
  titleId,
  headingLevel,
  description,
  className,
  children,
}: PartProps) {
  return (
    <Frame
      {...partProps}
      className={cx(
        "flex flex-col gap-3 text-sm",
        // Keeps the focus out from under the row that stays. A scroll padding
        // would also scroll the panel for the focus in the row.
        "[&_:is(button,pre)]:scroll-mt-(--panel-row)",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <Heading
          level={headingLevel}
          id={titleId}
          className="flex items-center gap-2 font-semibold"
        >
          <span className="flex-none ak-ink-60 [&>svg]:size-4">{icon}</span>
          {title}
        </Heading>
        {description && <Description>{description}</Description>}
      </div>
      {children}
    </Frame>
  );
}

/** The sign-in page returns to the card that sent the person there. */
function getSignInPath(sectionId: string) {
  return withNext(SIGN_IN_PATH, `${window.location.pathname}#${sectionId}`);
}

interface RefusalContentProps extends Pick<PlusCodeRefusal, "reason"> {
  sectionId: string;
}

/** Says why the server keeps the code, and what a person can do. */
function RefusalContent({ reason, sectionId }: RefusalContentProps) {
  return (
    <>
      <span role="status" className="basis-full">
        {plusCodeTexts[reason]}
      </span>
      {reason !== "unsaved" && (
        <Button $size="sm" $lightnessPush render={<a href={CHECKOUT_PATH} />}>
          Get Ariakit Plus
        </Button>
      )}
      {reason === "signedOut" && (
        <Button
          $size="sm"
          $lightnessPush
          render={<a href={getSignInPath(sectionId)} />}
        >
          Sign in
        </Button>
      )}
    </>
  );
}

/**
 * Takes the focus after it fell to the body, because the part that had it is
 * gone. Without the focus in the card, Escape wouldn't close the panel.
 */
function takeLostFocus(element: HTMLElement | null) {
  if (!element) return;
  const { activeElement, body } = element.ownerDocument;
  if (activeElement !== body) return;
  element.focus({ preventScroll: true });
}

interface CodeProps {
  code: PreviewCode;
  sectionId: string;
  labelId: string;
}

/** All lines of the entry file. The panel around it scrolls. */
function Code({ code, sectionId, labelId }: CodeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { data, error, refetch } = useQuery(codeQuery(code.url));
  const retriedRef = useRef(false);

  // The button that tries again goes with the failure, so the code takes the
  // focus from it.
  useEffect(() => {
    if (error) return;
    if (!retriedRef.current) return;
    retriedRef.current = false;
    ref.current?.querySelector("pre")?.focus({ preventScroll: true });
  }, [error]);

  if (error) {
    const retry = () => {
      retriedRef.current = true;
      void refetch();
    };
    return (
      <Frame
        // It takes the place of the code, which can have the focus.
        ref={takeLostFocus}
        role="group"
        aria-labelledby={labelId}
        tabIndex={-1}
        // The surface and the corners of a code block.
        $lighten={0.5}
        $border
        $rounded="xl"
        $forceRounded
        $p={3}
        className="flex flex-wrap items-center gap-3 outline-none"
      >
        {error instanceof PlusCodeRefusal ? (
          <RefusalContent reason={error.reason} sectionId={sectionId} />
        ) : (
          <>
            {/* An alert, so screen readers announce the failure when it
                shows. */}
            <span role="alert">Couldn't load the code.</span>
            <Button $size="sm" $lightnessPush onClick={retry}>
              Try again
            </Button>
          </>
        )}
      </Frame>
    );
  }
  // The same block shows the skeleton and then the code, so the focus stays in
  // the code when it arrives. The skeleton has the final height, so nothing
  // moves either. The copy button waits for the code, because Safari rejects a
  // copy that waits for a request.
  return (
    <>
      {!data && (
        <span role="status" className="sr-only">
          Loading the code
        </span>
      )}
      <CodeBlock $maxHeight={false}>
        <CodeBlockCode
          ref={ref}
          html={data?.html}
          copy={{
            label: "Copy code",
            value: data?.text ?? "",
            disabled: !data,
          }}
          $lineNumbers
          aria-labelledby={labelId}
          aria-busy={!data || undefined}
        >
          {!data && <CodeBlockSkeleton lines={code.lines} delay={150} />}
        </CodeBlockCode>
      </CodeBlock>
    </>
  );
}

type PanelPart = HTMLElement | null;

/**
 * Takes the focus and the pointer from the hidden parts. If one of them has the
 * focus, it goes to the copy button of the command that shows, which is the
 * last shown part.
 */
function swapParts(shown: PanelPart[], hidden: PanelPart[]) {
  for (const part of shown) {
    if (!part) continue;
    part.inert = false;
  }
  for (const part of hidden) {
    if (!part || part.inert) continue;
    if (part.contains(part.ownerDocument.activeElement)) {
      const button = shown.at(-1)?.querySelector("button");
      button?.focus({ preventScroll: true });
    }
    part.inert = true;
  }
}

interface CommandProps {
  /** The name of the example in the CLI, such as `dialog/side-sheet`. */
  name: string;
  html: string;
  /** Whether it's in the row that stays, as tall as the button beside it. */
  docked?: boolean;
}

/** The command that adds the example. */
function Command({ name, html, docked }: CommandProps) {
  return (
    <CodeBlock $rounded={docked ? "lg" : undefined} $forceRounded={docked}>
      <CodeBlockCode
        html={html}
        copy={{ value: getCliCommand(`add ${name}`), label: "Copy command" }}
        $prompt
        // The line of the button without the two edges of the block, so both
        // are as tall.
        $leading={docked ? "calc(1.25rem - 2px)" : undefined}
        // The row has no room for a scrollbar. The end of a long command fades
        // out, which shows that there is more.
        $scrollbar={docked ? "none" : undefined}
        aria-label="Command"
      />
    </CodeBlock>
  );
}

export interface PreviewCardPanelProps {
  /** The id of the section of the card, which a sign-in returns to. */
  sectionId: string;
  code: PreviewCode;
  /** Whether the example needs Ariakit Plus. */
  plus?: boolean;
  /**
   * The name of the example in the CLI. Other previews show only their code.
   */
  cliName?: string;
  /**
   * The highlighted command that adds the example. The CLI only shows the docs
   * of some examples, which have none.
   */
  commandHtml?: string;
  headingLevel: HeadingLevel;
  /** The part that the panel opens at. */
  start: "prompt" | "code";
  onCopyPrompt: () => void;
  promptFeedback?: CopyPromptFeedback;
  /**
   * The button that the prompt comes from, while its result is on the way. The
   * button in the panel shows the result once it arrives.
   */
  promptSourceRef: RefObject<HTMLElement | null> | null;
  onPromptArrive: () => void;
}

interface PanelContentProps extends Omit<PreviewCardPanelProps, "plus"> {
  access?: PlusAccess;
}

function PanelContent({
  access,
  sectionId,
  code,
  cliName,
  commandHtml,
  headingLevel,
  start,
  onCopyPrompt,
  promptFeedback,
  promptSourceRef,
  onPromptArrive,
}: PanelContentProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const commandRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLButtonElement>(null);
  // How far the code was from its place, in pixels, after the last scroll.
  const codeOffsetRef = useRef(start === "code" ? 0 : Infinity);
  const codeTitleId = useId();
  const locked = isLocked(access);
  const { data: names } = useQuery({ ...cliNamesQuery, enabled: !!cliName });
  const released = !!cliName && isReleased(names, cliName);
  // The last release can differ from this page.
  const addable =
    released && commandHtml != null && names?.[cliName] !== "read";

  /**
   * Returns how far the code is from its place: under the row that stays, or at
   * the top of the panel when it has a column of its own beside the row.
   */
  const getCodeOffset = () => {
    const scroller = scrollRef.current;
    const codePart = codeRef.current;
    if (!scroller || !codePart) return 0;
    const box = codePart.getBoundingClientRect();
    const row = rowRef.current?.getBoundingClientRect();
    const rowHeight = row && row.left === box.left ? row.height : 0;
    return box.top - scroller.getBoundingClientRect().top - rowHeight;
  };

  // The command moves into the row as its block goes under the row, so it
  // follows the scroll and not a clock. See `--dock` in the classes below.
  const updateRow = () => {
    codeOffsetRef.current = getCodeOffset();
    const row = rowRef.current;
    if (!row) return;
    const command = commandRef.current;
    const getPassed = () => {
      if (!command) return 0;
      const { bottom } = row.getBoundingClientRect();
      const { top, height } = command.getBoundingClientRect();
      return Math.min(1, Math.max(0, (bottom - top) / height));
    };
    const passed = getPassed();
    const docked = passed === 1;
    const { matches: reduced } = matchMedia("(prefers-reduced-motion: reduce)");
    const progress = `${reduced ? Number(docked) : passed}`;
    row.style.setProperty("--dock", progress);
    command?.style.setProperty("--dock", progress);
    const parts = [setupRef.current, command];
    if (docked) {
      swapParts([dockRef.current], parts);
    } else {
      swapParts(parts, [dockRef.current]);
    }
  };
  const onResize = useEffectEvent(updateRow);

  const keepPlace = useEffectEvent(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const codeOffset = codeOffsetRef.current;
    if (codeOffset < 1) {
      const top = getCodeOffset() - codeOffset;
      scroller.scrollBy({ top, behavior: "instant" });
    }
    takeLostFocus(scroller);
  });

  // The buttons in the bar also change the part of an open panel.
  const goToStart = useEffectEvent(() => {
    const scroller = scrollRef.current;
    if (start === "code") {
      scroller?.scrollBy({ top: getCodeOffset() });
    } else {
      scroller?.scrollTo({ top: 0 });
    }
  });
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the part
  useEffect(() => goToStart(), [start]);

  const arrive = useEffectEvent(onPromptArrive);
  useEffect(() => {
    if (!promptSourceRef) return;
    const controller = new AbortController();
    const { signal } = controller;
    const travel = async () => {
      const [from, to] = [promptSourceRef.current, promptRef.current];
      if (from && to && promptFeedback === "copied") {
        await playCopyPromptMotion({ from, to, signal });
      }
      if (signal.aborted) return;
      arrive();
    };
    void travel();
    return () => controller.abort();
  }, [promptSourceRef, promptFeedback]);

  // The panel opens at its part, before the first paint. The names can come
  // later and take the prompt or the command away, and then the code and the
  // focus stay in place.
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- shown parts
  useLayoutEffect(() => keepPlace(), [released, locked, addable]);

  useLayoutEffect(updateRow);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => onResize());
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  return (
    // The scrollbar goes over the panel, so the surfaces and the picture in it
    // reach the edge of the card.
    <div {...scrollerFrame.jsx({ className: "size-full" })}>
      <div
        ref={scrollRef}
        tabIndex={-1}
        onScroll={updateRow}
        {...scroller.jsx({
          $scrollbar: "overlay",
          className: cx(
            "@container-size/panel size-full overflow-auto outline-none",
            "motion-safe:scroll-smooth",
            released ? "[--panel-row:3.5rem]" : "[--panel-row:0px]",
          ),
        })}
      >
        {/* In a card of a full row, the code has a column of its own. The other
            one is at the end, under the buttons in the bar that it answers
            to. */}
        <div
          {...scrollerContent.jsx({
            className: cx(
              cliName &&
                "@3xl/panel:grid @3xl/panel:min-h-full @3xl/panel:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]",
            ),
          })}
        >
          {cliName && (
            // In one column, only the row stays at the top of the panel, so it
            // must not end with the parts around it. A column of its own stays
            // whole, and scrolls when the panel is too short for it.
            <div
              {...scrollerFrame.jsx({
                className:
                  "contents @3xl/panel:sticky @3xl/panel:top-0 @3xl/panel:col-start-2 @3xl/panel:row-start-1 @3xl/panel:block @3xl/panel:h-[100cqh]",
              })}
            >
              <div
                ref={columnRef}
                {...scroller.jsx({
                  $scrollbar: "overlay",
                  className:
                    "contents @3xl/panel:block @3xl/panel:size-full @3xl/panel:overflow-y-auto",
                })}
              >
                <div
                  {...scrollerContent.jsx({
                    className:
                      "contents @3xl/panel:flex @3xl/panel:min-h-full @3xl/panel:flex-col",
                  })}
                >
                  <Frame
                    {...raisedProps}
                    className={cx(
                      "contents rounded-none! p-0! text-sm",
                      // It fills the column, with its text and buttons at the
                      // end, next to the other part.
                      "@3xl/panel:relative @3xl/panel:flex @3xl/panel:flex-[1_0_auto] @3xl/panel:flex-col @3xl/panel:justify-end @3xl/panel:border-b @3xl/panel:border-(--ak-edge) @3xl/panel:pb-1.5!",
                    )}
                  >
                    <McpHeader
                      released={released}
                      locked={locked}
                      headingLevel={headingLevel}
                    />
                    {released && (
                      <div
                        ref={rowRef}
                        className={cx(
                          "sticky top-0 z-1 flex h-(--panel-row) flex-none items-center gap-2 px-4 @3xl/panel:relative",
                          "@max-3xl/panel:border-b @max-3xl/panel:border-(--ak-edge) @max-3xl/panel:shadow-[0_2px_12px_rgb(0_0_0/calc(var(--dock,0)*0.12))]",
                        )}
                      >
                        <McpArt className="inset-0 -z-1 @3xl/panel:hidden" />
                        {locked ? (
                          <Button
                            $kind="bevel"
                            $layer="brand"
                            render={<a href={CHECKOUT_PATH} />}
                            className="flex-none"
                          >
                            Get Ariakit Plus
                          </Button>
                        ) : (
                          <CopyPromptButton
                            ref={promptRef}
                            feedback={
                              promptSourceRef ? undefined : promptFeedback
                            }
                            onClick={onCopyPrompt}
                            $kind="bevel"
                            $layer="brand"
                            className="flex-none"
                          />
                        )}
                        <div
                          // Only its top and bottom clip, so the focus rings
                          // show whole.
                          className="relative h-full min-w-0 flex-1 overflow-y-clip"
                        >
                          <div
                            ref={setupRef}
                            className="absolute inset-0 flex translate-y-[calc(var(--dock,0)*-100%)] items-center opacity-[calc(1-var(--dock,0)*1.6)]"
                          >
                            {!locked && (
                              <Button
                                {...outlineProps}
                                render={
                                  <a href={`${INSTALL_PATH}#mcp-server`} />
                                }
                              >
                                Set up the server
                              </Button>
                            )}
                            {access === "signedOut" && (
                              <Button
                                {...outlineProps}
                                render={<a href={getSignInPath(sectionId)} />}
                              >
                                Sign in
                              </Button>
                            )}
                          </div>
                          {addable && (
                            <div
                              ref={dockRef}
                              className="absolute inset-0 grid translate-y-[calc((1-var(--dock,0))*100%)] items-center"
                            >
                              <Command
                                name={cliName}
                                html={commandHtml}
                                docked
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </Frame>
                  {addable && (
                    <Part
                      icon={<SquareTerminalIcon />}
                      title="Command line"
                      headingLevel={headingLevel}
                      description="Adds the example with its components, and installs their packages."
                      className="pb-2! @3xl/panel:pb-4!"
                    >
                      <div
                        ref={commandRef}
                        className="opacity-[calc(1-var(--dock,0)*1.8)]"
                      >
                        <Command name={cliName} html={commandHtml} />
                      </div>
                    </Part>
                  )}
                </div>
              </div>
              <ScrollerThumb
                scrollerRef={columnRef}
                // Beside the scrollbar of the panel, which is at the same edge.
                className="@3xl/panel:inset-e-2.5"
              />
            </div>
          )}
          <div
            ref={codeRef}
            className={cx(
              // Short code fills the panel too, so it always comes to the top.
              "min-h-[calc(100cqh-var(--panel-row))] border-(--ak-edge)",
              cliName &&
                "@3xl/panel:col-start-1 @3xl/panel:row-start-1 @3xl/panel:border-e",
            )}
          >
            <Part
              icon={<CodeXmlIcon />}
              title="Code"
              titleId={codeTitleId}
              headingLevel={headingLevel}
            >
              <Code code={code} sectionId={sectionId} labelId={codeTitleId} />
            </Part>
          </div>
        </div>
      </div>
      <ScrollerThumb scrollerRef={scrollRef} />
    </div>
  );
}

function PanelScreen({ plus, ...props }: PreviewCardPanelProps) {
  const { data: access } = useQuery(plusAccessQuery);
  if (plus && isLocked(access)) {
    return (
      <PlusOffer
        // The access can come after the panel opened with its other parts.
        ref={takeLostFocus}
        headingLevel={props.headingLevel}
        checkoutPath={CHECKOUT_PATH}
        signInPath={
          access === "signedOut" ? getSignInPath(props.sectionId) : undefined
        }
      />
    );
  }
  return <PanelContent access={access} {...props} />;
}

/**
 * The panel of a preview card, with the three ways to get its example: a prompt
 * for an agent with the Ariakit MCP server, the command that adds the example,
 * and its code. A person without Ariakit Plus sees an offer in place of what
 * needs it.
 */
export function PreviewCardPanel(props: PreviewCardPanelProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <PanelScreen {...props} />
    </QueryClientProvider>
  );
}
