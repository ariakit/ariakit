import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { TruncatedText } from "@ariakit/ui/components/truncated-text.ariakit.react";
import { GlobeIcon } from "lucide-react";
import { useId } from "react";

const tabs = [
  "Inbox",
  "Quarterly planning: goals, owners, and open questions for the team",
  "Release checklist",
  "Changelog draft for the new billing settings and invoices page",
];

export default function Example() {
  const headingId = useId();
  return (
    <Frame
      render={<section aria-labelledby={headingId} />}
      $lighten
      $border
      $rounded="xl"
      $p={2}
      className="grid w-64 max-w-full min-w-40 resize-x grid-cols-1 gap-1 overflow-hidden"
    >
      <h2 id={headingId} className="px-2 pt-1 text-sm font-medium">
        Open tabs
      </h2>
      <ul className="grid grid-cols-1">
        {tabs.map((title) => (
          <li key={title} className="grid">
            <Tooltip text={title} placement="right" fitViewport>
              <Button className="min-w-0 justify-start">
                <ButtonSlot aria-hidden>
                  <GlobeIcon />
                </ButtonSlot>
                {/* Fade only the truncated label so the button's focus ring
                    stays visible. */}
                <TruncatedText $fade render={<ButtonLabel />}>
                  {title}
                </TruncatedText>
              </Button>
            </Tooltip>
          </li>
        ))}
      </ul>
    </Frame>
  );
}
