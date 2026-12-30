import {
  Popover,
  PopoverDescription,
  PopoverDisclosure,
  PopoverDismiss,
  PopoverHeading,
  PopoverProvider,
} from "@ariakit/solid";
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
      <PopoverDisclosure {...popoverDisclosure.html({ $lightnessPush: true })}>
        Return policy
      </PopoverDisclosure>
      <Popover
        gutter={8}
        fitViewport
        {...popover.html({ $gap: 2, class: "grid w-64 max-w-full" })}
      >
        <div class="flex items-center justify-between gap-2">
          <PopoverHeading {...popoverHeading.html()}>
            Free returns
          </PopoverHeading>
          <PopoverDismiss
            aria-label="Close"
            {...popoverDismiss.html({ $p: 1 })}
          />
        </div>
        <PopoverDescription {...popoverDescription.html()}>
          You can return unused items within 30 days of delivery.
        </PopoverDescription>
      </Popover>
    </PopoverProvider>
  );
}
