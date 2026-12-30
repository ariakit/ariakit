import * as ak from "@ariakit/solid";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import { styles } from "../styles.solid.ts";

const itemProps = styles(option);

// An Edit menu with a Find submenu. The popover style recipe gives both menus
// an exit transition, so a closing menu stays on the page while it fades out.
export default function Example() {
  return (
    <ak.MenuProvider>
      <ak.MenuButton {...styles(popoverDisclosure)}>Edit</ak.MenuButton>
      <ak.Menu portal gutter={4} {...styles(popover, { class: "text-sm" })}>
        <ak.MenuItem {...itemProps}>Undo</ak.MenuItem>
        <ak.MenuItem {...itemProps}>Redo</ak.MenuItem>
        <ak.MenuProvider>
          <ak.MenuItem
            render={(props) => <ak.MenuButton<"div"> {...props} />}
            {...itemProps}
          >
            Find
          </ak.MenuItem>
          <ak.Menu portal gutter={4} {...styles(popover, { class: "text-sm" })}>
            <ak.MenuItem {...itemProps}>Find Next</ak.MenuItem>
            <ak.MenuItem {...itemProps}>Find Previous</ak.MenuItem>
          </ak.Menu>
        </ak.MenuProvider>
      </ak.Menu>
    </ak.MenuProvider>
  );
}
