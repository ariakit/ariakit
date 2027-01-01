import {
  Checkbox,
  Popover,
  PopoverAnchor,
  PopoverProvider,
} from "@ariakit/react";
import { PopoverDisclosure } from "@ariakit/ui/components/popover.ariakit.react";
import { checkbox, checkboxField } from "@ariakit/ui/styles/checkbox";
import { input } from "@ariakit/ui/styles/input";
import { popover } from "@ariakit/ui/styles/popover";

export default function Example() {
  return (
    <PopoverProvider placement="bottom-start">
      <PopoverAnchor className="grid grid-cols-[minmax(0,15rem)_auto] gap-2">
        <input
          aria-label="Search files"
          placeholder="Search files"
          {...input.jsx()}
        />
        <PopoverDisclosure $lightnessPush>Filters</PopoverDisclosure>
      </PopoverAnchor>
      <Popover
        aria-label="Filters"
        portal
        sameWidth
        gutter={4}
        {...popover.jsx({ className: "flex flex-col gap-2" })}
      >
        <label {...checkboxField.jsx()}>
          <Checkbox {...checkbox.jsx()} /> Only my files
        </label>
        <label {...checkboxField.jsx()}>
          <Checkbox {...checkbox.jsx()} /> Archived files
        </label>
      </Popover>
    </PopoverProvider>
  );
}
