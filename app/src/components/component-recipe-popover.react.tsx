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
import {
  Popover,
  PopoverProvider,
} from "@ariakit/ui/components/popover.ariakit.react";
import { IconTerminal2 } from "@tabler/icons-react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { RefObject } from "react";
import { useRef } from "react";
import {
  CopyPromptButton,
  usePromptArrival,
} from "#app/components/copy-prompt-button.react.tsx";
import { playCopyPromptPopoverMotion } from "#app/components/copy-prompt-motion.ts";
import {
  panelButtonProps,
  panelOutlineButtonProps,
} from "#app/components/panel-button-props.ts";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import type { PreviewCardPanelProps } from "#app/components/preview-card-panel.react.tsx";
import {
  cliNamesQuery,
  Command,
  Description,
  getSignInPath,
  isLocked,
  isReleased,
  plusAccessQuery,
  queryClient,
} from "#app/components/preview-card-panel.react.tsx";
import { McpIcon } from "#app/icons/mcp.react.tsx";
import {
  ACCOUNT_PATH,
  CLI_GUIDE_PATH,
  newDocumentProps,
} from "#app/lib/paths.ts";

export {
  hasPrompt,
  preparePrompt,
} from "#app/components/preview-card-panel.react.tsx";

// The padding of the button less the one of the popover, in pixels, so the
// icons of the popover are right below the icon of the button.
const POPOVER_SHIFT = -4;

interface PopoverContentProps extends Pick<
  PreviewCardPanelProps,
  "onCopyPrompt" | "promptFeedback" | "promptSourceRef" | "onPromptArrive"
> {
  /** The name of the recipe in the CLI, such as `checkbox`. */
  recipeName: string;
  /** The highlighted command that adds the first example of the recipe. */
  commandHtml: string;
}

function PopoverContent({
  recipeName,
  commandHtml,
  onCopyPrompt,
  promptFeedback,
  promptSourceRef,
  onPromptArrive,
}: PopoverContentProps) {
  const promptRef = useRef<HTMLButtonElement>(null);
  const { data: access } = useQuery(plusAccessQuery);
  const { data: names } = useQuery(cliNamesQuery);
  const locked = isLocked(access);

  usePromptArrival({
    sourceRef: promptSourceRef,
    targetRef: promptRef,
    feedback: promptFeedback,
    play: playCopyPromptPopoverMotion,
    onArrive: onPromptArrive,
  });

  if (!isReleased(names, recipeName)) {
    return (
      <div className="p-4">
        <Description>
          Your agent and the command line get these examples with the next
          release.
        </Description>
      </div>
    );
  }

  return (
    <>
      <div className="grid gap-1 p-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <McpIcon className="size-5 flex-none" />
          Ariakit MCP
          <PlusBadge />
        </h3>
        <Description>
          {locked
            ? "Your agent finds the right example and adapts it to your app."
            : "Paste it into your agent. It finds the right example and adapts it to your app."}
        </Description>
        <div className="mt-2 flex flex-wrap gap-2">
          {locked ? (
            <Button
              {...panelButtonProps}
              $layer="brand"
              render={<a href={ACCOUNT_PATH} {...newDocumentProps} />}
            >
              Get Ariakit Plus
            </Button>
          ) : (
            <>
              <CopyPromptButton
                ref={promptRef}
                feedback={promptSourceRef ? undefined : promptFeedback}
                onClick={onCopyPrompt}
                {...panelButtonProps}
                $layer="brand"
                $lightnessPush={false}
              />
              <Button
                {...panelOutlineButtonProps}
                render={<a href={`${CLI_GUIDE_PATH}#mcp-server`} />}
              >
                Set up the server
              </Button>
            </>
          )}
          {access === "signedOut" && (
            <Button
              {...panelOutlineButtonProps}
              render={
                <a href={getSignInPath("recipes")} {...newDocumentProps} />
              }
            >
              Sign in
            </Button>
          )}
        </div>
      </div>
      <Frame
        $darken={0.5}
        $p="none"
        $rounded="none"
        $forceRounded
        className="grid gap-1 border-t border-(--ak-edge) pt-3"
      >
        <div className="grid gap-1 px-4">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <IconTerminal2 aria-hidden className="size-4 flex-none ak-ink-60" />
            Command line
          </h3>
          <Description>Adds the first example with its components.</Description>
        </div>
        <Command name={recipeName} html={commandHtml} />
      </Frame>
    </>
  );
}

export interface ComponentRecipePopoverProps extends PopoverContentProps {
  open: boolean;
  onClose: () => void;
  /** The button that opens the popover. */
  buttonRef: RefObject<HTMLElement | null>;
}

/**
 * The popover of the button that copies the prompt for a recipe: what to do
 * with the prompt, or how to get Ariakit Plus, and the command.
 */
export function ComponentRecipePopover({
  open,
  onClose,
  buttonRef,
  ...props
}: ComponentRecipePopoverProps) {
  const isOutside = (event: Event) => {
    const button = buttonRef.current;
    const target = event.target as Node | null;
    if (!button) return true;
    if (!target) return true;
    // The button closes the popover by itself.
    if (button.contains(target)) return false;
    // An example in a tile can open its popup as it loads, with a click and a
    // focus in its own page. The link of the tile covers that page, so nothing
    // that happens there comes from the person.
    return target.ownerDocument === button.ownerDocument;
  };
  return (
    <PopoverProvider
      open={open}
      setOpen={(open) => {
        if (open) return;
        onClose();
      }}
      placement="bottom-start"
    >
      <Popover
        aria-label="Copy prompt"
        portal
        unmountOnHide
        shift={POPOVER_SHIFT}
        getAnchorRect={() => buttonRef.current?.getBoundingClientRect() ?? null}
        hideOnInteractOutside={isOutside}
        finalFocus={buttonRef}
        $p="none"
        className="w-[23rem] max-w-[calc(100vw-2rem)] overflow-clip text-base"
      >
        <QueryClientProvider client={queryClient}>
          <PopoverContent {...props} />
        </QueryClientProvider>
      </Popover>
    </PopoverProvider>
  );
}
