import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.PopoverProvider>
      <Ariakit.PopoverDisclosure class="button">
        Accept invite
      </Ariakit.PopoverDisclosure>
      <Ariakit.Popover class="popover">
        <Ariakit.PopoverArrow class="arrow" />
        <Ariakit.PopoverHeading class="heading">
          Team meeting
        </Ariakit.PopoverHeading>
        <Ariakit.PopoverDescription>
          We are going to discuss what we have achieved on the project.
        </Ariakit.PopoverDescription>
        <div>
          <p>12 Jan 2022 18:00 to 19:00</p>
          <p>Alert 10 minutes before start</p>
        </div>
        <Ariakit.Button class="button">Accept</Ariakit.Button>
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}
