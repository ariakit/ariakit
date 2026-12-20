import "#app/styles/ariakit-tailwind-sandbox.css";
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";

// The site styles make the body of every preview an ak-layer. A same-origin
// iframe that gets only the ariakit-tailwind sandbox stylesheet shows a page
// without any ak-layer, where outlines push away from the canvas, and ak-outset
// on a child of an outermost layer reads the canvas.
const SANDBOX_STYLESHEET = "ariakit-tailwind-sandbox";

// The selected card and the button inside it both draw an outline ring.
function SelectedPlan() {
  return (
    <section
      aria-label="Selected plan"
      className="ak-outline m-4 flex flex-col items-start gap-2 p-4 outline-2"
    >
      <p>Pro plan</p>
      <button type="button" className="ak-outline px-2 py-1 outline-2">
        Change plan
      </button>
    </section>
  );
}

const CONTRAST_BAR = "ak-layer ak-layer-contrast block text-xs";

// The bottom border shows if the bar matched a light or a dark surface, and the
// inline start padding shows the lightest or the darkest band.
const OUTSET_VARIANTS =
  "ak-outset-light:border-b-[3px] ak-outset-dark:border-b-[2px] ak-outset-light-high:ps-4 ak-outset-dark-high:ps-1";

interface OutermostTabProps {
  label: string;
  className?: string;
}

// The bar below the tab sits on the canvas, like the bar of the canvas layer.
function OutermostTab({ label, className = "" }: OutermostTabProps) {
  return (
    <section aria-label={label} className={`flex gap-8 p-4 ${className}`}>
      <div className="ak-layer ak-layer-[canvas]">
        <span className={CONTRAST_BAR}>Canvas bar</span>
        <span className="ak-text ak-text-red-600">Canvas note</span>
      </div>
      <div className="ak-layer ak-layer-l-20">
        <span className={`${CONTRAST_BAR} ak-outset ${OUTSET_VARIANTS}`}>
          Outset bar
        </span>
        <span className="ak-text ak-text-red-600 ak-outset">Outset note</span>
      </div>
    </section>
  );
}

export default function Example() {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const ref = useCallback((iframe: HTMLIFrameElement | null) => {
    const frameDocument = iframe?.contentDocument;
    if (!frameDocument) {
      setBody(null);
      return;
    }
    // A built page links the stylesheet, and the development server injects it
    // as a style element with its module id.
    const styles = document.querySelectorAll("style, link[rel='stylesheet']");
    for (const style of styles) {
      const source =
        style.getAttribute("href") ??
        style.getAttribute("data-vite-dev-id") ??
        "";
      if (!source.includes(SANDBOX_STYLESHEET)) continue;
      frameDocument.head.append(style.cloneNode(true));
    }
    setBody(frameDocument.body);
  }, []);
  return (
    <div className="p-4">
      <iframe ref={ref} title="Page without layers" className="h-72 w-full" />
      {body &&
        createPortal(
          <>
            <SelectedPlan />
            <OutermostTab label="Outermost tab" />
            {/* The section isn't a layer, but its canvas is dark. */}
            <OutermostTab
              label="Outermost tab in a dark section"
              className="scheme-dark bg-[Canvas]"
            />
          </>,
          body,
        )}
    </div>
  );
}
