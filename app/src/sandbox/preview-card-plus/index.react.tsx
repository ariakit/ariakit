import { edge } from "@ariakit/ui/styles/edge";
// The site pages load the styles of the card, but sandboxes don't.
import "#app/styles/gallery.css";
import {
  getPreviewCardTitleId,
  PreviewCard,
} from "#app/components/preview-card.react.tsx";

/**
 * The card of an example that needs Ariakit Plus. The real ones are in a
 * private folder, which a checkout can have empty.
 */
export default function Example() {
  return (
    <section
      id="dialog-wizard"
      aria-labelledby={getPreviewCardTitleId("dialog-wizard-title")}
      // The lines inside the card take the edge color of the surface around it,
      // which is the shell on a site page.
      {...edge.jsx({ className: "w-lg max-w-full" })}
    >
      <PreviewCard
        sectionId="dialog-wizard"
        headingId="dialog-wizard-title"
        previewId="dialog"
        title="Wizard"
        plus
        href="/react/previews/dialog/"
        code={{ url: "/api/plus/code?name=dialog%2Fwizard", lines: 40 }}
        cliName="dialog/wizard"
        commandHtml='<span class="line">npx ariakit@latest add dialog/wizard</span>'
      />
    </section>
  );
}
