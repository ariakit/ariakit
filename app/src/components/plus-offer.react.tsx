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
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { Ref } from "react";
import { McpArt } from "#app/components/mcp-art.react.tsx";
import {
  panelButtonProps,
  panelOutlineButtonProps,
} from "#app/components/panel-button-props.ts";
import { newDocumentProps } from "#app/lib/paths.ts";

export interface PlusOfferProps {
  ref?: Ref<HTMLDivElement>;
  headingLevel: 3 | 4;
  checkoutPath: string;
  /** Only for a person who is not signed in. */
  signInPath?: string;
}

/**
 * The panel of an example that needs Ariakit Plus, for a person without it. It
 * has no prompt, command, or code, because none of them would work.
 */
export function PlusOffer({
  ref,
  headingLevel,
  checkoutPath,
  signInPath,
}: PlusOfferProps) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <Scroller
      ref={ref}
      tabIndex={-1}
      $scrollbar="overlay"
      className="@container-size/panel size-full outline-none"
      horizontalThumb={false}
      frame={{
        className: "size-full",
      }}
      content={{
        className:
          "relative isolate flex min-h-[100cqh] flex-col items-center justify-center overflow-clip text-center",
      }}
    >
      {/* Only the square of the picture takes room, so its lines never make the
          panel scroll. A low panel has no room for the square. */}
      <div
        aria-hidden
        className="relative -z-1 mt-4 size-20 flex-none [@container_panel_(height<23rem)]:hidden"
      >
        {/* The lines stop above the text. */}
        <McpArt
          long
          className="absolute top-1/2 left-1/2 -translate-1/2 mask-b-from-[calc(50%+2.5rem)] mask-b-to-[calc(50%+4rem)]"
        />
      </div>
      <div className="flex flex-col items-center gap-5 p-5 @3xl/panel:gap-7 @3xl/panel:p-10 large-panel:p-12">
        <div className="flex flex-col items-center gap-1">
          <Heading className="text-[1.75rem]/[1.2] font-semibold @3xl/panel:text-[2.5rem]/[1.15] large-panel:text-5xl/[1.15]">
            Let your agent build it
          </Heading>
          <Text
            $ink={65}
            render={<p />}
            className="max-w-96 text-base/normal text-pretty @3xl/panel:max-w-md @3xl/panel:text-lg/normal"
          >
            Ariakit MCP lets your agent find any Ariakit example and adapt it to
            your app.
          </Text>
        </div>
        <div className="flex flex-wrap justify-center gap-2 text-base @3xl/panel:text-lg">
          <Button
            {...panelButtonProps}
            $layer="brand"
            render={<a href={checkoutPath} {...newDocumentProps} />}
          >
            Get Ariakit Plus
          </Button>
          {signInPath && (
            <Button
              {...panelOutlineButtonProps}
              render={<a href={signInPath} {...newDocumentProps} />}
            >
              Sign in
            </Button>
          )}
        </div>
      </div>
    </Scroller>
  );
}
