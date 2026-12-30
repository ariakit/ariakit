import { Button } from "@ariakit/solid";
import { createSignal } from "solid-js";
import {
  Popover,
  PopoverArrow,
  PopoverDescription,
  PopoverHeading,
} from "./popover.solid.tsx";
import "./style.css";

export default function Example() {
  const [open, setOpen] = createSignal(false);
  return (
    <div>
      <Button onClick={() => setOpen(!open())} class="button">
        Accept invite
      </Button>
      <Popover open={open()} onClose={() => setOpen(false)} class="popover">
        <PopoverArrow class="arrow" />
        <PopoverHeading class="heading">Team meeting</PopoverHeading>
        <PopoverDescription>
          We are going to discuss what we have achieved on the project.
        </PopoverDescription>
        <Button class="button">Accept</Button>
      </Popover>
    </div>
  );
}
