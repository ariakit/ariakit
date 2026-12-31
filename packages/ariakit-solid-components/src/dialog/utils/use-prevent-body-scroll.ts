// Based on
// https://github.com/floating-ui/floating-ui/blob/1201e72e67a80e479122293d46d96c9bbc8f156d/packages/react-dom-interactions/src/FloatingOverlay.tsx
import {
  getDocument,
  getWindow,
  chain,
  isApple,
  isMac,
  setCSSProperty,
} from "@ariakit/utils";
import { createRenderEffect, createEffect } from "solid-js";

// Only iOS doesn't respect `overflow: hidden` on document.body.
const isIOS = isApple() && !isMac();

// Use layout timing to measure and lock before paint. Keep iOS passive because
// its scroll capture/restore depends on dialog focus timing. isIOS is
// session-stable, so the hook choice cannot change between renders.
// https://github.com/ariakit/ariakit/pull/6288
const useLockEffect = isIOS ? createEffect : createRenderEffect;

function supportsScrollbarGutter(win: Window & typeof globalThis) {
  return win.CSS.supports("scrollbar-gutter", "stable");
}

function getPaddingProperty(documentElement: HTMLElement) {
  // RTL <body> scrollbar
  const documentLeft = documentElement.getBoundingClientRect().left;
  const scrollbarX = Math.round(documentLeft) + documentElement.scrollLeft;
  return scrollbarX ? "padding-left" : "padding-right";
}

// Set and restore each property separately, so inline styles that change while
// a dialog is open survive the unlock. The longhands keep those the page set
// itself, such as overflow-y: scroll, which the shorthand would drop.
// https://github.com/ariakit/ariakit/issues/8659
function hideOverflow(element: HTMLElement) {
  return chain(
    setCSSProperty(element, "overflow-x", "hidden"),
    setCSSProperty(element, "overflow-y", "hidden"),
  );
}

export function usePreventBodyScroll(
  content: () => HTMLElement | null,
  id: () => string,
) {
  useLockEffect(
    () => ({ element: content(), id: id() }),
    ({ element, id }) => {
      if (!element) return;
      if (!id) return;

      const { body } = getDocument(element);
      const attribute = "data-dialog-prevent-body-scroll";

      // Only the first modal in this document changes the style. If it
      // disappears before a nested dialog, the next dialog takes ownership.
      let restore: (() => void) | undefined;

      const acquire = () => {
        if (body.hasAttribute(attribute)) return;
        observer.disconnect();
        body.setAttribute(attribute, id);
        restore = lockScroll(element);
      };

      const observer = new MutationObserver(acquire);
      observer.observe(body, { attributeFilter: [attribute] });
      acquire();

      return () => {
        observer.disconnect();
        if (!restore) return;
        body.removeAttribute(attribute);
        restore();
      };
    },
  );
}

function lockScroll(contentElement: HTMLElement) {
  const doc = getDocument(contentElement);
  const win = getWindow(contentElement);
  const { documentElement, body } = doc;

  // Under the padding lock below, the scrollbar is already gone, so
  // re-measuring while locked would yield 0. Read the width the first lock
  // stored instead. The gutter lock has the same problem, covered by the
  // computed scrollbar-gutter check in setStyle.
  const cssScrollbarWidth =
    documentElement.style.getPropertyValue("--scrollbar-width");
  const scrollbarWidth = cssScrollbarWidth
    ? Number.parseInt(cssScrollbarWidth, 10)
    : win.innerWidth - documentElement.clientWidth;

  const setStyle = () => {
    const computedStyle = win.getComputedStyle(documentElement);
    // A pre-existing gutter makes scrollbar width measure zero. Preserve its
    // computed value, including `both-edges`, across re-locks.
    // https://github.com/ariakit/ariakit/pull/6634
    const scrollbarGutter = computedStyle.getPropertyValue("scrollbar-gutter");
    const hasGutter = scrollbarGutter.includes("stable");

    // When the html overflow isn't visible, the page scrolls through the html
    // element itself and the body overflow doesn't propagate to the viewport,
    // so hiding the body overflow alone wouldn't lock the page scroll. See
    // https://github.com/ariakit/ariakit/issues/4345
    const isOverflowVisible = (value: string) =>
      // Firefox returns an empty string in a frame with `display: none`.
      // https://bugzilla.mozilla.org/show_bug.cgi?id=1471231
      !value || value === "visible";

    const htmlScrolls =
      !isOverflowVisible(computedStyle.getPropertyValue("overflow-x")) ||
      !isOverflowVisible(computedStyle.getPropertyValue("overflow-y"));

    const withHiddenHtmlOverflow = (restoreStyle: () => void) => {
      if (!htmlScrolls) {
        return restoreStyle;
      }
      return chain(restoreStyle, hideOverflow(documentElement));
    };

    // Without a space-consuming scrollbar (overlay scrollbars, page that
    // doesn't overflow), hiding the overflow can't shift the layout, so no
    // compensation is needed.
    if (!hasGutter && !scrollbarWidth) {
      return withHiddenHtmlOverflow(hideOverflow(body));
    }

    // Reserve viewport scrollbar space on `html` so in-flow and fixed content
    // do not shift. Mutate only owned properties so unrelated styles survive.
    if (hasGutter || supportsScrollbarGutter(win)) {
      return chain(
        setCSSProperty(
          documentElement,
          "scrollbar-gutter",
          hasGutter ? scrollbarGutter : "stable",
        ),
        hideOverflow(documentElement),
      );
    }

    // Fallback for browsers without scrollbar-gutter support (Safari < 18.2):
    // compensate the removed scrollbar with body padding and expose
    // --scrollbar-width so userland position: fixed elements can compensate
    // too. Read the scrollbar side before hiding the body overflow, which can
    // remove a left scrollbar and shift the html element.
    const paddingProperty = getPaddingProperty(documentElement);

    return withHiddenHtmlOverflow(
      chain(
        setCSSProperty(
          documentElement,
          "--scrollbar-width",
          `${scrollbarWidth}px`,
        ),
        hideOverflow(body),
        setCSSProperty(body, paddingProperty, `${scrollbarWidth}px`),
      ),
    );
  };

  // Only iOS doesn't respect `overflow: hidden` on document.body
  const setIOSStyle = () => {
    const { scrollX, scrollY, visualViewport } = win;

    // iOS 12 does not support `visuaViewport`.
    const offsetLeft = visualViewport?.offsetLeft ?? 0;
    const offsetTop = visualViewport?.offsetTop ?? 0;

    // Read the scrollbar side before the lock changes the body layout.
    const paddingProperty = getPaddingProperty(documentElement);

    const restoreStyle = chain(
      setCSSProperty(body, "position", "fixed"),
      hideOverflow(body),
      setCSSProperty(body, "top", `${-(scrollY - Math.floor(offsetTop))}px`),
      setCSSProperty(body, "left", `${-(scrollX - Math.floor(offsetLeft))}px`),
      setCSSProperty(body, "right", "0"),
      setCSSProperty(body, paddingProperty, `${scrollbarWidth}px`),
    );

    return () => {
      restoreStyle();
      win.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
    };
  };

  if (isIOS) {
    return setIOSStyle();
  }

  const restore = setStyle();

  return () => {
    // Defer the restore to a microtask so it runs after the current render
    // effects, such as the dialog's focus-on-hide. This preserves the close
    // ordering the passive phase provided before: focus first (while the scroll
    // is still locked), then unlock. The orchestrate stacks keep this safe if
    // the scroll gets locked again in between.
    queueMicrotask(restore);
  };
}
