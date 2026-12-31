import * as ak from "@ariakit/solid";
import { hovercard, hovercardHeading } from "@ariakit/ui/styles/hovercard";
import { link } from "@ariakit/ui/styles/link";
import { styles } from "../styles.solid.ts";

// A box that the user can resize from its bottom-right corner. A press on the
// resize grip doesn't move focus in Chromium and Firefox. The maximum size lets
// a drag on the grip go past the edge of the hovercard.
function Notes() {
  return (
    <div
      role="region"
      aria-label="Notes"
      class="h-24 max-h-40 w-64 max-w-80 resize overflow-auto border p-2"
    >
      Drag the corner to resize these notes.
    </div>
  );
}

export default function Example() {
  return (
    <div class="flex items-start gap-96">
      <ak.HovercardProvider placement="bottom-start">
        <ak.HovercardAnchor href="#team" {...styles(link)}>
          Team
        </ak.HovercardAnchor>
        <ak.Hovercard {...styles(hovercard, { class: "gap-2" })}>
          <ak.HovercardHeading {...styles(hovercardHeading)}>
            Team
          </ak.HovercardHeading>
          <ak.HovercardProvider placement="right-start">
            <ak.HovercardAnchor href="#member" {...styles(link)}>
              Member
            </ak.HovercardAnchor>
            <ak.Hovercard portal {...styles(hovercard, { class: "gap-2" })}>
              <ak.HovercardHeading {...styles(hovercardHeading)}>
                Member
              </ak.HovercardHeading>
              <Notes />
            </ak.Hovercard>
          </ak.HovercardProvider>
        </ak.Hovercard>
      </ak.HovercardProvider>
      <ak.HovercardProvider placement="bottom-start">
        <ak.HovercardAnchor href="#profile" {...styles(link)}>
          Profile
        </ak.HovercardAnchor>
        <ak.Hovercard {...styles(hovercard, { class: "gap-2" })}>
          <ak.HovercardHeading {...styles(hovercardHeading)}>
            Profile
          </ak.HovercardHeading>
          <Notes />
        </ak.Hovercard>
      </ak.HovercardProvider>
    </div>
  );
}
