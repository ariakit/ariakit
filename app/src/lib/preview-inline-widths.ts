/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */

declare global {
  interface Window {
    /**
     * Keeps the stages of inline examples with a size container at the widths
     * of their cards. See `observePreviewInlineWidth`.
     */
    appPreviewInlineWidths?: PreviewInlineWidths;
  }
}

interface PreviewInlineWidths {
  add: (viewport: Element, beforeLayout: boolean) => void;
  measure: () => void;
  stop: () => void;
}

/**
 * Gives the stage of an inline example with a size container the width of its
 * card in pixels. A size container that follows the card, such as
 * `w-[32rem] max-w-full @container`, would otherwise get its width from the row
 * subgrid of the page shell. While Chrome sizes the rows of that subgrid, it
 * lays out the content again at other widths, so the query of the container
 * flips on each of these layouts, and the nested grids of the card multiply
 * them. The first layout of the page could then take a second, and a sidebar
 * toggle could take seconds. With a width in pixels, the layouts of the shell
 * don't change the width of the example.
 * https://issues.chromium.org/issues/578117951
 *
 * The stage hides at once. If a rule of the page that makes a size container
 * matches an element of the example, the stage stays hidden until the next
 * frame. Before the layout of that frame, these cards are measured together,
 * and each stage shows at the width of its card. So the first paint shows each
 * example at its width. A width from a ResizeObserver would come too late for
 * that: Chrome prepares the paint of a layout before it runs the observers, so
 * a change from an observer counts as a layout shift. The rules are read once
 * for the page. Reading the style of the example would be too early: the shell
 * is a size container too, so the read would take the layout that this avoids,
 * and the read is slow while the stage hides. Other stages show at once, before
 * a layout, as most examples have no size container.
 *
 * After a layout, the observer checks the style of each example once. The
 * browser skips the examples away from the screen, and the check would make it
 * style them, so theirs waits until they come near the screen. An example
 * without a size container follows its card in CSS, at the same width, from the
 * next frame. One with a size container that no rule showed, such as from a
 * style attribute that a script sets, gets the width of its card then, after
 * its first layout. The observer keeps the widths. It runs before the paint, so
 * the example follows its card in the same frame, but each frame in which the
 * card resizes takes a second layout. An element that an example adds later,
 * such as one that shows after a click, isn't checked. The width goes on the
 * stage, whose style is cheap to update, and not on the viewport, whose layer
 * and frame values Chrome would compute again on each frame.
 *
 * A new width can change the height of the card in the same frame. The observer
 * then gets that size on the next frame, and the browser reports a
 * ResizeObserver loop error, which has no visible effect.
 *
 * The first layout of a long page comes while it parses, before its module
 * scripts run. So inline scripts in each inline card hide the stage before the
 * example parses, and run this after the card. This function must not use
 * anything from outside its body. See preview-inline-width-script.ts.
 *
 * Set `beforeLayout` to false for an example that a layout may have shown
 * already, which then follows its card until the observer checks it, as it did
 * before this function ran.
 */
