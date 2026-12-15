import "#app/styles/ariakit-tailwind-sandbox.css";
import { useCallback, useState } from "react";
import { createPortal } from "react-dom";

// The site styles make the body of every preview an ak-layer. A same-origin
// iframe that gets only the ariakit-tailwind sandbox stylesheet shows a page
// without any ak-layer, where outlines push away from the canvas.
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
      <iframe ref={ref} title="Page without layers" className="h-48 w-full" />
      {body && createPortal(<SelectedPlan />, body)}
    </div>
  );
}
