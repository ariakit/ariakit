/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useStoreState, useTabContext } from "@ariakit/react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CodeBlock,
  CodeBlockPanel,
  CodeBlockSkeleton,
  CodeBlockTab,
  CodeBlockTabList,
} from "@ariakit/ui/components/code-block.ariakit.react";
import {
  Dialog,
  DialogClose,
  DialogHeader,
  DialogHeaderContent,
  DialogHeading,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { TabPanel, TabPanels } from "@ariakit/ui/components/tabs.ariakit.react";
import { isObject } from "@ariakit/utils";
import {
  QueryClient,
  QueryClientProvider,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import { cx } from "clava";
import { CheckIcon, LinkIcon, XIcon } from "lucide-react";
import type { RefObject } from "react";
import {
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  cliNamesQuery,
  PreviewCardCommand,
} from "#app/components/preview-card-command.react.tsx";
import { ACCOUNT_PATH, SIGN_IN_PATH, withNext } from "#app/lib/paths.ts";
import type { PlusCodeError } from "#app/lib/plus-code.server.ts";
import type { PreviewCodeFile } from "#app/lib/preview-code.ts";
import { getPreviewCodeLines } from "#app/lib/preview-code.ts";
import { getViewTransitionEnd } from "#app/lib/view-transition.ts";
import { FileIcon } from "#app/recipes/code-block/file-icon.react.tsx";

// The tabs and the code move half a step from the frame around the block in the
// opposite direction of their default lighten, which the offset replaces. In
// dark mode, they're darker. In light mode, they would be lighter.
const codeLayer = { $lightnessOffset: -0.5 } as const;

// In the code sidebar, the code reaches the edges of the cell, so it's square,
// with its scroll area. The class squares only what paints, so the frames in
// the code, such as the expand button, keep the corners that follow the panel.
// A covering frame takes its corners from the frame around it, so a variant
// can't do it.
const squareCode = "rounded-none! [&>pre]:rounded-none!";

// Collapsed code in the code sidebar shows at least this many lines. Beside a
// taller preview, it shows as many as fit. The expand button shows the rest.
const MIN_SIDEBAR_LINES = 16;

// The cards of a page share the files that they loaded, and a file loads once
// for the whole visit, as the client router keeps this module.
const queryClient = new QueryClient();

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

async function fetchCodeFile(url: string) {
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
  // The code of a saved version can have another number of lines than the file
  // of the build.
  return { html, text, lines: getPreviewCodeLines(text) };
}

function codeFileQuery(url: string) {
  return queryOptions({
    queryKey: ["preview-code-file", url],
    queryFn: () => fetchCodeFile(url),
    // A built file doesn't change, so it never goes stale or leaves the cache,
    // and a panel that hides and shows again doesn't load it again.
    staleTime: Infinity,
    gcTime: Infinity,
    // A failed request shows a button that tries again. It doesn't try again on
    // its own, such as when the window takes the focus, which would take the
    // focus from that button.
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Starts to load a file before its panel shows, such as when the pointer moves
 * over the button that opens the code.
 */
export function prefetchPreviewCodeFile(file: PreviewCodeFile) {
  void queryClient.prefetchQuery(codeFileQuery(file.url));
}

/**
 * Starts to load the names of the CLI before the code shows, so the command
 * shows with it. After a failed request, the next call asks again.
 */
export function prefetchCliNames() {
  void queryClient.prefetchQuery(cliNamesQuery);
}

interface CodePanelProps {
  tabId: string;
  file: PreviewCodeFile;
}

interface FailedPanelProps extends CodePanelProps {
  error: Error;
  onRetry: () => void;
  /** Whether the panel is in the code sidebar, where it's square. */
  sidebar?: boolean;
}

/** Says why the server keeps the code, and what a person can do. */
function RefusalContent({ reason }: Pick<PlusCodeRefusal, "reason">) {
  return (
    <>
      <span role="status">{plusCodeTexts[reason]}</span>
      {reason !== "unsaved" && (
        <Button $size="sm" $kind="bevel" render={<a href={ACCOUNT_PATH} />}>
          Get Ariakit Plus
        </Button>
      )}
      {reason === "signedOut" && (
        <Button
          $size="sm"
          render={<a href={withNext(SIGN_IN_PATH, window.location.pathname)} />}
        >
          Sign in
        </Button>
      )}
    </>
  );
}

function FailedPanel({
  tabId,
  file,
  error,
  onRetry,
  sidebar,
}: FailedPanelProps) {
  return (
    <TabPanel
      tabId={tabId}
      // The surface of the code, which joins the selected tab.
      render={<TabPanels {...(sidebar ? {} : codeLayer)} $frameEnd />}
      className={cx(
        "flex flex-wrap items-center gap-3 text-sm",
        sidebar && squareCode,
      )}
    >
      {error instanceof PlusCodeRefusal ? (
        <RefusalContent reason={error.reason} />
      ) : (
        <>
          {/*
           * An alert, so screen readers announce the failure when it shows.
           */}
          <span role="alert">Couldn't load {file.name}.</span>
          <Button $size="sm" onClick={onRetry}>
            Try again
          </Button>
        </>
      )}
    </TabPanel>
  );
}

// A panel loads its file when its tab is selected. A hidden panel doesn't read
// its file, and it renders no skeleton either, because it doesn't show.
function CodePanel({ tabId, file }: CodePanelProps) {
  const tab = useTabContext();
  const selected = useStoreState(tab, "selectedId") === tabId;
  const query = useQuery({ ...codeFileQuery(file.url), enabled: selected });
  if (!selected) return <CodeBlockPanel tabId={tabId} />;
  if (query.isError) {
    // The loading panel replaces the failure and its button, so the focus moves
    // to the tab of the file first.
    const retry = () => {
      tab?.move(tabId);
      void query.refetch();
    };
    return (
      <FailedPanel
        tabId={tabId}
        file={file}
        error={query.error}
        onRetry={retry}
      />
    );
  }
  const code = query.data;
  // The same panel shows the skeleton and then the code, so the focus stays in
  // the code when the file arrives. Skeleton lines take the final height of the
  // file, so nothing moves either. The copy button waits for the file, because
  // Safari rejects a copy that waits for a request.
  return (
    <>
      {!code && (
        <span role="status" className="sr-only">
          {`Loading ${file.name}`}
        </span>
      )}
      <CodeBlockPanel
        tabId={tabId}
        aria-busy={!code || undefined}
        html={code?.html}
        copy={code ? code.text : { value: "", disabled: true }}
        $lineNumbers
        {...codeLayer}
      >
        {!code && <CodeBlockSkeleton lines={file.lines} delay={150} />}
      </CodeBlockPanel>
    </>
  );
}

export interface PreviewCardCodeProps {
  /** The title of the preview, which names the dialog. */
  title: string;
  files: PreviewCodeFile[];
  /** The name of the example in the CLI. Other previews have none. */
  cliName?: string;
}

/**
 * The dialog of a preview card with the source files of its preview, in file
 * tabs. Put it in the `DialogProvider` of the button that opens it. Each file
 * loads from its partial page when its tab is selected, or earlier when the
 * pointer moves over its tab.
 */
export function PreviewCardCode({
  title,
  files,
  cliName,
}: PreviewCardCodeProps) {
  // The cards of a page can have files with the same name, so the tab ids are
  // unique to the card.
  const baseId = useId();
  const getTabId = (file: PreviewCodeFile) => `${baseId}-${file.name}`;
  const firstFile = files[0];
  // The dialog leaves the page when it closes, so the card keeps the selected
  // tab for the next time it opens.
  const [selectedId, setSelectedId] = useState<string | null | undefined>(
    firstFile && getTabId(firstFile),
  );
  return (
    <QueryClientProvider client={queryClient}>
      {/* A hidden dialog would render its selected panel, which would load its
          file before the dialog opens. */}
      <Dialog unmountOnHide $maxWidth={200} className="flex flex-col gap-4">
        <DialogHeader>
          <DialogHeaderContent>
            <DialogHeading>{title}</DialogHeading>
          </DialogHeaderContent>
          <DialogClose />
        </DialogHeader>
        {cliName && (
          <div className="flex text-sm empty:hidden">
            <PreviewCardCommand name={cliName} />
          </div>
        )}
        {/* The dialog is a flex column with a maximum height, so the frame
            and the block take the height that the header leaves, and long code
            scrolls inside. */}
        <Frame $cover $p={1} className="flex min-h-0 flex-col">
          <CodeBlock
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            className="min-h-0"
          >
            <CodeBlockTabList aria-label="Files">
              {files.map((file, index) => (
                <CodeBlockTab
                  key={file.name}
                  id={getTabId(file)}
                  icon={file.icon && <FileIcon icon={file.icon} />}
                  separator={!!index}
                  {...codeLayer}
                  // A pointer over the tab is a sign of intent, so the file can
                  // start to load before the click. The panel of the selected
                  // tab already reads its file, and a prefetch of a failed file
                  // would replace its "Try again" button.
                  onPointerEnter={() => {
                    if (getTabId(file) === selectedId) return;
                    prefetchPreviewCodeFile(file);
                  }}
                >
                  {file.name}
                </CodeBlockTab>
              ))}
            </CodeBlockTabList>
            {files.map((file) => (
              <CodePanel key={file.name} tabId={getTabId(file)} file={file} />
            ))}
          </CodeBlock>
        </Frame>
      </Dialog>
    </QueryClientProvider>
  );
}

/** Returns the first lines of highlighted code. */
function getFirstLines(html: string, count: number) {
  let index = -1;
  for (let line = 0; line < count; line++) {
    index = html.indexOf("\n", index + 1);
    if (index === -1) return html;
  }
  return html.slice(0, index);
}

// A row without its code yet takes the height of the code, so the row doesn't
// change when the code comes. The panels of a page measure the same height.
const panelHeights = new WeakMap<Element, number>();

function setPanelHeight(grid: HTMLElement, height: number) {
  const current = panelHeights.get(grid) ?? 0;
  if (Math.abs(height - current) < 0.5) return;
  panelHeights.set(grid, height);
  grid.style.setProperty("--code-panel-height", `${height}px`);
}

/**
 * Returns how many lines collapsed code shows: as many as fit beside the
 * preview card of the row, and at least `MIN_SIDEBAR_LINES`. The panel then
 * ends with the card, and the code block takes the part of a line that remains.
 * The card stretches to its row, which the panel can make taller, but the panel
 * never shows more lines than fit in the card, so the two settle.
 */
function useFitLines(ref: RefObject<HTMLElement | null>, expanded: boolean) {
  const [lines, setLines] = useState(MIN_SIDEBAR_LINES);

  useLayoutEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    // Expanded code shows all lines, and keeps the fit for the next collapse.
    if (expanded) return;
    const row = panel.closest("section");
    const card = row?.querySelector("[data-preview-card]");
    const grid = row?.parentElement;
    if (!card || !grid) return;
    let waiting = false;
    const update = () => {
      // Code that renders while the sidebar is closed stays hidden in its cell.
      // The attribute comes from the DOM, so hidden code reads no layout, which
      // would lay out the page first.
      if (!panel.closest("[data-code-open]")) return;
      // The code can render before the sidebar opens, and shows in its motion.
      // The lines fit once the motion ends, so the code doesn't render again
      // during it, which would drop its frames.
      const motion = getViewTransitionEnd();
      if (motion) {
        if (waiting) return;
        waiting = true;
        void motion.finally(() => {
          waiting = false;
          update();
        });
        return;
      }
      const code = panel.querySelector<HTMLElement>(
        ".ui-code-block-code:not([hidden])",
      );
      const scroll = code?.querySelector<HTMLElement>(":scope > pre");
      if (!code || !scroll) return;
      // Code with fewer lines shows all of them.
      if (!code.querySelector(".ui-code-block-expand")) return;
      const lineHeight = Number.parseFloat(getComputedStyle(scroll).lineHeight);
      if (!lineHeight) return;
      // The panel without the code, and the space around the lines that show.
      // The code can take more height than its lines, so the space comes from
      // its scroll area, which covers the padding of the code, but not its
      // edges.
      const getHeight = (element: Element) =>
        element.getBoundingClientRect().height;
      const chrome = getHeight(panel) - getHeight(code);
      const { borderTopWidth, borderBottomWidth } = getComputedStyle(code);
      const edges =
        Number.parseFloat(borderTopWidth) +
        Number.parseFloat(borderBottomWidth);
      const space = getHeight(scroll) + edges - lines * lineHeight;
      setPanelHeight(grid, chrome + space + MIN_SIDEBAR_LINES * lineHeight);
      const fit = Math.floor((getHeight(card) - chrome - space) / lineHeight);
      setLines(Math.max(MIN_SIDEBAR_LINES, fit));
    };
    update();
    // A frame reports the height of its page after it loads, and the card
    // resizes with the page.
    const observer = new ResizeObserver(update);
    observer.observe(card);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [ref, expanded, lines]);

  return lines;
}

interface SidebarTabPanelProps extends CodePanelProps {
  maxLines: number;
  expanded: boolean;
}

// The panel of the selected file, which loads the file.
function SidebarTabPanel({
  tabId,
  file,
  maxLines,
  expanded,
}: SidebarTabPanelProps) {
  const tab = useTabContext();
  const query = useQuery(codeFileQuery(file.url));
  if (query.isError) {
    const retry = () => {
      tab?.move(tabId);
      void query.refetch();
    };
    return (
      <FailedPanel
        tabId={tabId}
        file={file}
        error={query.error}
        onRetry={retry}
        sidebar
      />
    );
  }
  const code = query.data;
  // Collapsed code renders only the lines that show, and one more that keeps
  // the expand button. Each line takes several elements to style, and a page
  // has many files. The gutter fits the number of the last line of the file, so
  // the code doesn't move when it expands.
  const lines = code?.lines ?? file.lines;
  const shownLines = expanded ? lines : Math.min(lines, maxLines + 1);
  // The same panel shows empty lines and then the code, so the focus stays in
  // the code when the file arrives. Empty lines keep the height of the code. A
  // skeleton would show more, but each of its lines has several elements to
  // style, and its shimmer styles them again on each frame.
  return (
    <>
      {!code && (
        <span role="status" className="sr-only">
          {`Loading ${file.name}`}
        </span>
      )}
      <CodeBlockPanel
        tabId={tabId}
        aria-busy={!code || undefined}
        html={
          code && (expanded ? code.html : getFirstLines(code.html, shownLines))
        }
        copy={code ? code.text : { value: "", disabled: true }}
        $lineNumbers={lines}
        className={squareCode}
      >
        {!code && "\n".repeat(shownLines - 1)}
      </CodeBlockPanel>
    </>
  );
}

interface SidebarCodeProps {
  files: PreviewCodeFile[];
  maxLines: number;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
}

// The file that the code of each example shows, by the URL of its first file.
// The code of a row goes when the code sidebar closes, and opens again on this
// file.
const selectedFileNames = new Map<string, string>();

/**
 * Starts to load the file that the code of an example opens on in the code
 * sidebar, before its row renders the code. Resolves once the file has loaded
 * or failed.
 */
export async function prefetchSidebarCode(files: PreviewCodeFile[]) {
  const [firstFile] = files;
  if (!firstFile) return;
  const name = selectedFileNames.get(firstFile.url);
  const file = files.find((file) => file.name === name) ?? firstFile;
  await queryClient.prefetchQuery(codeFileQuery(file.url));
}

function SidebarCode({
  files,
  maxLines,
  expanded,
  setExpanded,
}: SidebarCodeProps) {
  const baseId = useId();
  const getTabId = (file: PreviewCodeFile) => `${baseId}-${file.name}`;
  const firstFile = files[0];
  const [selectedId, setSelectedId] = useState(() => {
    const name = firstFile && selectedFileNames.get(firstFile.url);
    const selected = files.find((file) => file.name === name) ?? firstFile;
    return selected && getTabId(selected);
  });
  const selectedFile = files.find((file) => getTabId(file) === selectedId);
  // The panel loads the file, and this only reads its number of lines.
  const { data: selectedCode } = useQuery({
    ...codeFileQuery(selectedFile?.url ?? ""),
    enabled: false,
  });
  const selectedLines = selectedCode?.lines ?? selectedFile?.lines;
  const selectFile = (id: string | null | undefined) => {
    setSelectedId(id ?? undefined);
    const selected = files.find((file) => getTabId(file) === id);
    if (!firstFile) return;
    if (!selected) return;
    selectedFileNames.set(firstFile.url, selected.name);
  };
  return (
    <CodeBlock
      selectedId={selectedId}
      setSelectedId={selectFile}
      expanded={expanded}
      setExpanded={setExpanded}
      maxLines={maxLines}
      // The block renders only the first lines of collapsed code, so it would
      // count those. The button names the lines of the whole file.
      expand={selectedFile && `Show all ${selectedLines} lines`}
      // The bar under expanded code is the collapse button. Its own padding
      // makes the space above and below the label.
      collapse={{
        $lighten: false,
        $border: false,
        $rounded: "none",
        $forceRounded: true,
        $p: 3,
        className: "w-full",
      }}
      $cover
      $indent={3}
      // Expanded code shows all its lines, and the page scrolls past them
      // beside the preview, which sticks. The default limit would scroll them
      // in the block.
      $maxHeight={false}
      // The block takes the height that the panel leaves, so the code reaches
      // the end of a row with a taller preview.
      className="min-h-0 flex-1 [&>.ui-code-block-collapse]:pt-0"
    >
      <CodeBlockTabList aria-label="Files">
        {files.map((file, index) => (
          <CodeBlockTab
            key={file.name}
            id={getTabId(file)}
            icon={file.icon && <FileIcon icon={file.icon} />}
            separator={!!index}
            // A pointer over the tab is a sign of intent, so the file can start
            // to load before the click. See the dialog.
            onPointerEnter={() => {
              if (getTabId(file) === selectedId) return;
              prefetchPreviewCodeFile(file);
            }}
          >
            {file.name}
          </CodeBlockTab>
        ))}
      </CodeBlockTabList>
      {/* Only the selected file has a panel. Each row of the sidebar can have
          dozens of files, such as the @ariakit/ui files of its example, and
          each panel renders code parts that the browser styles, also while
          hidden. A row renders its code on one frame. */}
      {selectedFile && (
        <SidebarTabPanel
          key={selectedFile.name}
          tabId={getTabId(selectedFile)}
          file={selectedFile}
          maxLines={maxLines}
          expanded={expanded}
        />
      )}
    </CodeBlock>
  );
}

interface CopyLinkButtonProps {
  sectionId: string;
}

function CopyLinkButton({ sectionId }: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    const url = new URL(`#${sectionId}`, window.location.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setCopied(true);
    } catch {
      // The browser can deny the clipboard, and the button stays as it is.
    }
  };

  return (
    <Button $border $size="sm" onClick={copy}>
      <ButtonSlot>{copied ? <CheckIcon /> : <LinkIcon />}</ButtonSlot>
      <ButtonLabel>{copied ? "Copied link" : "Copy link"}</ButtonLabel>
    </Button>
  );
}

export interface PreviewCardCodePanelProps {
  /** The id of the row of the card, which the link to the example targets. */
  sectionId: string;
  /** The title of the preview. */
  title: string;
  files: PreviewCodeFile[];
  /** The name of the example in the CLI. Other previews have none. */
  cliName?: string;
}

/**
 * The code of a gallery tile in its row of the code sidebar, with the source
 * files of its preview in file tabs. The card renders it in the cell of its
 * row. Each file loads from its partial page when its tab is selected.
 */
export const PreviewCardCodePanel = memo(function PreviewCardCodePanel({
  sectionId,
  title,
  files,
  cliName,
}: PreviewCardCodePanelProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const maxLines = useFitLines(ref, expanded);
  return (
    <QueryClientProvider client={queryClient}>
      {/* The panel fills its cell, without the edge of the cell. Its width
          doesn't depend on the cell, so code that renders before the sidebar
          opens keeps its layout when it opens. The code block covers the
          sides and the bottom of the padding. Like other panels, it has the
          corners that the frames in it follow, such as the tabs and the
          buttons of the code block. The panel paints nothing, so its own
          corners don't show. The cell around it is square, so it keeps its
          own corners. */}
      <Frame
        ref={ref}
        data-code-panel
        $p={3}
        $rounded="xl"
        $forceRounded
        $orientation="vertical"
        className="flex w-[calc(var(--code-width)-1px)] flex-none flex-col gap-3 pt-0!"
      >
        {/* The row shares the height of the top bar of the card, so the two
            read as one line across the row. */}
        <div className="flex h-(--tile-bar-height) items-center gap-2">
          <span className="min-w-0 flex-1 truncate font-medium">{title}</span>
          {/* The close button of the cell shows here where the sidebar covers
              the page. The title keeps its room. See preview-card.astro. */}
          <Button
            aria-hidden
            tabIndex={-1}
            className="invisible code-wide:hidden"
          >
            <ButtonSlot>
              <XIcon />
            </ButtonSlot>
          </Button>
        </div>
        <div className="-mt-2 flex flex-wrap gap-2 text-sm">
          <CopyLinkButton sectionId={sectionId} />
          {cliName && <PreviewCardCommand name={cliName} />}
        </div>
        <SidebarCode
          files={files}
          maxLines={maxLines}
          expanded={expanded}
          setExpanded={setExpanded}
        />
      </Frame>
    </QueryClientProvider>
  );
});
