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
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { isObject } from "@ariakit/utils";
import { IconCode, IconTerminal2 } from "@tabler/icons-react";
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import type { NamesAnswer } from "ariakit/protocol";
import { cx } from "clava";
import type { ReactNode, RefObject } from "react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import type { CopyPromptFeedback } from "#app/components/copy-prompt-button.react.tsx";
import {
  CopyPromptButton,
  usePromptArrival,
} from "#app/components/copy-prompt-button.react.tsx";
import { playCopyPromptMotion } from "#app/components/copy-prompt-motion.ts";
import { McpArt } from "#app/components/mcp-art.react.tsx";
import {
  panelButtonProps,
  panelOutlineButtonProps,
} from "#app/components/panel-button-props.ts";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import { PlusOffer } from "#app/components/plus-offer.react.tsx";
import { getCliCommand } from "#app/lib/cli.ts";
import {
  ACCOUNT_PATH,
  CHECKOUT_PATH,
  CLI_GUIDE_PATH,
  newDocumentProps,
  PRICING_PATH,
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

// The cards of a page share what they loaded, also with the popover of a
// component page, and it loads once for the whole visit, as the client router
// keeps this module.
export const queryClient = new QueryClient();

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
export const cliNamesQuery = queryOptions({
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
export const plusAccessQuery = queryOptions({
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
export function isLocked(access?: PlusAccess) {
  return access === "none" || access === "signedOut";
}

// How long a panel or a popover waits for its answers before it opens, in
// milliseconds.
const ANSWERS_WAIT = 2000;

/**
 * Loads the answers that decide if the person can use a prompt: their access,
 * and the names of the last release. After a failed request, it asks again. A
 * slow answer doesn't hold what shows the prompt, which changes when the answer
 * comes.
 */
export async function preparePrompt(cliName?: string) {
  const answers = Promise.all([
    queryClient.prefetchQuery(plusAccessQuery),
    cliName && queryClient.prefetchQuery(cliNamesQuery),
  ]);
  const wait = new Promise((resolve) => setTimeout(resolve, ANSWERS_WAIT));
  await Promise.race([answers, wait]);
}

export interface PreparePreviewCardPanelParams {
  code: PreviewCode;
  cliName?: string;
}

/**
 * Loads what a panel shows, such as when the pointer moves over a button that
 * opens it. Resolves as `preparePrompt` does, without waiting for the code.
 */
export async function preparePreviewCardPanel({
  code,
  cliName,
}: PreparePreviewCardPanelParams) {
  void queryClient.prefetchQuery(codeQuery(code.url));
  await preparePrompt(cliName);
}

/**
 * Whether the last release has an example. Until the names load, and when they
 * don't, it most likely does. A site without a saved release, such as a
 * development server, has no names.
 */
export function isReleased(names: NamesAnswer["names"] = {}, cliName: string) {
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

/** The quiet text below a title in a panel. */
export function Description({ className, children }: DescriptionProps) {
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
        "relative isolate overflow-clip",
        // In a column of its own, the picture has a band above the text. The
        // command stays close to the prompt, so the band has a limit, and it
        // gets lower before the parts below it leave the panel.
        "@3xl/panel:[--band:clamp(0.75rem,min(34cqh,100cqh-20rem),18rem)]",
        !released && "pb-4",
      )}
    >
      {/* The square is at the end of the part, or in the middle of the band. A
          low panel has no room for it. */}
      <McpArt className="absolute -top-42 -right-42 -z-1 @3xl/panel:top-[calc(var(--band)/2-15rem)] @3xl/panel:right-[calc(50%-15rem)] @3xl/panel:mask-b-from-[calc(50%+2.5rem)] @3xl/panel:mask-b-to-[calc(50%+6.5rem)] @3xl/panel:[@container_panel_(height<26rem)]:hidden" />
      <div
        className={cx(
          "flex flex-col gap-1 px-4 pt-20 @3xl/panel:pt-(--band) wide-panel:gap-2 wide-panel:px-6",
          released && "pb-1",
        )}
      >
        <div className="flex items-center gap-2 text-2xl wide-panel:text-3xl">
          <Heading level={headingLevel} className="font-semibold">
            Ariakit MCP
          </Heading>
          <PlusBadge />
        </div>
        <Description className="max-w-56 @3xl/panel:max-w-64 wide-panel:max-w-88 wide-panel:text-base/normal">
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
  /** The button at the end of the title. */
  action?: ReactNode;
  className?: string;
  headerClassName?: string;
  children: ReactNode;
}

/**
 * A part of the panel. The parts reach the edges of the panel, with one line
 * between them, because the card around the panel has the crosshairs.
 */
function Part({
  icon,
  title,
  titleId,
  headingLevel,
  description,
  action,
  className,
  headerClassName,
  children,
}: PartProps) {
  return (
    <div
      data-code-box
      className={cx(
        "flex min-w-0 flex-col border-(--ak-edge) text-sm",
        // Keeps the focus out from under the row that stays. A scroll padding
        // would also scroll the panel for the focus in the row.
        "[&_:is(button,pre)]:scroll-mt-(--panel-row)",
        className,
      )}
    >
      <div
        className={cx(
          "flex items-start gap-2 p-1.5 ps-4 pe-1",
          headerClassName,
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-1.5">
          <Heading
            level={headingLevel}
            id={titleId}
            className="flex items-center gap-2 font-medium"
          >
            <span className="flex-none ak-ink-60 [&>svg]:size-4">{icon}</span>
            {title}
          </Heading>
          {description && (
            <Description className="wide-panel:text-sm/normal">
              {description}
            </Description>
          )}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** The sign-in page returns to the section that sent the person there. */
export function getSignInPath(sectionId: string) {
  const { pathname, search } = window.location;
  // After the sign-in, the page about Ariakit Plus is the account. The page
  // with the prices has the same cards.
  const path = pathname === ACCOUNT_PATH ? PRICING_PATH : pathname;
  return withNext(SIGN_IN_PATH, `${path}${search}#${sectionId}`);
}

/** The page about Ariakit Plus, where a person sees what it has first. */
function getPlusPath() {
  // That page has the same cards, and a link to itself would lead nowhere.
  const isPlusPage = window.location.pathname === ACCOUNT_PATH;
  return isPlusPage ? CHECKOUT_PATH : ACCOUNT_PATH;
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
        <Button
          {...panelButtonProps}
          $size="sm"
          $lightnessPush
          render={<a href={getPlusPath()} {...newDocumentProps} />}
        >
          Get Ariakit Plus
        </Button>
      )}
      {reason === "signedOut" && (
        <Button
          {...panelButtonProps}
          $size="sm"
          $lightnessPush
          render={<a href={getSignInPath(sectionId)} {...newDocumentProps} />}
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
  headingLevel: HeadingLevel;
}

/** All lines of the entry file. The panel around it scrolls. */
function Code({ code, sectionId, headingLevel }: CodeProps) {
  const labelId = useId();
  const partProps = {
    icon: <IconCode aria-hidden />,
    title: "Code",
    titleId: labelId,
    headingLevel,
    className: "h-full",
  };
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
      <Part {...partProps}>
        <div
          // It takes the place of the code, which can have the focus.
          ref={takeLostFocus}
          role="group"
          aria-labelledby={labelId}
          tabIndex={-1}
          className="flex flex-wrap items-center gap-3 px-4 pt-1 pb-4 outline-none"
        >
          {error instanceof PlusCodeRefusal ? (
            <RefusalContent reason={error.reason} sectionId={sectionId} />
          ) : (
            <>
              {/* An alert, so screen readers announce the failure when it
                shows. */}
              <span role="alert">Couldn't load the code.</span>
              <Button
                {...panelButtonProps}
                $size="sm"
                $lightnessPush
                onClick={retry}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      </Part>
    );
  }
  // The same block shows the skeleton and then the code, so the focus stays in
  // the code when it arrives. The skeleton has the final height, so nothing
  // moves either. The copy button waits for the code, because Safari rejects a
  // copy that waits for a request.
  return (
    <Part
      {...partProps}
      action={
        <CopyButton
          label="Copy code"
          value={data?.text ?? ""}
          disabled={!data}
          {...panelButtonProps}
        />
      }
    >
      {!data && (
        <span role="status" className="sr-only">
          Loading the code
        </span>
      )}
      <CodeBlock $maxHeight={false} $rounded="none" $border={false}>
        <CodeBlockCode
          ref={ref}
          html={data?.html}
          $lighten={false}
          $lineNumbers
          aria-labelledby={labelId}
          aria-busy={!data || undefined}
        >
          {!data && <CodeBlockSkeleton lines={code.lines} delay={150} />}
        </CodeBlockCode>
      </CodeBlock>
    </Part>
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
export function Command({ name, html, docked }: CommandProps) {
  const copyProps = {
    value: getCliCommand(`add ${name}`),
    label: "Copy command",
  };
  // Beside the button, the command looks like a control.
  if (docked) {
    return (
      <CodeBlock {...panelButtonProps}>
        <CodeBlockCode
          html={html}
          copy={copyProps}
          $prompt
          // The line of the button without the two edges of the block, so both
          // are as tall.
          $leading="calc(1.25rem - 2px)"
          // The row has no room for a scrollbar. The end of a long command
          // fades out, which shows that there is more.
          $scrollbar="none"
          aria-label="Command"
        />
      </CodeBlock>
    );
  }
  // In its part, the part is its box. Its button has the size and the place of
  // the one that copies the code. The code has some space of its own at the
  // start, and the rest lines it up with the title.
  return (
    <div className="flex items-center gap-2 ps-0.75 pe-1 pb-1.5 wide-panel:ps-2.75">
      <CodeBlock $rounded="none" $border={false} className="min-w-0 flex-1">
        <CodeBlockCode
          html={html}
          $prompt
          $lighten={false}
          // The end of a long command fades out before the button, over the
          // padding of the code, so the last letters are clear after a scroll.
          // A mask on the box around the scroll area would hide its focus ring.
          className="[&>pre]:mask-r-from-[calc(100%-0.8125rem)]"
          aria-label="Command"
        />
      </CodeBlock>
      <CopyButton {...copyProps} {...panelButtonProps} />
    </div>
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
  const rowRef = useRef<HTMLDivElement>(null);
  const setupRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const commandRef = useRef<HTMLDivElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLButtonElement>(null);
  // How far the code was from its place, in pixels, after the last scroll.
  const codeOffsetRef = useRef(start === "code" ? 0 : Infinity);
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

  usePromptArrival({
    sourceRef: promptSourceRef,
    targetRef: promptRef,
    feedback: promptFeedback,
    play: playCopyPromptMotion,
    onArrive: onPromptArrive,
  });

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
    <Scroller
      ref={scrollRef}
      tabIndex={-1}
      onScroll={updateRow}
      $scrollbar="overlay"
      className={cx(
        "@container-size/panel size-full outline-none",
        "motion-safe:scroll-smooth",
        released ? "[--panel-row:3.5rem]" : "[--panel-row:0px]",
      )}
      frame={{ className: "size-full" }}
      horizontalThumb={false}
      // In a card of a full row, the code has a column of its own. The other
      // one is at the end, under the buttons in the bar that it answers to.
      content={{
        className: cx(
          // The row that stays is over the parts, and under the scrollbar.
          "isolate",
          cliName &&
            "@3xl/panel:grid @3xl/panel:min-h-full @3xl/panel:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]",
        ),
      }}
    >
      {cliName && (
        // In one column, only the row stays at the top of the panel, so it
        // must not end with the parts around it. A column of its own stays
        // whole without a scroll area. When the panel is too low for it, it
        // scrolls with the code until its end shows, because it sticks there.
        <div className="contents @3xl/panel:sticky @3xl/panel:bottom-0 @3xl/panel:z-1 @3xl/panel:col-start-2 @3xl/panel:row-start-1 @3xl/panel:block @3xl/panel:min-h-[100cqh] @3xl/panel:self-end @3xl/panel:border-s @3xl/panel:border-(--ak-edge)">
          <div className="contents text-sm @3xl/panel:block @3xl/panel:pb-1.5 wide-panel:pb-5">
            <McpHeader
              released={released}
              locked={locked}
              headingLevel={headingLevel}
            />
            {released && (
              <div
                ref={rowRef}
                className={cx(
                  "sticky top-0 z-3 flex h-(--panel-row) flex-none items-center gap-2 px-4 @3xl/panel:relative wide-panel:h-16 wide-panel:px-6 wide-panel:text-base",
                  // The parts below fade out under it as they scroll, like the
                  // page under a bar.
                  "@max-3xl/panel:bg-(--ak-layer) @max-3xl/panel:after:opacity-(--dock,0) @3xl/panel:after:hidden",
                )}
                data-app-fade
              >
                {locked ? (
                  <Button
                    {...panelButtonProps}
                    $layer="brand"
                    render={<a href={getPlusPath()} {...newDocumentProps} />}
                    className="flex-none"
                  >
                    Get Ariakit Plus
                  </Button>
                ) : (
                  <CopyPromptButton
                    ref={promptRef}
                    feedback={promptSourceRef ? undefined : promptFeedback}
                    onClick={onCopyPrompt}
                    {...panelButtonProps}
                    $layer="brand"
                    className="flex-none"
                  />
                )}
                <div
                  // Only its top and bottom clip, so the focus rings show
                  // whole.
                  className="relative h-full min-w-0 flex-1 overflow-y-clip"
                >
                  <div
                    ref={setupRef}
                    className="absolute inset-0 flex translate-y-[calc(var(--dock,0)*-100%)] items-center opacity-[calc(1-var(--dock,0)*1.6)]"
                  >
                    {!locked && (
                      <Button
                        {...panelOutlineButtonProps}
                        render={<a href={`${CLI_GUIDE_PATH}#mcp-server`} />}
                      >
                        Set up the server
                      </Button>
                    )}
                    {access === "signedOut" && (
                      <Button
                        {...panelOutlineButtonProps}
                        render={
                          <a
                            href={getSignInPath(sectionId)}
                            {...newDocumentProps}
                          />
                        }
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
                      <Command name={cliName} html={commandHtml} docked />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          {addable && (
            <Part
              icon={<IconTerminal2 aria-hidden />}
              title="Command line"
              headingLevel={headingLevel}
              description="Adds the example with its components, and installs their packages."
              // In a low panel, the part ends at the edge of the card, which
              // has a line of its own.
              className="border-t @3xl/panel:[@container_panel_(height>=34rem)]:border-b"
              headerClassName="wide-panel:px-6 wide-panel:pt-3"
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
      )}
      <div
        ref={codeRef}
        className={cx(
          // Short code fills the panel too, so it always comes to the top.
          "min-h-[calc(100cqh-var(--panel-row))] min-w-0 border-(--ak-edge)",
          cliName &&
            "border-t @3xl/panel:col-start-1 @3xl/panel:row-start-1 @3xl/panel:border-t-0",
        )}
      >
        <Code code={code} sectionId={sectionId} headingLevel={headingLevel} />
      </div>
    </Scroller>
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
        plusPath={getPlusPath()}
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
