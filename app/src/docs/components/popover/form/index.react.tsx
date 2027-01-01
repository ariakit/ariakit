import { Button, Popover, PopoverArrow, PopoverProvider } from "@ariakit/react";
import {
  PopoverDisclosure,
  PopoverHeading,
} from "@ariakit/ui/components/popover.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { popover } from "@ariakit/ui/styles/popover";
import { useState } from "react";

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <PopoverProvider open={open} setOpen={setOpen}>
      <PopoverDisclosure $lightnessPush>Rename</PopoverDisclosure>
      <Popover
        portal
        gutter={4}
        {...popover.jsx({
          className:
            "flex w-80 max-w-(--popover-available-width) flex-col gap-4",
        })}
      >
        <PopoverArrow />
        <PopoverHeading>Rename file</PopoverHeading>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setOpen(false);
          }}
          className="flex gap-2"
        >
          <input
            aria-label="Name"
            defaultValue="Notes"
            {...input.jsx({ className: "min-w-0 flex-1" })}
          />
          <Button type="submit" {...button.jsx({ $layer: "brand" })}>
            Save
          </Button>
        </form>
      </Popover>
    </PopoverProvider>
  );
}
