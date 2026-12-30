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
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import type { Ref } from "react";
import { LogoIcon, Logotype } from "#app/icons/logo.react.tsx";
import { PlusIcon } from "#app/icons/plus.react.tsx";
import { newDocumentProps } from "#app/lib/paths.ts";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";

/**
 * The member card of Ariakit Plus. It straightens a little under a pointer. Its
 * parts are in em, so its font size sets the size of the whole card.
 */
function PlusCard() {
  return (
    <Frame
      $layer="oklch(from var(--color-brand) calc(l - 0.06) c h)"
      $rounded="2xl"
      $forceRounded
      $p="none"
      className={cx(
        "relative aspect-[1.586] w-[26em] -rotate-6 overflow-clip text-white",
        // With its turn, the card is 19em tall. The text under it and the space
        // around both take the rest.
        "text-[0.7rem] @3xl/panel:text-[clamp(0.7rem,(100cqh-13rem)/19,1rem)]",
        "bg-[linear-gradient(120deg,oklch(from_var(--color-brand)_calc(l+0.06)_c_h),oklch(from_var(--color-brand)_calc(l-0.16)_c_calc(h+22)))]",
        "shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_0_0_1px_rgb(255_255_255/0.12),0_24px_60px_-12px_rgb(0_0_0/0.55)]",
        "transition-[rotate,translate] duration-500 ease-out hover:-translate-y-1 hover:-rotate-3 motion-reduce:transition-none",
      )}
    >
      <PlusIcon className="absolute -right-[2.5em] -bottom-[4em] size-[20em] rotate-12 opacity-15" />
      <span className="absolute top-[1.5em] left-[1.5em] flex items-center gap-2">
        <LogoIcon size="max(1.2rem,1.3em)" className="text-white!" />
        <Logotype size="max(0.95rem,1em)" className="text-white!" />
      </span>
      <span className="absolute bottom-[1.5em] left-[1.5em] flex flex-col">
        <span className="text-[3em] leading-none font-semibold">Plus</span>
        <span className="mt-1.5 text-[max(0.75rem,0.875em)] opacity-80">
          Lifetime access
        </span>
      </span>
    </Frame>
  );
}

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
        // The surface is here, so it's also behind the scrollbar.
        render: <Frame $lighten={0.6} $rounded="none" $p="none" />,
        className: "size-full",
      }}
      content={{
        // Corners that don't show, which give the buttons theirs.
        render: <Frame $rounded="xl" $forceRounded $p={4} />,
        className:
          "relative isolate flex min-h-[100cqh] flex-col overflow-clip rounded-none! p-0! text-sm",
      }}
    >
      <Pattern
        aria-hidden
        $kind="dots"
        $size="16px"
        $center
        $fade="radial"
        $fadeAt="50% 35%"
        $fadeSize="26rem 16rem"
        className="absolute inset-0 -z-1"
      />
      {/* The card is in the middle of the space above the text. Its shadow
          stays behind the text. */}
      <div
        aria-hidden
        className="relative -z-1 grid flex-1 place-items-center py-8"
      >
        <div className="absolute top-1/2 left-1/2 h-112 w-160 -translate-1/2 bg-[radial-gradient(closest-side,oklch(from_var(--color-brand)_l_c_h/0.3),transparent)] opacity-60 @3xl/panel:h-160 @3xl/panel:w-240 dark:opacity-100" />
        <PlusCard />
      </div>
      <div className="flex flex-col gap-3 px-4 pb-4 @3xl/panel:px-8 @3xl/panel:pb-8 large-panel:gap-5 large-panel:px-12 large-panel:pb-12 large-panel:text-base">
        <div className="flex flex-col gap-1">
          <Heading className="text-2xl/tight font-semibold large-panel:text-4xl/tight">
            Let your agent build it
          </Heading>
          <Text
            $ink={65}
            render={<p />}
            className="max-w-80 text-[0.8125rem]/[1.5] text-pretty large-panel:max-w-md large-panel:text-lg"
          >
            Ariakit MCP lets your agent find any Ariakit example and adapt it to
            your app.
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            $layer="brand"
            render={<a href={checkoutPath} {...newDocumentProps} />}
          >
            Get Ariakit Plus
          </Button>
          {signInPath && (
            <Button
              $border
              $borderType="inset"
              $edgeWeight={20}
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
