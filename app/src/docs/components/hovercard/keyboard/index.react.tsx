import {
  Hovercard,
  HovercardAnchor,
  HovercardDisclosure,
  HovercardProvider,
} from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import {
  HovercardDescription,
  HovercardHeading,
} from "@ariakit/ui/components/hovercard.ariakit.react";
import { hovercard, hovercardDisclosure } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { IconChevronDown } from "@tabler/icons-react";

export default function Example() {
  return (
    <HovercardProvider>
      <div className="relative flex items-center">
        <HovercardAnchor
          href="https://bsky.app/profile/ariakit.com"
          {...link.jsx()}
        >
          @ariakit.com
        </HovercardAnchor>
        <HovercardDisclosure
          aria-label="More details about Ariakit"
          {...hovercardDisclosure.jsx()}
        >
          <ButtonSlot>
            <IconChevronDown aria-hidden />
          </ButtonSlot>
        </HovercardDisclosure>
      </div>
      <Hovercard
        portal
        gutter={8}
        {...hovercard.jsx({
          className:
            "flex w-80 max-w-(--popover-available-width) flex-col gap-4",
        })}
      >
        <HovercardHeading>Ariakit</HovercardHeading>
        <HovercardDescription>
          Toolkit with accessible components, styles, and examples for your next
          web app.
        </HovercardDescription>
        <a
          href="https://github.com/ariakit/ariakit"
          {...link.jsx({ className: "self-start" })}
        >
          View on GitHub
        </a>
      </Hovercard>
    </HovercardProvider>
  );
}
