import {
  Disclosure,
  DisclosureContent,
  DisclosureProvider,
} from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { ChevronDownIcon } from "lucide-react";

export default function Example() {
  return (
    <DisclosureProvider>
      <Frame
        $rounded="xl"
        $p={1}
        $lighten
        className="grid w-fit grid-cols-[minmax(0,24rem)] shadow"
      >
        <Disclosure
          {...button.jsx({
            $p: 3,
            $px: "sm",
            className: "group w-full items-center justify-between",
          })}
        >
          What are vegetables?
          <ChevronDownIcon className="size-[1em] shrink-0 transition-[rotate] group-aria-expanded:rotate-180 motion-reduce:transition-none" />
        </Disclosure>
        <DisclosureContent className="p-3 pt-1">
          Vegetables are parts of plants that people or animals eat, such as the
          flowers, fruits, stems, leaves, roots, and seeds.
        </DisclosureContent>
      </Frame>
    </DisclosureProvider>
  );
}
