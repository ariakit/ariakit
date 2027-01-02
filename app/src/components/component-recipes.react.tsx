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
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Carousel,
  CarouselScroller,
} from "@ariakit/ui/components/carousel.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconArrowRight } from "@tabler/icons-react";
import { cx } from "clava";
import { useEffect, useRef, useState } from "react";
import type { ComponentRecipePromptProps } from "#app/components/component-recipe-prompt.react.tsx";
import { ComponentRecipePrompt } from "#app/components/component-recipe-prompt.react.tsx";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { PlusBadge } from "#app/components/plus-badge.react.tsx";
import {
  PreviewLoader,
  usePreviewLoading,
} from "#app/components/preview-loader.react.tsx";
import { subscribeAppTheme } from "#app/lib/app-theme.ts";
import type { RecipeExample } from "#app/lib/component-recipes.ts";
import {
  isPreviewFrameMessage,
  PREVIEW_MESSAGE_TYPE,
} from "#app/lib/preview-embed.ts";
import { postFrameTheme, postToFrame } from "#app/lib/preview-frames.ts";
import { TruncatedText } from "#app/plus/ui/components/truncated-text.ariakit.react.tsx";

// A tile draws its example as in a page of this width, in pixels, so the
// example has the same layout in each size of the tile. A fullscreen preview
// lays out a whole page, so it draws smaller.
const PAGE_WIDTH = 448;
const FULLSCREEN_PAGE_WIDTH = 720;

interface RecipeTilePreviewProps {
  example: RecipeExample;
}

/**
 * The preview page of an example, as a picture. It loads once the tile shows,
 * and the box has its size before that, so nothing moves.
 */
function RecipeTilePreview({ example }: RecipeTilePreviewProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [seen, setSeen] = useState(false);
  const [ready, setReady] = useState(false);
  const loading = usePreviewLoading(seen && !ready);
  const pageWidth = example.fullscreen ? FULLSCREEN_PAGE_WIDTH : PAGE_WIDTH;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (seen) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setSeen(true);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [seen]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    if (!seen) return;
    const postTheme = () => postFrameTheme(iframe);
    // Preview pages size their text and spacing in rem and em, so a smaller
    // root font size draws the whole example smaller.
    const postSize = () => {
      const scale = Math.min(1, iframe.offsetWidth / pageWidth);
      postToFrame(iframe, {
        type: PREVIEW_MESSAGE_TYPE,
        action: "compact",
        fontSize: `${scale * 100}%`,
      });
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframe.contentWindow) return;
      if (!isPreviewFrameMessage(event.data)) return;
      if (event.data.action !== "location") return;
      // The page reports its location while it parses, so it gets these before
      // it renders.
      postTheme();
      postSize();
      // An example with a popup opens it after the page loads.
      setReady(event.data.loaded && !event.data.opening);
    };
    window.addEventListener("message", onMessage);
    const unsubscribeTheme = subscribeAppTheme(postTheme);
    const observer = new ResizeObserver(postSize);
    observer.observe(iframe);
    // The page may have reported its location before this listener, so ask for
    // it again.
    postToFrame(iframe, { type: PREVIEW_MESSAGE_TYPE, action: "sync" });
    return () => {
      window.removeEventListener("message", onMessage);
      unsubscribeTheme();
      observer.disconnect();
    };
  }, [seen, pageWidth]);

  // A preview page reports its load by itself, after this event when it still
  // opens its popup. Another page, such as an error, never does.
  const onLoad = () => {
    const doc = iframeRef.current?.contentDocument;
    if (doc?.documentElement.hasAttribute("data-preview-embedded")) return;
    setReady(true);
  };

  return (
    // The loader lies over the preview in the same grid cell.
    <div
      ref={boxRef}
      className="grid aspect-4/3 overflow-clip *:col-start-1 *:row-start-1 *:min-h-0 *:min-w-0"
    >
      {seen && (
        <iframe
          ref={iframeRef}
          src={example.previewHref}
          title={example.title}
          onLoad={onLoad}
          // The link of the tile is over the preview and has the same name.
          tabIndex={-1}
          aria-hidden
          className={cx(
            "pointer-events-none block size-full group-hover/tile:scale-105",
            "transition-[opacity,scale] duration-200 motion-reduce:transition-none",
            (!ready || loading) && "opacity-0",
          )}
        />
      )}
      {loading && (
        <div
          aria-hidden
          className="pointer-events-none grid place-items-center *:scale-60"
        >
          <PreviewLoader />
        </div>
      )}
    </div>
  );
}