export function observePreviewInlineWidth(
  viewport: Element,
  beforeLayout = true,
) {
  const create = (): PreviewInlineWidths => {
    // The stages that keep the widths of their cards, by card.
    const stages = new Map<Element, HTMLElement>();
    // The cards with hidden stages, which wait for a width.
    const pending = new Set<Element>();
    // The cards whose examples the observer hasn't checked yet.
    const unchecked = new Set<Element>();
    // The unchecked cards whose examples the browser skips, by example.
    const skipped = new Map<Element, Element>();
    // The cards whose examples have no size container, which follow their cards
    // in CSS from the next frame.
    const unsized = new Set<Element>();
    // Every card so far, so a card that follows CSS isn't hidden again.
    const added = new WeakSet<Element>();
    let frame = 0;
    // The selectors of the rules that make a size container, or null when a
    // rule can't be read or matched, so that every stage waits for a width.
    let sizeContainerSelector: string | null | undefined;

    // Matches both size and inline-size.
    const isSizeContainer = (element: Element) =>
      getComputedStyle(element).containerType.includes("size");

    const hasSizeContainer = (stage: HTMLElement) => {
      const viewport = stage.querySelector("[data-preview-inline]");
      if (!viewport) return false;
      return Array.from(viewport.querySelectorAll("*")).some(isSizeContainer);
    };

    const getSizeContainerSelector = () => {
      // A style attribute can make one too.
      const selectors = ["[style*='container']"];
      let readable = true;
      const read = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSImportRule) {
            if (rule.styleSheet) {
              read(rule.styleSheet.cssRules);
            }
            continue;
          }
          const sized =
            rule instanceof CSSStyleRule &&
            rule.style.containerType.includes("size");
          if (sized) {
            // The selector of a nested rule is relative to its parent.
            if (rule.parentRule instanceof CSSStyleRule) {
              readable = false;
            }
            selectors.push(rule.selectorText);
          }
          // Rules such as @layer and @media. Chrome doesn't make a style rule a
          // grouping rule, though it can have nested rules.
          if (rule instanceof CSSGroupingRule) {
            read(rule.cssRules);
          } else if (rule instanceof CSSStyleRule && rule.cssRules) {
            read(rule.cssRules);
          }
        }
      };
      for (const sheet of document.styleSheets) {
        try {
          read(sheet.cssRules);
        } catch {
          // The rules of a style sheet from another origin can't be read.
          readable = false;
        }
      }
      return readable ? selectors.join(",") : null;
    };

    const mayHaveSizeContainer = (viewport: Element) => {
      if (sizeContainerSelector === undefined) {
        sizeContainerSelector = getSizeContainerSelector();
      }
      if (sizeContainerSelector === null) return true;
      try {
        return !!viewport.querySelector(sizeContainerSelector);
      } catch {
        return true;
      }
    };

    // The content box of the card, which the observer reports too.
    const getContentWidth = (card: Element) => {
      const { width } = card.getBoundingClientRect();
      if (!width) return 0;
      const style = getComputedStyle(card);
      const sides = [
        style.paddingLeft,
        style.paddingRight,
        style.borderLeftWidth,
        style.borderRightWidth,
      ];
      return sides.reduce(
        (rest, side) => rest - Number.parseFloat(side),
        width,
      );
    };

    const show = (card: Element, stage: HTMLElement, width: number) => {
      pending.delete(card);
      stage.style.display = "";
      stage.style.width = `${width}px`;
    };

    // Measures all the cards before the first write, so the page takes one
    // layout, in which no stage follows the shell.
    const measure = () => {
      const widths = new Map<Element, number>();
      for (const card of pending) {
        // A hidden card has no width. The observer gives it one when it shows.
        const width = getContentWidth(card);
        if (!width) continue;
        widths.set(card, width);
      }
      for (const [card, width] of widths) {
        const stage = stages.get(card);
        if (!stage) continue;
        show(card, stage, width);
      }
    };

    // A width in pixels is the width of the card, so the release moves nothing.
    // It waits for the next frame, which spares a layout before the paint.
    const release = () => {
      for (const card of unsized) {
        const stage = stages.get(card);
        if (stage) {
          stage.style.width = "";
        }
        stages.delete(card);
        observer.unobserve(card);
      }
      unsized.clear();
    };

    // Animation frame callbacks run before the layout of their frame.
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
        release();
      });
    };

    // Returns the example of the stage if the browser skips it because it's
    // away from the screen. See content-visibility in gallery.css.
    const getSkippedExample = (stage: HTMLElement) => {
      const viewport = stage.querySelector("[data-preview-inline]");
      if (!viewport) return;
      if (typeof viewport.checkVisibility !== "function") return;
      if (viewport.checkVisibility({ contentVisibilityAuto: true })) return;
      // The stage can hide in another way. Without the option, the check of the
      // example would style it, but the stage always has its styles.
      if (!stage.checkVisibility()) return;
      return viewport;
    };

    const observer = new ResizeObserver((entries) => {
      // The observer reports a skipped example only once it renders. Its card
      // then reports again, for the check.
      for (const { target: example } of entries) {
        const card = skipped.get(example);
        if (!card) continue;
        skipped.delete(example);
        observer.unobserve(example);
        observer.unobserve(card);
        observer.observe(card);
      }
      // The observer runs after a layout, so these style reads take none, as
      // they come before the first write.
      for (const { target: card } of entries) {
        if (pending.has(card)) continue;
        if (!unchecked.has(card)) continue;
        const stage = stages.get(card);
        const skippedExample = stage && getSkippedExample(stage);
        if (skippedExample) {
          skipped.set(skippedExample, card);
          observer.observe(skippedExample);
          continue;
        }
        unchecked.delete(card);
        if (stage && hasSizeContainer(stage)) continue;
        unsized.add(card);
        schedule();
      }
      for (const entry of entries) {
        const card = entry.target;
        if (unsized.has(card)) continue;
        const stage = stages.get(card);
        if (!stage) continue;
        // The card is a grid with one `minmax(0, 1fr)` column, which fills its
        // content box.
        const width = entry.contentBoxSize[0]?.inlineSize;
        if (pending.has(card)) {
          if (!width) continue;
          show(card, stage, width);
          // The check needs a layout with the example. A card shows here when
          // it shows after it was hidden, or when the observer runs before the
          // frame callback, as in Firefox. Its size can then stay the same, so
          // a new observation reports it after the next layout.
          observer.unobserve(card);
          observer.observe(card);
          continue;
        }
        // No rule makes a size container in this skipped example, so it follows
        // its card in CSS until the check.
        if (unchecked.has(card) && !stage.style.width) {
          observer.unobserve(card);
          continue;
        }
        // A hidden card has no width, and its stage fills it again.
        stage.style.width = width ? `${width}px` : "";
      }
    });

    const add = (viewport: Element, beforeLayout: boolean) => {
      const stage = viewport.closest("[data-preview-stage]");
      if (!(stage instanceof HTMLElement)) return;
      const card = stage.parentElement;
      if (!card) return;
      if (added.has(card)) {
        // The client router can run the scripts of the first card of the next
        // page after this has shown its stage, and the first script hides it.
        if (!pending.has(card)) {
          stage.style.display = "";
        }
        return;
      }
      added.add(card);
      stages.set(card, stage);
      unchecked.add(card);
      observer.observe(card);
      if (!beforeLayout || !mayHaveSizeContainer(viewport)) {
        stage.style.display = "";
        return;
      }
      // The first layout that includes the example must not lay it out at the
      // width of the shell.
      stage.style.display = "none";
      pending.add(card);
      schedule();
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };

    return { add, measure, stop };
  };
  window.appPreviewInlineWidths ??= create();
  window.appPreviewInlineWidths.add(viewport, beforeLayout);
}

interface SetupPreviewInlineWidthsOptions {
  /**
   * Whether the page hasn't laid out its examples yet, as right after the
   * client router swaps in the next page. The stages then get their widths at
   * once, since the client router scrolls the page before the next frame, and
   * the scroll can take a layout.
   * @default false
   */
  beforeLayout?: boolean;
}

/**
 * Observes the inline examples of the page, as `observePreviewInlineWidth`
 * describes. The inline scripts of the cards observe them while the page
 * parses, so on a page load, this covers the cards that they missed. Returns a
 * function that stops the observer, so it doesn't run for the cards of a page
 * that is gone.
 */
export function setupPreviewInlineWidths({
  beforeLayout = false,
}: SetupPreviewInlineWidthsOptions = {}) {
  for (const viewport of document.querySelectorAll("[data-preview-inline]")) {
    observePreviewInlineWidth(viewport, beforeLayout);
  }
  const widths = window.appPreviewInlineWidths;
  if (beforeLayout) {
    widths?.measure();
  }
  return () => {
    widths?.stop();
    if (window.appPreviewInlineWidths !== widths) return;
    window.appPreviewInlineWidths = undefined;
  };
}
