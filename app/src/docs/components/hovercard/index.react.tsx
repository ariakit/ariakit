import {
  Hovercard,
  HovercardAnchor,
  HovercardDisclosure,
  HovercardProvider,
} from "@ariakit/react";
import {
  HovercardDescription,
  HovercardHeading,
} from "@ariakit/ui/components/hovercard.ariakit.react";
import { hovercard, hovercardDisclosure } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";

export default function Example() {
  return (
    <HovercardProvider>
      <div className="relative">
        <HovercardAnchor
          href="https://bsky.app/profile/ariakit.com"
          {...link.jsx()}
        >
          @ariakit.com
        </HovercardAnchor>
        <HovercardDisclosure
          aria-label="More details about @ariakit.com"
          {...hovercardDisclosure.jsx({
            $px: "sm",
            className:
              "absolute inset-y-0 start-full my-auto ms-1 size-[1.5rem] items-center justify-center",
          })}
        />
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