interface RecipeTilesProps {
  /** Names the list, such as `Checkbox examples`. */
  label: string;
  examples: RecipeExample[];
}

/** A row of small examples, which link to the ones on their recipe pages. */
function RecipeTiles({ label, examples }: RecipeTilesProps) {
  return (
    <Carousel
      $kind="row"
      $bleed={0}
      // The middle of the previews, whose height is 3/4 of their width.
      $buttonCenter="calc(var(--recipes-tile) * 3 / 8)"
    >
      <CarouselScroller
        aria-label={label}
        render={<ul />}
        $step="item"
        $snap="proximity"
        $gap={0}
      >
        {examples.map((example) => (
          <li
            key={example.previewId}
            className={cx(
              "group/tile relative grid w-(--recipes-tile) shrink-0 snap-start content-start",
              // The box around the row has a line at its start already. The
              // border stays, so all previews have the same size.
              "border-s border-(--ak-edge) first:border-transparent",
            )}
          >
            <RecipeTilePreview example={example} />
            <div className="flex min-w-0 items-center gap-2 border-t border-(--ak-edge) px-3 py-2 text-sm">
              {/* Below the title, the tooltip doesn't cover the preview. */}
              <Tooltip text={example.title} placement="bottom" fitViewport>
                <a
                  href={example.href}
                  className={cx(
                    "min-w-0 font-medium outline-none",
                    "group-hover/tile:underline group-hover/tile:underline-offset-[0.25em]",
                    // The link covers the tile. The focus ring is inside it,
                    // because the row clips what is outside.
                    "after:absolute after:inset-0 after:-outline-offset-2 after:outline-(--ak-text)",
                    "focus-visible:after:outline-2",
                  )}
                >
                  <TruncatedText className="block truncate">
                    {example.title}
                  </TruncatedText>
                </a>
              </Tooltip>
              {example.plus && <PlusBadge className="ms-auto flex-none" />}
            </div>
          </li>
        ))}
      </CarouselScroller>
    </Carousel>
  );
}

export interface ComponentRecipesProps extends ComponentRecipePromptProps {
  /** The title of the section, which the table of contents also shows. */
  heading: string;
  /** The path of the recipe page. */
  recipeHref: string;
  examples: RecipeExample[];
}

/**
 * Shows what people can build from a component: examples of its recipe, a
 * prompt for an agent, and a command. See component-recipes.css for the layout.
 */
export function ComponentRecipes({
  heading,
  recipeHref,
  examples,
  ...props
}: ComponentRecipesProps) {
  const { title } = props;
  return (
    <>
      <Prose className="col-[content]">
        <Heading render={<h2 />}>{heading}</Heading>
        <p className="ak-ink-70 text-pretty">
          Tell your agent what you need, and it adapts one of these to your app.
          Or add one yourself with a single command.
        </p>
      </Prose>
      {/*
       * With the gap of the grid, the same space as around a box in a Prose.
       */}
      <div
        data-recipes-actions
        className="col-[content] my-2 flex flex-wrap items-center gap-2"
      >
        <ComponentRecipePrompt {...props} />
        <Button
          render={<a href={recipeHref} />}
          $rounded="lg"
          $forceRounded
          // The button has no surface, so its arrow ends where the text ends.
          className="ms-auto -me-2.5"
        >
          <ButtonLabel>All recipes</ButtonLabel>
          <ButtonSlot>
            <IconArrowRight aria-hidden />
          </ButtonSlot>
        </Button>
      </div>
      <div data-recipes-tiles>
        <CrosshairBox>
          <RecipeTiles label={`${title} examples`} examples={examples} />
        </CrosshairBox>
      </div>
    </>
  );
}
