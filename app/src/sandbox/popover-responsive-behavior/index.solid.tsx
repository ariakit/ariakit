import * as Ariakit from "@ariakit/solid";
import { createSignal, onSettled, createEffect } from "solid-js";

function useMedia(query: string) {
  const [matches, setMatches] = createSignal(true);

  onSettled(() => {
    const mediaQuery = window.matchMedia(query);
    const update = () => setMatches(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);

    return () => {
      mediaQuery.removeEventListener("change", update);
    };
  });

  return matches;
}

export default function Example() {
  const isLarge = useMedia("(min-width: 640px)");
  const popover = Ariakit.createPopoverStore();

  const updatePosition = () => {
    const { popoverElement, mounted } = popover.getState();
    if (!popoverElement) return;
    Object.assign(popoverElement.style, {
      bottom: "0px",
      display: mounted ? "block" : "none",
      padding: "12px",
      position: "fixed",
      width: "100%",
    });
  };

  createEffect(isLarge, (large) => {
    if (large) return;
    updatePosition();
  });

  return (
    <Ariakit.PopoverProvider store={popover}>
      <Ariakit.PopoverDisclosure>Accept invite</Ariakit.PopoverDisclosure>
      <Ariakit.Popover
        modal={!isLarge()}
        backdrop={
          isLarge()
            ? false
            : (props) => <div {...props} class="fixed inset-0" />
        }
        updatePosition={isLarge() ? undefined : updatePosition}
      >
        <Ariakit.PopoverHeading>Team meeting</Ariakit.PopoverHeading>
        <Ariakit.Button>Accept</Ariakit.Button>
      </Ariakit.Popover>
    </Ariakit.PopoverProvider>
  );
}
