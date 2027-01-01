import {
  Popover,
  PopoverArrow,
  PopoverDismiss,
  PopoverProvider,
} from "@ariakit/react";
import {
  PopoverDescription,
  PopoverDisclosure,
  PopoverHeading,
} from "@ariakit/ui/components/popover.ariakit.react";
import { popover, popoverDismiss } from "@ariakit/ui/styles/popover";

export default function Example() {
  return (
    <PopoverProvider>
      <PopoverDisclosure $lightnessPush>View invite</PopoverDisclosure>
      <Popover
        portal
        gutter={4}
        {...popover.jsx({
          className:
            "flex w-80 max-w-(--popover-available-width) flex-col gap-4",
        })}
      >
        <PopoverArrow />
        <PopoverHeading>Team meeting</PopoverHeading>
        <PopoverDescription>
          We are going to discuss what we have achieved on the project.
        </PopoverDescription>
        <PopoverDismiss
          {...popoverDismiss.jsx({ $layer: "brand", className: "self-end" })}
        >
          Accept
        </PopoverDismiss>
      </Popover>
    </PopoverProvider>
  );
}
