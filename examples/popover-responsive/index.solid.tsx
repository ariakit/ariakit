import * as Ariakit from "@ariakit/solid";
import "./style.css";
import { createSignal, onSettled } from "solid-js";

function createMediaQuery(query: string) {
  const [matches, setMatches] = createSignal(true);
  onSettled(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  });
  return matches;
}

export default function Example() {
  const isLarge = createMediaQuery("(min-width: 640px)");
  const popover = Ariakit.createPopoverStore();

  const updatePosition = () => {
    const { popoverElement, mounted } = popover.getState();
    if (!popoverElement) return;
    Object.assign(popoverElement.style, {
      display: mounted ? "block" : "none",
      position: "fixed",
      width: "100%",
      bottom: "0px",
      padding: "12px",
    });
  };

  return (
    <Ariakit.PopoverProvider store={popover}>
      <Ariakit.PopoverDisclosure class="button">
        Accept invite
      </Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        modal={!isLarge()}
        backdrop={
          isLarge() ? false : (props) => <div {...props} class="backdrop" />
        }
        updatePosition={isLarge() ? undefined : updatePosition}
        class="popover"
      >
        {isLarge() && <Ariakit.PopoverArrow class="arrow" />}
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
