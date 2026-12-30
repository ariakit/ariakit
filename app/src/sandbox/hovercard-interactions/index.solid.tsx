import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { hovercard, hovercardHeading } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { styles } from "../styles.solid.ts";

// A hovercard with a nested hovercard in a portal, which isn't inside the
// parent hovercard element.
function TeamHovercard() {
  return (
    <Ariakit.HovercardProvider hideTimeout={200} showTimeout={20}>
      <Ariakit.HovercardAnchor href="#team" {...styles(link)}>
        Ariakit team
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard {...styles(hovercard, { class: "gap-2" })}>
        <Ariakit.HovercardHeading {...styles(hovercardHeading)}>
          Team members
        </Ariakit.HovercardHeading>
        <Ariakit.HovercardProvider hideTimeout={200} showTimeout={20}>
          <Ariakit.HovercardAnchor href="#member" {...styles(link)}>
            @diegohaz
          </Ariakit.HovercardAnchor>
          <Ariakit.Hovercard portal {...styles(hovercard, { class: "gap-2" })}>
            <Ariakit.HovercardHeading {...styles(hovercardHeading)}>
              Member profile
            </Ariakit.HovercardHeading>
            <Ariakit.Button {...styles(button)}>Message</Ariakit.Button>
          </Ariakit.Hovercard>
        </Ariakit.HovercardProvider>
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}

export default function Example() {
  return (
    <>
      <Ariakit.HovercardProvider hideTimeout={200} showTimeout={20}>
        <Ariakit.HovercardAnchor href="#profile">
          @ariakit.com
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard>
          <Ariakit.HovercardHeading>Ariakit profile</Ariakit.HovercardHeading>
          <button>Follow</button>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
      <button>After hovercard</button>
      <Ariakit.HovercardProvider hideTimeout={200} showTimeout={20}>
        <Ariakit.HovercardAnchor href="#docs" hideOnClick>
          Ariakit docs
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard>
          <Ariakit.HovercardHeading>Docs preview</Ariakit.HovercardHeading>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
      <Ariakit.HovercardProvider hideTimeout={200} showTimeout={20}>
        {/* The ::before takes the pointer in the space above the anchor, as a
            larger hit area does. */}
        <Ariakit.HovercardAnchor
          href="#guide"
          hideOnClick
          class="relative inline-block before:absolute before:inset-x-0 before:-top-3 before:h-3"
        >
          Ariakit guide
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard>
          <Ariakit.HovercardHeading>Guide preview</Ariakit.HovercardHeading>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
      <TeamHovercard />
    </>
  );
}
