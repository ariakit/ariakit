import * as Ariakit from "@ariakit/solid";
import {
  hovercard,
  hovercardDescription,
  hovercardDisclosure,
  hovercardDismiss,
  hovercardHeading,
} from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function Invitation() {
  const [removed, setRemoved] = createSignal(false);
  return (
    <Ariakit.HovercardProvider showTimeout={500}>
      <div class="flex items-center gap-1">
        {removed() ? (
          <output>Invitation removed</output>
        ) : (
          <>
            <Ariakit.HovercardAnchor
              {...styles(link)}
              href="#invitation"
              aria-keyshortcuts="Delete"
              onKeyDown={(event) => {
                if (event.key === "Delete") {
                  setRemoved(true);
                }
              }}
            >
              View invitation
            </Ariakit.HovercardAnchor>
            <Ariakit.HovercardDisclosure
              {...styles(hovercardDisclosure)}
              aria-label="Invitation details"
            />
            <span>Press Delete to remove</span>
          </>
        )}
      </div>
      <Ariakit.Hovercard unmountOnHide {...styles(hovercard)}>
        <Ariakit.HovercardArrow />
        <Ariakit.HovercardHeading {...styles(hovercardHeading)}>
          Design review
        </Ariakit.HovercardHeading>
        <Ariakit.HovercardDescription {...styles(hovercardDescription)}>
          Friday at noon
        </Ariakit.HovercardDescription>
        <Ariakit.HovercardDismiss {...styles(hovercardDismiss)}>
          Close
        </Ariakit.HovercardDismiss>
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}

export default function Example() {
  return (
    <>
      <p>
        Focus on{" "}
        <span class="inline-flex items-center gap-1">
          <Ariakit.HovercardProvider hideTimeout={20} timeout={20}>
            <Ariakit.HovercardAnchor href="#profile">
              @ariakit.com
            </Ariakit.HovercardAnchor>
            <Ariakit.HovercardDisclosure>
              <Ariakit.VisuallyHidden>
                More details about @ariakit.com
              </Ariakit.VisuallyHidden>
              ▼
            </Ariakit.HovercardDisclosure>
            <Ariakit.Hovercard portal>
              <Ariakit.HovercardHeading>Ariakit</Ariakit.HovercardHeading>
              <a href="#follow">Follow</a>
            </Ariakit.Hovercard>
          </Ariakit.HovercardProvider>
        </span>{" "}
        using the keyboard to see the disclosure button.
      </p>
      <button>After profile</button>
      <Invitation />
    </>
  );
}
