import {
  Disclosure,
  DisclosureContent,
  DisclosureProvider,
} from "@ariakit/react";
import {
  disclosure,
  disclosureButton,
  disclosureButtonLabel,
  disclosureChevron,
  disclosureContent,
  disclosureContentBody,
} from "@ariakit/ui/styles/disclosure";
import { IconChevronDown } from "@tabler/icons-react";

export default function Example() {
  return (
    <DisclosureProvider>
      <div
        {...disclosure.jsx({
          $rounded: "xl",
          $p: 3,
          $lighten: true,
          // The chevron and the hover style read the open state from this box.
          className:
            "grid w-fit grid-cols-[minmax(0,24rem)] shadow has-[>[data-open]]:[--disclosure-open:1]",
        })}
      >
        <Disclosure {...disclosureButton.jsx()}>
          <span {...disclosureButtonLabel.jsx()}>What are vegetables?</span>
          <span
            {...disclosureChevron.jsx({ $direction: "down", $position: "end" })}
          >
            <IconChevronDown aria-hidden />
          </span>
        </Disclosure>
        <DisclosureContent {...disclosureContent.jsx()}>
          <div {...disclosureContentBody.jsx()}>
            Vegetables are parts of plants that people or animals eat, such as
            the flowers, fruits, stems, leaves, roots, and seeds.
          </div>
        </DisclosureContent>
      </div>
    </DisclosureProvider>
  );
}
