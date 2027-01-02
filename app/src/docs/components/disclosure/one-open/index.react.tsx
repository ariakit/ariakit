import {
  Disclosure,
  DisclosureContent,
  DisclosureProvider,
} from "@ariakit/react";
import { DisclosureGroup } from "@ariakit/ui/components/disclosure.ariakit.react";
import {
  disclosure,
  disclosureButton,
  disclosureButtonLabel,
  disclosureChevron,
  disclosureContent,
  disclosureContentBody,
} from "@ariakit/ui/styles/disclosure";
import { IconChevronDown } from "@tabler/icons-react";
import { useState } from "react";

const sections = [
  {
    id: "delivery",
    title: "When does my order arrive?",
    content: "Orders arrive in two to four days.",
  },
  {
    id: "returns",
    title: "Can I return an item?",
    content: "Yes, you have 30 days to send it back.",
  },
  {
    id: "gifts",
    title: "Do you wrap gifts?",
    content: "Yes, pick the gift option before you pay.",
  },
];

export default function Example() {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <DisclosureGroup
      $rounded="xl"
      $border
      $p={3}
      $lighten
      className="grid w-fit grid-cols-[minmax(0,20rem)] shadow"
    >
      {sections.map((section) => (
        <DisclosureProvider
          key={section.id}
          open={openId === section.id}
          setOpen={(open) => setOpenId(open ? section.id : null)}
        >
          <div
            {...disclosure.jsx({
              // The chevron and the hover style read the open state from this
              // box.
              className: "has-[>[data-open]]:[--disclosure-open:1]",
            })}
          >
            <h3>
              <Disclosure {...disclosureButton.jsx()}>
                <span {...disclosureButtonLabel.jsx()}>{section.title}</span>
                <span
                  {...disclosureChevron.jsx({
                    $direction: "down",
                    $position: "end",
                  })}
                >
                  <IconChevronDown aria-hidden />
                </span>
              </Disclosure>
            </h3>
            <DisclosureContent {...disclosureContent.jsx()}>
              <div {...disclosureContentBody.jsx()}>{section.content}</div>
            </DisclosureContent>
          </div>
        </DisclosureProvider>
      ))}
    </DisclosureGroup>
  );
}
