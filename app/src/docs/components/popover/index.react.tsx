import {
  Popover,
  PopoverDescription,
  PopoverDisclosure,
  PopoverDismiss,
  PopoverHeading,
  PopoverProvider,
} from "@ariakit/react";
import {
  popover,
  popoverDescription,
  popoverDisclosure,
  popoverDismiss,
  popoverHeading,
} from "@ariakit/ui/styles/popover";

export default function Example() {
  return (
    <PopoverProvider>
      <PopoverDisclosure {...popoverDisclosure.jsx({ $lightnessPush: true })}>
        Return policy
      </PopoverDisclosure>
      <Popover
        gutter={8}
        fitViewport
        {...popover.jsx({ $gap: 2, className: "grid w-64 max-w-full" })}
      >
        <div className="flex items-center justify-between gap-2">
          <PopoverHeading {...popoverHeading.jsx()}>
            Free returns
          </PopoverHeading>
          <PopoverDismiss
            aria-label="Close"
            {...popoverDismiss.jsx({ $p: 1 })}
          />
        </div>
        <PopoverDescription {...popoverDescription.jsx()}>
          You can return unused items within 30 days of delivery.
        </PopoverDescription>
      </Popover>
    </PopoverProvider>
  );
}
