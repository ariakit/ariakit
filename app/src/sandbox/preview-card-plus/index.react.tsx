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
      className="w-lg max-w-full"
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
